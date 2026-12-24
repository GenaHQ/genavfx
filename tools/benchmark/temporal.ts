// Time the temporal effects without a renderer: bun tools/benchmark/temporal.ts
// One update is what a frame costs before drawing: the event bridge, the particle stage and all effects.
// Draw calls and frames need a browser: node tests/temporal.mjs --benchmark
import { cpus } from "node:os";
import {
	AmbientEmitter,
	CameraImpulse,
	createParticleStage,
	FootImpacts,
	ShiftableStage,
	TemporalEventBridge,
} from "../../packages/core/src";
import { ParticleView } from "../../packages/three/src/particles";
import {
	ClockFragments,
	DashBurst,
	FractureFront,
	LayeredPortal,
	SpeedStreaks,
	TemporalEcho,
	TemporalGroup,
	TravelRibbon,
} from "../../packages/three/src/temporal";

// Three.js belongs to the package, not to the root of the workspace.
const { BoxGeometry, Matrix4 } = (await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../packages/three/src`)
)) as typeof import("three");
const inner = await createParticleStage(
	await Bun.file(
		"packages/core/src/generated/genavfx_wasm_bg.wasm",
	).arrayBuffer(),
);
const stage = new ShiftableStage(inner);
const view = new ParticleView();
const feet = new FootImpacts(stage);
const camera = new CameraImpulse();
const air = new AmbientEmitter(stage, "blowing-sand");
const group = new TemporalGroup();
const streaks = group.add(new SpeedStreaks());
const ribbon = group.add(new TravelRibbon({ memory: 45 }));
const parts = [
	new BoxGeometry(1, 1, 1),
	new BoxGeometry(1, 1, 1),
	new BoxGeometry(1, 1, 1),
];
const echo = group.add(new TemporalEcho({ parts, memory: 3 }));
const dash = group.add(new DashBurst());
const clock = group.add(new ClockFragments());
const gates = [0, 1].map(() => group.add(new LayeredPortal()));
const front = group.add(new FractureFront());
const matrices = parts.map(() => new Matrix4());
const travel: number[] = [];
const bridge = new TemporalEventBridge<"step" | "dash">({
	clear: () => stage.clear(),
	advance: (seconds) => stage.update(seconds),
	play(event, { time, tick, seed }) {
		if (event === "step")
			feet.contact({
				position: [0, 0, -tick / 5],
				velocity: [0, 0, -12],
				seed,
			});
		else camera.add({ time, seed });
	},
});

/** One frame of the picture at a tick. */
function draw(tick: number, reversing: boolean, portals: boolean) {
	const time = tick / 60;
	const z = -tick / 5;
	streaks.update({ time, speed: 0.7, travel: tick / 5 });
	if (reversing) ribbon.rewind(travel[Math.floor(tick)] ?? -1);
	ribbon.update();
	echo.update(time, reversing);
	dash.moveTo([0, 1, z]);
	dash.update(time);
	clock.place([0, 1, z]);
	clock.update(time, reversing ? 1 : 0);
	for (const [i, gate] of gates.entries()) {
		gate.place([0, 2, z - 5 - i]);
		gate.update(time, portals ? 0.3 + ((tick / 60) % 0.6) : 0);
	}
	front.update({ time, distance: tick / 5 - 6, position: [0, 0, z + 6] });
	camera.sample(time);
	view.update(stage);
}
function forward(tick: number, dashes: boolean) {
	if (tick % 18 === 0) bridge.emit({ tick, id: "step", event: "step" });
	if (dashes && tick % 45 === 5) {
		bridge.emit({ tick, id: "dash", event: "dash" });
		dash.trigger({
			time: tick / 60,
			position: [0, 1, -tick / 5],
			direction: [0, 0, -1],
		});
	}
	ribbon.moveTo([0, 0, -tick / 5]);
	travel[tick] = ribbon.travel;
	for (const matrix of matrices) matrix.makeTranslation(0, 0, -tick / 5);
	echo.record(tick / 60, matrices);
	air.update({ position: [0, 0, -tick / 5] }, [0, 0, -12]);
	bridge.advanceTo(tick);
}
const quantile = (samples: number[], share: number) =>
	(
		samples.sort((a, b) => a - b)[Math.floor(share * (samples.length - 1))] *
		1000
	).toFixed(0);

let run = 0;
function measure(
	label: string,
	{ dashes = false, portals = false, rewinds = false, effects = true },
) {
	const samples: number[] = [];
	let most = 0;
	let heap = 0;
	for (let round = 0; round < 24; round++) {
		if (round === 4) {
			Bun.gc(true);
			heap = process.memoryUsage().heapUsed;
		}
		group.reset();
		bridge.start(`run-${run++}`);
		let branch = 0;
		let tick = 0;
		for (let i = 1; i <= 600; i++) {
			// Two seconds forward, one second of rewinding, and on from there in another branch.
			const reversing = rewinds && i % 180 >= 120;
			const from = performance.now();
			if (effects) {
				if (reversing) bridge.scrub(--tick);
				else {
					if (rewinds && i % 180 === 0) bridge.resume(++branch, tick);
					forward(++tick, dashes);
				}
				draw(tick, reversing, portals);
			}
			if (round >= 4) samples.push(performance.now() - from);
			most = Math.max(most, stage.getStatistics().particles);
		}
	}
	const instances = group.getStatistics();
	const cells = [
		quantile(samples, 0.5),
		quantile(samples, 0.95),
		quantile(samples, 1),
		effects ? instances.instances : 0,
		effects ? most : 0,
	];
	samples.length = 0;
	Bun.gc(true);
	console.log(
		`| ${label} | ${cells.join(" | ")} | ${process.memoryUsage().heapUsed - heap} |`,
	);
}

console.log(`${cpus()[0]?.model.trim()}, Bun ${Bun.version}\n`);
console.log(
	"| Scenario | Update µs, median | Update µs, p95 | Update µs, highest | Instances at the end | Most particles | Heap kept after 20 rounds, bytes |",
);
console.log("|---|---|---|---|---|---|---|");
measure("Effects off", { effects: false });
measure("Normal run", {});
measure("Dash every 0.75 s", { dashes: true });
measure("Repeated rewinds", { dashes: true, rewinds: true });
measure("Two portals and dashes", { dashes: true, portals: true });

air.dispose();
group.dispose();
view.dispose();
inner.dispose();
for (const part of parts) part.dispose();
