// Time the particle stage alone, without a renderer: bun tools/benchmark/particles.ts
import { cpus } from "node:os";
import {
	createParticleStage,
	type ParticleDocument,
	type ParticlePresetName,
	particlePresets,
} from "../../packages/core/src";

const wasm = await Bun.file(
	"packages/core/src/generated/genavfx_wasm_bg.wasm",
).arrayBuffer();
const stage = await createParticleStage(wasm);
stage.setBudget(1, 100000);
const pool = (count: number): ParticleDocument => ({
	...particlePresets.confetti,
	id: `pool-${count}`,
	emitters: particlePresets.confetti.emitters.slice(0, 1).map((emitter) => ({
		...emitter,
		burst: Math.min(2000, count),
		lifetime: [30, 30],
	})),
});
function measure(label: string, start: () => void, frames = 240) {
	stage.clear();
	start();
	stage.update(1 / 60);
	const samples: number[] = [];
	for (let i = 0; i < frames; i++) {
		const from = performance.now();
		stage.update(1 / 60);
		stage.packets();
		samples.push(performance.now() - from);
	}
	samples.sort((a, b) => a - b);
	const at = (share: number) =>
		(samples[Math.floor(share * (samples.length - 1))] * 1000).toFixed(0);
	const { effects, particles } = stage.getStatistics();
	console.log(
		`| ${label} | ${effects} | ${particles} | ${at(0.5)} | ${at(0.95)} |`,
	);
}
const many = (name: ParticlePresetName, count: number) => () => {
	for (let i = 0; i < count; i++) stage.play(name, { position: [i, 0, 0] });
};
// The engine compiles hot code again. Let it finish before the first measurement.
many("debris-burst", 100)();
for (let i = 0; i < 600; i++) stage.update(1 / 600);
console.log(
	`${new Date().toISOString().slice(0, 10)}, ${cpus()[0].model.trim()}, ${process.platform} ${process.arch}, Bun ${Bun.version}`,
);
console.log();
console.log(
	"| Scenario | Effects at end | Particles at end | Median µs | p95 µs |",
);
console.log("|---|---|---|---|---|");
measure("No effects", () => {});
const impact = (count: number) => () => {
	many("landing-dust", count)();
	many("impact-ring", count)();
	many("debris-burst", count)();
};
// Short enough that the dust is still in the air at the end.
measure("One impact: dust, ring and debris", impact(1), 24);
measure("Ten simultaneous impacts", impact(10), 24);
measure("Twenty sparkle emitters", many("sparkle", 20));
measure("One hundred emitters", many("sparkle", 100));
for (const count of [1000, 5000, 10000])
	measure(`${count.toLocaleString("en")} particles`, () => {
		for (let left = count; left > 0; left -= 2000)
			stage.play(pool(Math.min(2000, left)));
	});
stage.clear();

const bytes = () => stage.packets().buffer.byteLength;
/** Repeat an operation and compare the Wasm memory after a tenth of the rounds with the end. */
async function repeat(
	label: string,
	rounds: number,
	step: (round: number) => void | Promise<void>,
) {
	for (let i = 0; i < rounds / 10; i++) await step(i);
	const before = bytes();
	const samples: number[] = [];
	for (let i = 0; i < rounds; i++) {
		const from = performance.now();
		await step(i);
		samples.push(performance.now() - from);
	}
	samples.sort((x, y) => x - y);
	const at = (share: number) =>
		(samples[Math.floor(share * (samples.length - 1))] * 1000).toFixed(1);
	console.log(
		`| ${label} | ${rounds.toLocaleString("en")} | ${at(0.5)} | ${at(0.95)} | ${before} → ${bytes()} |`,
	);
}
console.log();
console.log(
	"| Repeated operation | Rounds | Median µs | p95 µs | Wasm bytes |",
);
console.log("|---|---|---|---|---|");
await repeat("Play and kill an effect", 100000, (i) => {
	const effect = stage.play("landing-dust");
	if (i % 4 === 0) stage.update(1 / 60);
	effect.kill();
});
stage.clear();
stage.update(0);
await repeat("Create, use and dispose a stage", 2000, async () => {
	const other = await createParticleStage(wasm);
	other.play("confetti");
	other.trail().extend([0, 0, 0]);
	other.update(1 / 60);
	other.dispose();
});
const names = Object.keys(particlePresets) as ParticlePresetName[];
await repeat("Level transition: clear and start 40 effects", 2000, (i) => {
	stage.clear();
	for (let k = 0; k < 40; k++)
		stage.play(names[(i + k) % names.length], { position: [k, 0, 0] });
	stage.trail().extend([0, 0, 0]);
	stage.update(1 / 60);
});
stage.dispose();
