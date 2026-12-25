// Cut the recorded takes into the README clips and the demo video.
//
//   node tools/capture/showcase-media.mjs           both
//   node tools/capture/showcase-media.mjs readme         docs/media/showcase-*.webp
//   node tools/capture/showcase-media.mjs readme hero    only docs/media/showcase-hero.webp
//   node tools/capture/showcase-media.mjs video          test-results/showcase/genavfx-demo-*.mp4
//
// Run showcase-takes.mjs first. Needs ffmpeg on the PATH. Watch the results before
// committing the clips or posting the video. The cuts are in showcase-cuts.mjs.
import { spawnSync } from "node:child_process";
import { mkdir, stat } from "node:fs/promises";
import { drawCards } from "./showcase-cards.mjs";
import { card, clips, video } from "./showcase-cuts.mjs";

const TAKES = "test-results/showcase/takes";
const OUT = "test-results/showcase";
const CARDS = `${OUT}/cards`;
const [WIDTH, HEIGHT, FPS] = [1920, 1080, 60];

function ffmpeg(...args) {
	const { status } = spawnSync(
		"ffmpeg",
		["-y", "-loglevel", "error", ...args.flat(Infinity).map(String)],
		{ stdio: "inherit" },
	);
	if (status) throw Error(`ffmpeg stopped with code ${status}`);
}
const report = async (file) =>
	console.log(file, `${((await stat(file)).size / 2 ** 20).toFixed(2)} MiB`);

const source = ([take, from, seconds]) => [
	["-ss", from, "-t", seconds, "-i", `${TAKES}/${take}.mp4`],
];
/** The filter that enlarges a cut around its point, or passes it on unchanged. */
function framed([, , , zoom, x, y]) {
	// Joined parts must agree on the pixel shape, which a crop can nudge off square.
	if (!zoom) return "setsar=1";
	const even = (value) => 2 * Math.round(value / 2);
	const [w, h] = [even(WIDTH / zoom), even(HEIGHT / zoom)];
	const within = (value, most) =>
		Math.round(Math.min(most, Math.max(0, value)));
	const left = within(x * WIDTH - w / 2, WIDTH - w);
	const top = within(y * HEIGHT - h / 2, HEIGHT - h);
	return `crop=${w}:${h}:${left}:${top},scale=${WIDTH}:${HEIGHT}:flags=lanczos,setsar=1`;
}

/** One animated WebP per clip: its parts joined, slowed to `fps` and shrunk to `width`. */
async function readme(names) {
	const unknown = names.filter((name) => !clips[name]);
	if (unknown.length) throw Error(`Unknown clip: ${unknown.join(", ")}`);
	for (const [name, { width, fps, quality, parts }] of Object.entries(clips)) {
		if (names.length && !names.includes(name)) continue;
		const file = `docs/media/showcase-${name}.webp`;
		const graph = [
			...parts.map((cut, i) => `[${i}:v]${framed(cut)}[p${i}]`),
			`${parts.map((_, i) => `[p${i}]`).join("")}concat=n=${parts.length}:v=1:a=0,fps=${fps},scale=${width}:-2:flags=lanczos`,
		];
		ffmpeg(
			parts.map(source),
			["-filter_complex", graph.join(";")],
			["-c:v", "libwebp_anim", "-lossless", 0, "-q:v", quality],
			["-compression_level", 6, "-loop", 0, file],
		);
		await report(file);
	}
}

/** A caption fades in over its part and out again before the cut. */
const fading = (seconds) =>
	`format=rgba,fade=t=in:st=0.2:d=0.3:alpha=1,fade=t=out:st=${seconds - 0.5}:d=0.3:alpha=1`;

async function demo() {
	await mkdir(CARDS, { recursive: true });
	const captions = Object.fromEntries(
		video.flatMap(({ caption }, i) =>
			caption ? [[`caption-${i}`, caption]] : [],
		),
	);
	await drawCards(CARDS, captions, card);

	const inputs = [];
	const add = (...options) => inputs.push(options) - 1;
	const still = (name, seconds) =>
		add(
			"-loop",
			1,
			"-framerate",
			FPS,
			"-t",
			seconds,
			"-i",
			`${CARDS}/${name}.png`,
		);
	const graph = video.map(({ cut, caption, title }, i) => {
		const picture = `[${add(source(cut))}:v]${framed(cut)}`;
		if (!title && !caption) return `${picture}[v${i}]`;
		const over = still(title ? "title" : `caption-${i}`, cut[2]);
		return `${picture}[p${i}];[${over}:v]${fading(cut[2])}[c${i}];[p${i}][c${i}]overlay=eof_action=pass[v${i}]`;
	});
	const total = video.reduce((sum, { cut }) => sum + cut[2], card.seconds);
	graph.push(
		`[${still("end", card.seconds)}:v]fade=t=in:st=0:d=0.5[v${video.length}]`,
		`${[...video, 0].map((_, i) => `[v${i}]`).join("")}concat=n=${video.length + 1}:v=1:a=0,fade=t=in:st=0:d=0.4,fade=t=out:st=${total - 0.6}:d=0.6,format=yuv420p,split[full][half]`,
		"[half]fps=30,scale=1280:720:flags=lanczos[small]",
	);
	// Some players refuse a file without sound, so both files carry a silent track.
	const silence = add(
		"-f",
		"lavfi",
		"-t",
		total,
		"-i",
		"anullsrc=r=48000:cl=stereo",
	);
	const sound = ["-map", `${silence}:a`, "-c:a", "aac", "-b:a", "96k"];
	const h264 = [
		"-c:v",
		"libx264",
		"-preset",
		"slow",
		"-movflags",
		"+faststart",
	];
	const full = `${OUT}/genavfx-demo-1080p60.mp4`;
	const small = `${OUT}/genavfx-demo-720p30.mp4`;
	// GitHub accepts 10 MB in a README from a free account. Aim a little lower.
	const rate = Math.floor((9.3 * 8000) / total - 96);
	ffmpeg(
		inputs,
		["-filter_complex", graph.join(";")],
		["-map", "[full]", sound, h264, "-crf", 18, full],
		["-map", "[small]", sound, h264, "-b:v", `${rate}k`],
		["-maxrate", `${rate}k`, "-bufsize", `${2 * rate}k`, small],
	);
	console.log(`${total.toFixed(1)} s`);
	await report(full);
	await report(small);
}

const [only, ...names] = process.argv.slice(2);
if (only && !["readme", "video"].includes(only))
	throw Error(`Unknown output: ${only}`);
if (only !== "video") await readme(names);
if (only !== "readme") await demo();
