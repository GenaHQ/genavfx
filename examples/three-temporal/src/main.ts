import { createParticleStage, ShiftableStage } from "@genavfx/core";
import type { TemporalPoint } from "@genavfx/three/temporal";
import { $, input, make, select } from "./dom";
import { createEffects, type Effects, type Frame } from "./effects";
import { createScene } from "./scene";
import { lastTick, TrackModel, tickRate } from "./track-model";
import { type UsageName, usageExample, usageNames } from "./usage-example";

// 1. The scene, the particle stage and the simulation.
const bench = createScene(
	document.querySelector("canvas") as HTMLCanvasElement,
);
const { renderer, scene, camera } = bench;
const inner = await createParticleStage();
const stage = new ShiftableStage(inner);
let model = new TrackModel(1);
let effects: Effects | null = null;

let tick = 0;
let branch = 0;
let runs = 0;
let playing = true;
let reversing = false;
/** Whether the time was scrubbed, so that going forward starts a new branch. */
let rewound = false;
/** Distance that lies at the origin of the world. */
let origin = 0;
const counters = { seeks: 0, rewinds: 0, shifts: 0, resets: 0 };

const worldZ = (distance: number) => origin - distance;
const bodyAt = (at: number): TemporalPoint | null =>
	input("body").checked
		? [model.side(at), model.height(at), worldZ(model.distance(at))]
		: null;
const settings = () => ({
	quality: select("quality").value as "high",
	reducedMotion: input("reduced").checked,
	seed: input("seed").valueAsNumber >>> 0 || 0,
	trail: input("trail").valueAsNumber,
	sampleRate: input("rate").valueAsNumber,
});

// 2. The run.
/** Put the ride where it is at a tick. The echo reads its parts. */
function pose(at: number) {
	const body = bodyAt(at);
	bench.ride.visible = body !== null;
	if (body) bench.ride.position.set(body[0], body[1], body[2]);
	bench.ride.rotation.set(0, 0, -Math.cos(at * 0.021) * 0.12);
	return body;
}
/** Record the last seconds of the way again after a jump. */
function retrace(to: number) {
	effects?.forget();
	for (let at = Math.max(0, to - 3.5 * tickRate); at <= to; at++)
		effects?.record(at, pose(at));
}
function report(at: number) {
	for (const { kind, id, cue } of model.reports(at)) {
		const event = { tick: at, id, event: cue };
		if (kind === "event") effects?.bridge.emit(event);
		else if (kind === "begin") effects?.bridge.beginLoop(event);
		else effects?.bridge.endLoop(event);
	}
}
function load() {
	if (!input("loaded").checked) return;
	effects = createEffects(stage, bench, model, settings(), worldZ);
	effects.bridge.start(`run-${runs}`, branch);
	// The simulation tells the new bridge what has happened so far.
	const now = Math.floor(tick);
	for (let at = 0; at <= now; at++) report(at);
	effects.bridge.seek(now);
	retrace(now);
}
function unload() {
	effects?.dispose();
	effects = null;
	stage.clear();
}
function reload() {
	unload();
	load();
}
function reset() {
	unload();
	counters.resets++;
	runs++;
	tick = branch = origin = 0;
	rewound = reversing = false;
	model = new TrackModel(settings().seed);
	load();
	showMarks();
	showState();
}
function seek(to: number) {
	counters.seeks++;
	tick = to;
	playing = reversing = rewound = false;
	// Going ahead passes ticks that the simulation has not reported yet. Known ones are refused.
	for (let at = 0; at <= to; at++) report(at);
	effects?.bridge.seek(to);
	retrace(to);
	showState();
}
/** Continue forward after a rewind, on a new branch. */
function resume() {
	rewound = false;
	branch++;
	counters.rewinds++;
	tick = Math.floor(tick);
	model.fork(tick, branch);
	effects?.replan();
	effects?.bridge.resume(branch, tick);
	retrace(tick);
	showMarks();
}
/** Move the world back so that the ride is near its origin. */
function shift() {
	const offset: TemporalPoint = [0, 0, model.distance(tick) - origin];
	origin += offset[2];
	counters.shifts++;
	effects?.rebase(offset);
}

function advance(seconds: number) {
	if (reversing) {
		tick = Math.max(0, tick - seconds * tickRate);
		rewound = true;
		effects?.bridge.scrub(tick);
		if (tick === 0) reversing = false;
		return;
	}
	if (!(seconds > 0)) return;
	if (rewound) resume();
	const from = Math.floor(tick);
	tick += seconds * tickRate;
	if (tick >= lastTick) {
		reset();
		return;
	}
	for (let at = from + 1; at <= tick; at++) {
		report(at);
		effects?.record(at, pose(at));
	}
	// The world moves by itself from time to time, as it does in a long run.
	if (model.distance(tick) - origin > 100) shift();
}

