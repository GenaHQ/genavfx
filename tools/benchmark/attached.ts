// Time emitters that follow moving mounts, without a renderer: bun tools/benchmark/attached.ts
import { cpus } from "node:os";
import {
	AttachedEmitter,
	AttachedEmitterSet,
	type BodyMotion,
	createParticleStage,
	LinkEmitter,
	type MountPose,
	type MountSource,
	type ParticlePresetName,
} from "../../packages/core/src";

const wasm = await Bun.file(
	"packages/core/src/generated/genavfx_wasm_bg.wasm",
).arrayBuffer();
const stage = await createParticleStage(wasm);
stage.setBudget(1, 100000);

/** Seconds of the host. Every mount reads it. */
let time = 0;
/** A socket at the end of an arm that turns about +Y at 3 rad/s, as a host would give it. */
function arm(index: number): MountSource {
	const pose: MountPose = { position: [0, 1, 0], rotation: [0, 0, 0, 1] };
	const position = pose.position as number[];
	const rotation = pose.rotation as number[];
	return () => {
		const angle = time * 3 + index;
		position[0] = index * 4 + Math.cos(angle) * 1.6;
		position[2] = -Math.sin(angle) * 1.6;
		rotation[1] = Math.sin(angle / 2);
		rotation[3] = Math.cos(angle / 2);
		return pose;
	};
}
const motion = (index: number): BodyMotion => ({
	linear: [0, 0, 0],
	angular: [0, 3, 0],
	center: [index * 4, 1, 0],
});
const percentile = (samples: ArrayLike<number>, share: number) =>
	samples[Math.floor(share * (samples.length - 1))] * 1000;

/** Time whole frames (mounts, emitters, stage, packets) and the part of the emitters alone. */
function measure(
	label: string,
	start: () => { update(): void; dispose(): void },
	print = true,
) {
	const frames = 600;
	stage.clear();
	time = 0;
	const running = start();
	const frame = () => {
		time += 1 / 60;
		const from = performance.now();
		running.update();
		const between = performance.now();
		stage.update(1 / 60);
		stage.packets();
		const to = performance.now();
		return [to - from, between - from];
	};
	// Let the effects fill up before the first sample.
	for (let i = 0; i < 120; i++) frame();
	const whole: number[] = [];
	const own: number[] = [];
	for (let i = 0; i < frames; i++) {
		const [all, emitters] = frame();
		whole.push(all);
		own.push(emitters);
	}
	whole.sort((a, b) => a - b);
	own.sort((a, b) => a - b);
	const { effects, particles } = stage.getStatistics();
	if (print)
		console.log(
			`| ${label} | ${effects} | ${particles} | ${percentile(whole, 0.5).toFixed(0)} | ${percentile(whole, 0.95).toFixed(0)} | ${percentile(own, 0.5).toFixed(1)} | ${percentile(own, 0.95).toFixed(1)} |`,
		);
	running.dispose();
}
const attached =
	(count: number, names: ParticlePresetName[], given = true) =>
	() => {
		const emitters = Array.from(
			{ length: count },
			(_, i) =>
				new AttachedEmitter(stage, names[i % names.length], arm(i), {
					seed: i + 1,
				}),
		);
		const motions = emitters.map((_, i) => motion(i));
		return {
			update() {
				for (let i = 0; i < count; i++)
					emitters[i].update(given ? motions[i] : undefined);
			},
			dispose() {
				for (const emitter of emitters) emitter.dispose();
			},
		};
	};
/** What a host does without the helper: one looping effect per mount, placed by hand. */
const placed = (count: number) => () => {
	const mounts = Array.from({ length: count }, (_, i) => arm(i));
	const effects = mounts.map((_, i) =>
		stage.play("thruster-plume", { seed: i + 1 }),
	);
	return {
		update() {
			for (let i = 0; i < count; i++) {
				const pose = mounts[i]();
				if (pose) effects[i].place(pose.position, pose.rotation);
			}
		},
		dispose() {
			for (const effect of effects) effect.kill();
		},
	};
};
const links = (count: number) => () => {
	const all = Array.from(
		{ length: count },
		(_, i) => new LinkEmitter(stage, "magnet-arcs", { seed: i + 1 }),
	);
	return {
		update() {
			for (let i = 0; i < count; i++)
				all[i].update(
					1 / 60,
					[i * 4, 2.5, 0],
					[i * 4 + Math.sin(time) * 2, 0.6, Math.cos(time)],
				);
		},
		dispose() {
			for (const link of all) link.dispose();
		},
	};
};

