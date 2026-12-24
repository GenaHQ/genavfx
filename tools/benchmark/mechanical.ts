// Time the mechanical effects without a renderer: bun tools/benchmark/mechanical.ts
// One update is what a frame costs before drawing: handles, stage, and the copy into the buffers of the view.
// Draw calls need a browser: node tests/mechanical.mjs --benchmark
import { cpus } from "node:os";
import {
	createParticleStage,
	impactResponse,
	PresentationTimeline,
	type Triple,
} from "../../packages/core/src";
import { MechanicalEffects } from "../../packages/three/src/mechanical";
import { ParticleView } from "../../packages/three/src/particles";

const stage = await createParticleStage(
	await Bun.file(
		"packages/core/src/generated/genavfx_wasm_bg.wasm",
	).arrayBuffer(),
);
const view = new ParticleView();
const effects = new MechanicalEffects(stage);
const frame = 1 / 60;
const materials = ["wood", "metal", "rubber"] as const;
const path: Triple[] = [
	[0, 0, 0],
	[2, 0, 0],
	[2, 1, 0],
	[4, 1, 0],
	[5, 3, 1],
];
const step = (seconds = frame) => {
	effects.update(seconds);
	stage.update(seconds);
	view.update(stage);
};
const impacts = (count: number) => () => {
	for (let i = 0; i < count; i++)
		effects.impact({
			point: [i % 10, Math.floor(i / 10), 0],
			response: impactResponse(materials[i % 3], 6),
			seed: i,
		});
};
const quantile = (samples: number[], share: number) =>
	[...samples].sort((a, b) => a - b)[Math.floor(share * (samples.length - 1))] *
	1000;

/** Repeat a scene that lasts `frames` and time every update of it. */
function measure(label: string, start: () => void, frames: number) {
	const samples: number[] = [];
	const first: number[] = [];
	let most = 0;
	let vertices = 0;
	for (let round = 0; round < 60; round++) {
		stage.clear();
		effects.clear();
		const begin = performance.now();
		start();
		for (let i = 0; i < frames; i++) {
			const from = i ? performance.now() : begin;
			step();
			// The first rounds warm the engine up. The first update also pays for starting the effects.
			if (round >= 10) (i ? samples : first).push(performance.now() - from);
			const seen = effects.getStatistics();
			most = Math.max(most, seen.particles);
			vertices = Math.max(vertices, seen.vertices);
		}
	}
	const cells = [
		quantile(first, 0.5),
		quantile(samples, 0.5),
		quantile(samples, 0.95),
	].map((value) => value.toFixed(0));
	console.log(`| ${label} | ${most} | ${vertices} | ${cells.join(" | ")} |`);
}

console.log(
	`${new Date().toISOString().slice(0, 10)}, ${cpus()[0].model.trim()}, ${process.platform} ${process.arch}, Bun ${Bun.version}\n`,
);
console.log(
	"| Scenario | Most particles | Most line vertices | First update µs, median | Later updates µs, median | Later updates µs, p95 |",
);
console.log("|---|---|---|---|---|---|");
// Half a second, while the particles of an impact live.
measure("Empty stage", () => {}, 30);
for (const count of [1, 10, 50])
	measure(`${count} simultaneous impacts`, impacts(count), 30);
const pulses = (count: number) => () => {
	for (let i = 0; i < count; i++)
		effects.pulse({ points: path, duration: 1 }).setProgress(i / count / 2);
};
measure("1 path pulse", pulses(1), 30);
measure("20 path pulses", pulses(20), 30);

// A dense run: a hit every 50 ms and a pulse every 200 ms, sought in both directions.
stage.clear();
effects.clear();
const timeline = new PresentationTimeline<number>(
	{
		clear() {
			stage.clear();
			effects.clear();
		},
		advance(seconds) {
			effects.update(seconds);
			stage.update(seconds);
		},
	},
	(index, { seed }) => {
		effects.impact({
			point: [index % 10, 0, 0],
			response: impactResponse(materials[index % 3], 6),
			seed,
		});
		if (index % 4 === 0) effects.pulse({ points: path, duration: 0.8 });
	},
);
timeline.begin("benchmark");
for (let i = 0; i < 1200; i++) timeline.submit(`${i}`, i, { time: i * 0.05 });
const heap = () => {
	Bun.gc(true);
	return process.memoryUsage().heapUsed;
};
const wasmBytes = () => stage.packets().buffer.byteLength;
/** Rebuild at 100 places spread over the minute. */
function rebuild(): number[] {
	const samples: number[] = [];
	for (let i = 0; i < 100; i++) {
		const from = performance.now();
		timeline.seek(3 + ((i * 37) % 57));
		view.update(stage);
		samples.push(performance.now() - from);
	}
	return samples;
}
rebuild();
console.log(
	"\n| 100 seek rebuilds | Median ms | p95 ms | Particles after | JS heap before → after, bytes | Wasm bytes | Line buffer, vertices |",
);
console.log("|---|---|---|---|---|---|---|");
for (let round = 1; round <= 5; round++) {
	const before = [heap(), wasmBytes(), effects.getStatistics().capacity];
	const samples = rebuild();
	const after = [heap(), wasmBytes(), effects.getStatistics().capacity];
	const pair = (k: number) =>
		`${before[k].toLocaleString("en")} → ${after[k].toLocaleString("en")}`;
	console.log(
		`| Round ${round} | ${(quantile(samples, 0.5) / 1000).toFixed(2)} | ${(quantile(samples, 0.95) / 1000).toFixed(2)} | ${effects.getStatistics().particles} | ${pair(0)} (${(after[0] - before[0]).toLocaleString("en")}) | ${pair(1)} | ${pair(2)} |`,
	);
}
effects.dispose();
view.dispose();
stage.dispose();