// 3. The page.
function showState() {
	$("play").textContent = playing ? "Pause" : "Play";
	$("reverse").setAttribute("aria-pressed", String(reversing));
}
function showMarks() {
	$("cues").replaceChildren(
		...model.marks().map(({ type, from, to }) => {
			const mark = make("i");
			mark.dataset.cue = type;
			mark.style.left = `${(from / lastTick) * 100}%`;
			mark.style.width = `${((to - from) / lastTick) * 100}%`;
			return mark;
		}),
	);
	const row = $("timeline").getBoundingClientRect();
	const track = $("seek").getBoundingClientRect();
	// The handle is 16 pixels wide and stays inside of the track.
	$("cues").style.left = `${track.left - row.left + 8}px`;
	$("cues").style.width = `${track.width - 16}px`;
}
function showUsage() {
	const { quality, reducedMotion, seed } = settings();
	$<HTMLTextAreaElement>("example").value = usageExample(
		select("snippet").value as UsageName,
		{
			quality,
			reducedMotion,
			seed,
		},
	);
}
$("play").onclick = () => {
	playing = !playing;
	showState();
};
$("reverse").onclick = () => {
	reversing = !reversing;
	playing = true;
	showState();
};
$("reset").onclick = () => {
	playing = true;
	reset();
};
$("shift").onclick = shift;
input("seek").oninput = () => seek(input("seek").valueAsNumber);
input("trail").addEventListener("input", () =>
	effects?.setTrail(settings().trail),
);
input("rate").addEventListener("change", reload);
input("seed").onchange = () => {
	reset();
	showUsage();
};
for (const id of ["quality", "reduced"])
	$(id).addEventListener("change", () => {
		reload();
		showUsage();
	});
input("loaded").onchange = reload;
for (const output of document.querySelectorAll<HTMLOutputElement>(
	"output[for]",
)) {
	const field = input(output.htmlFor.value);
	const show = () => {
		output.value = field.value;
	};
	field.addEventListener("input", show);
	show();
}
select("snippet").append(
	...usageNames.map((name) => make("option", { value: name }, name)),
);
select("snippet").onchange = showUsage;
$("copy").onclick = async () => {
	const area = $<HTMLTextAreaElement>("example");
	try {
		await navigator.clipboard.writeText(area.value);
		$("copied").textContent = "Copied";
	} catch {
		area.select();
		$("copied").textContent = "Press Ctrl+C to copy";
	}
};
const table = (list: HTMLElement, names: readonly string[]) => {
	const cells = names.map((name) => {
		const cell = make("dd", { textContent: "0" });
		cell.dataset.stat = name;
		list.append(make("div", {}, make("dt", { textContent: name }), cell));
		return cell;
	});
	return (values: readonly (string | number)[]) => {
		for (const [i, value] of values.entries())
			cells[i].textContent = String(value);
	};
};
const showStats = table($("stats"), [
	"frame ms",
	"instances",
	"particles",
	"effect calls",
	"draw calls",
	"triangles",
]);
const showDiagnostics = table($("diagnostics"), [
	"branch",
	"events",
	"played",
	"replayed",
	"duplicates",
	"stale",
	"loops",
	"clears",
	"seeks",
	"rewinds",
	"shifts",
	"resets",
	"origin",
	"sweeping",
	"geometries",
	"textures",
	"programs",
	"effect errors",
]);
let busy = 0;
let frames = 0;
let since = performance.now();
function measure(milliseconds: number, now: number) {
	busy += milliseconds;
	frames++;
	if (now - since < 200) return;
	const { render, memory, programs } = renderer.info;
	const own = effects?.group.getStatistics();
	const bridge = effects?.bridge.getStatistics();
	showStats([
		(busy / frames).toFixed(2),
		own?.instances ?? 0,
		stage.getStatistics().particles,
		own?.drawCalls ?? 0,
		render.calls,
		render.triangles,
	]);
	showDiagnostics([
		branch,
		bridge?.events ?? 0,
		effects?.counts.played ?? 0,
		effects?.counts.replayed ?? 0,
		bridge?.duplicates ?? 0,
		bridge?.stale ?? 0,
		bridge?.activeLoops ?? 0,
		effects?.counts.clears ?? 0,
		counters.seeks,
		counters.rewinds,
		counters.shifts,
		counters.resets,
		origin.toFixed(1),
		effects?.sweeping() ? 1 : 0,
		memory.geometries,
		memory.textures,
		programs?.length ?? 0,
		bridge?.errors ?? 0,
	]);
	busy = frames = 0;
	since = now;
}

// 4. Every frame: simulate, let the effects follow, draw.
let previous = performance.now();
reset();
showUsage();
const marks = new ResizeObserver(showMarks);
marks.observe($("timeline"));
renderer.setAnimationLoop((now) => {
	const wall = Math.min(0.1, Math.max(0, now - previous) / 1000);
	previous = now;
	const begin = performance.now();
	const seconds = playing ? wall * input("speed").valueAsNumber : 0;
	advance(seconds);
	const body = pose(tick);
	const distance = model.distance(tick);
	const frame: Frame = {
		tick,
		reversing: reversing || (rewound && !playing),
		body,
		speed: model.speed(tick),
	};
	effects?.follow(frame);
	if (!reversing && playing) effects?.bridge.advanceTo(tick);
	const offset = effects?.draw(frame, wall);
	bench.lay(distance, model.front(tick), (d) => model.era(d), worldZ);
	const z = worldZ(distance);
	bench.setSky(model.era(distance - 6.5));
	camera.position.set(2.6, 3.4, z + 6.5);
	camera.lookAt(model.side(tick) * 0.4, 0.9, z - 5);
	if (offset) {
		const { position, rotation } = offset;
		camera
			.translateX(position[0])
			.translateY(position[1])
			.translateZ(position[2]);
		camera.rotateX(rotation[0]).rotateY(rotation[1]).rotateZ(rotation[2]);
	}
	renderer.render(scene, camera);
	input("seek").value = String(Math.round(tick));
	$<HTMLOutputElement>("clock").value = `${(tick / tickRate).toFixed(2)} s`;
	measure(performance.now() - begin, now);
});

// 5. Stop the loop first, then free GPU and Wasm resources.
addEventListener(
	"pagehide",
	() => {
		renderer.setAnimationLoop(null);
		marks.disconnect();
		unload();
		inner.dispose();
		bench.dispose();
	},
	{ once: true },
);