// The engine compiles hot code again. Let it finish before the first measurement.
measure("warm-up", attached(20, ["thruster-plume", "skid-dust"]), false);
console.log(
	`${new Date().toISOString().slice(0, 10)}, ${cpus()[0].model.trim()}, ${process.platform} ${process.arch}, Bun ${Bun.version}`,
);
console.log();
console.log(
	"| Scenario, 600 frames of 1/60 s | Effects at end | Particles at end | Frame median µs | Frame p95 µs | Emitters median µs | Emitters p95 µs |",
);
console.log("|---|---|---|---|---|---|---|");
const mixed: ParticlePresetName[] = [
	"thruster-plume",
	"nozzle-glow",
	"skid-dust",
	"wing-ribbons",
	"bubble-wake",
];
measure("No emitters", () => ({ update() {}, dispose() {} }));
for (const count of [1, 10, 50]) {
	measure(
		`${count} attached thruster plume${count > 1 ? "s" : ""}, velocity given`,
		attached(count, ["thruster-plume"]),
	);
}
measure(
	"50 attached thruster plumes, velocity derived",
	attached(50, ["thruster-plume"], false),
);
measure("50 thruster plumes placed by hand", placed(50));
for (const count of [1, 10, 50])
	measure(
		`${count} attached emitter${count > 1 ? "s" : ""}, five presets in turn`,
		attached(count, mixed),
	);
measure("10 links of three arcs", links(10));
stage.clear();
stage.update(0);

const bytes = () => stage.packets().buffer.byteLength;
const heap = () => {
	Bun.gc(true);
	return process.memoryUsage().heapUsed;
};
/** Repeat an operation and compare the memory after a tenth of the rounds with the end. */
function repeat(label: string, rounds: number, step: (round: number) => void) {
	for (let i = 0; i < rounds / 10; i++) step(i);
	// The samples are allocated first, so that they do not count as growth.
	const samples = new Float64Array(rounds);
	const wasmBefore = bytes();
	const heapBefore = heap();
	for (let i = 0; i < rounds; i++) {
		const from = performance.now();
		step(i);
		samples[i] = performance.now() - from;
	}
	samples.sort();
	const kib = (value: number) => `${(value / 1024).toFixed(0)}`;
	const { effects, trails } = stage.getStatistics();
	console.log(
		`| ${label} | ${rounds.toLocaleString("en")} | ${percentile(samples, 0.5).toFixed(1)} | ${percentile(samples, 0.95).toFixed(1)} | ${wasmBefore} → ${bytes()} | ${kib(heapBefore)} → ${kib(heap())} | ${effects} / ${trails} |`,
	);
}
console.log();
console.log(
	"| Repeated operation | Rounds | Median µs | p95 µs | Wasm bytes | JS heap KiB | Effects / trails left |",
);
console.log("|---|---|---|---|---|---|---|");
const swaps: ParticlePresetName[] = [
	"thruster-plume",
	"skid-dust",
	"wing-ribbons",
	"bubble-wake",
];
{
	const set = new AttachedEmitterSet<number>(stage);
	for (let key = 0; key < 8; key++) set.attach(key, "thruster-plume", arm(key));
	repeat("Swap the effect of one of 8 sockets, with a poof", 20000, (i) => {
		time += 1 / 60;
		set.swap(i % 8, swaps[i % swaps.length], { burst: "swap-poof" });
		set.update();
		stage.update(1 / 60);
	});
	set.dispose();
	stage.update(1 / 60);
}
repeat("Create, update and dispose an attached emitter", 100000, (i) => {
	const emitter = new AttachedEmitter(stage, "thruster-plume", arm(i % 8), {
		trail: i % 2 ? {} : undefined,
	});
	emitter.update();
	if (i % 4 === 0) stage.update(1 / 60);
	emitter.dispose();
});
{
	const set = new AttachedEmitterSet<number>(stage);
	repeat("Attach to and detach from a set", 100000, (i) => {
		set.attach(i % 8, "skid-dust", arm(i % 8));
		set.update();
		if (i % 4 === 0) stage.update(1 / 60);
		set.detach(i % 8);
	});
	set.dispose();
}
{
	const mount = arm(0);
	let present = true;
	const emitter = new AttachedEmitter(stage, "thruster-plume", () =>
		present ? mount() : null,
	);
	repeat("A mount that leaves and returns every 30 frames", 100000, (i) => {
		time += 1 / 60;
		present = Math.floor(i / 30) % 2 === 0;
		emitter.update();
		stage.update(1 / 60);
	});
	emitter.dispose();
}
stage.update(1 / 60);
const left = stage.getStatistics();
console.log();
console.log(
	`After disposing everything: ${left.effects} effects, ${left.particles} particles, ${left.trails} trails.`,
);
stage.dispose();
