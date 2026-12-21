import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { PNG } from "pngjs";
import { inBrowser } from "../../tools/capture/browser.mjs";
import { contact } from "./contact.mjs";
import { sources } from "./effects.mjs";

const root = process.argv.includes("--web-only")
	? "test-results/browser-parity"
	: "test-results/cross-engine";
const times = [0, 0.75, 1.5, 2.25];
const effects = await Promise.all(
	sources.map(async (path) => JSON.parse(await readFile(path, "utf8"))),
);
const native = !process.argv.includes("--web-only");
await mkdir(root, { recursive: true });
const jobs = [];
for (const [i, e] of effects.entries())
	for (const t of times) {
		const path = `${root}/${e.id}-${t}-wgpu.png`;
		if (native) await rm(path, { force: true });
		jobs.push(sources[i], path, String(t));
	}
if (native)
	execFileSync(
		"cargo",
		["run", "--locked", "-p", "genavfx-wgpu", "--", ...jobs],
		{ stdio: "inherit" },
	);

const frames = await inBrowser("tests/visual/render.ts", async (page) => {
	const output = await page.evaluate(
		(args) => window.capture.frames(...args),
		[effects, times],
	);
	for (const { id, t, three, pixi } of output) {
		for (const [key, url] of Object.entries({ three, pixi }))
			await writeFile(
				`${root}/${id}-${t}-${key}.png`,
				Buffer.from(url.split(",")[1], "base64"),
			);
	}
	await contact(page, root, effects, native, 1.5);
	return output;
});

// Measure displayed RGB over black and opacity separately. Pool into 4px
// blocks so subpixel rasterization differences don't dominate thin trails.
function measure(bytes) {
	const { width: w, height: h, data } = PNG.sync.read(bytes);
	assert(w === 384 && h === 320);
	const bins = new Float64Array((w * h) / 4);
	let left = w,
		right = 0,
		top = h,
		bottom = 0,
		lit = 0;
	for (let i = 0; i < data.length; i += 4) {
		const x = (i / 4) % w,
			y = Math.floor(i / 4 / w),
			a = data[i + 3];
		if (a > 16) {
			left = Math.min(left, x);
			right = Math.max(right, x);
			top = Math.min(top, y);
			bottom = Math.max(bottom, y);
			lit++;
		}
		const index = (Math.floor(x / 4) + (Math.floor(y / 4) * w) / 4) * 4;
		for (let j = 0; j < 3; j++) bins[index + j] += (data[i + j] * a) / 255;
		bins[index + 3] += a;
	}
	assert(lit > 100, "blank image");
	assert(
		left > 0 && top > 0 && right < w - 1 && bottom < h - 1,
		"frame clipped",
	);
	return { bins, bounds: [left, top, right, bottom], lit };
}
function compare(a, b) {
	let rgb = 0,
		alpha = 0,
		light = 0,
		opacity = 0;
	for (let i = 0; i < a.bins.length; i++) {
		const delta = Math.abs(a.bins[i] - b.bins[i]);
		if (i % 4 === 3) {
			alpha += delta;
			opacity += a.bins[i];
		} else {
			rgb += delta;
			light += a.bins[i];
		}
	}
	return {
		color: rgb / light,
		alpha: alpha / opacity,
		boundsDelta: Math.max(...a.bounds.map((v, i) => Math.abs(v - b.bounds[i]))),
	};
}
const report = [];
for (const { id, t, three, pixi } of frames) {
	const prefix = `${root}/${id}-${t}-`;
	const images = {
		three: Buffer.from(three.split(",")[1], "base64"),
		pixi: Buffer.from(pixi.split(",")[1], "base64"),
	};
	if (native) images.wgpu = await readFile(`${prefix}wgpu.png`);
	const reference = measure(images.three);
	for (const [engine, bytes] of Object.entries(images)) {
		const frame = measure(bytes);
		report.push({
			id,
			t,
			engine,
			bounds: frame.bounds,
			lit: frame.lit,
			...compare(reference, frame),
		});
	}
}
console.table(report);
await writeFile(`${root}/metrics.json`, JSON.stringify(report, null, 2));
for (const row of report) {
	assert(
		row.color < 0.05 && row.alpha < 0.05 && row.boundsDelta <= 5,
		JSON.stringify(row),
	);
}
assert.equal(report.length, effects.length * times.length * (native ? 3 : 2));

for (const effect of effects) {
	for (const engine of new Set(report.map((row) => row.engine))) {
		const samples = report.filter(
			(row) => row.id === effect.id && row.engine === engine,
		);
		assert.equal(new Set(samples.map((row) => row.t)).size, times.length);
		assert(new Set(samples.map((row) => row.lit)).size > 1, "Static capture");
	}
}
