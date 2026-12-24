import { afterAll, afterEach, beforeEach, expect, test } from "bun:test";
import {
	createParticleStage,
	impactResponse,
	Path,
	PresentationTimeline,
	particlePresets,
	type Triple,
} from "../../packages/core/src";
import {
	goalParticles,
	MechanicalEffects,
	type MechanicalPoint,
} from "../../packages/three/src/mechanical";
import { ParticleView } from "../../packages/three/src/particles";

// The workspace root has no Three.js of its own.
const { Group, Object3D, Scene, Vector3 } = (await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../packages/three/src`)
)) as typeof import("three");
type Mesh = import("three").Mesh;

const wasm = await Bun.file(
	"packages/core/src/generated/genavfx_wasm_bg.wasm",
).arrayBuffer();
const stage = await createParticleStage(wasm);
afterAll(() => stage.dispose());
let effects: MechanicalEffects;
let scene: InstanceType<typeof Scene>;
beforeEach(() => {
	stage.clear();
	stage.update(0);
	stage.setBudget(1);
	effects = new MechanicalEffects(stage);
	scene = new Scene();
	scene.add(effects.object);
});
afterEach(() => effects.dispose());

const frame = 1 / 60;
const run = (seconds: number, each?: () => void) => {
	for (let i = 0; i < Math.round(seconds * 60); i++) {
		each?.();
		effects.update(frame);
		stage.update(frame);
	}
};
const mesh = () => effects.object.children[0] as Mesh;
/** Center of every cross-section of the lines, with its opacity. */
const lines = () => {
	const { array } = (
		mesh().geometry.getAttribute("position") as unknown as {
			data: { array: Float32Array };
		}
	).data;
	const all: { at: Triple; alpha: number; width: number }[] = [];
	const { vertices } = effects.getStatistics();
	for (let i = 0; i < vertices * 13; i += 26)
		all.push({
			at: [array[i], array[i + 1], array[i + 2]],
			width: array[i + 7],
			alpha: array[i + 11],
		});
	return all;
};
const written = () => {
	const { array } = (
		mesh().geometry.getAttribute("position") as unknown as {
			data: { array: Float32Array };
		}
	).data;
	return array.subarray(0, effects.getStatistics().vertices * 13);
};
/** Middle of the lines, weighted by opacity. */
const middle = () => {
	const sum = [0, 0, 0];
	let weight = 0;
	for (const { at, alpha } of lines()) {
		weight += alpha;
		for (let i = 0; i < 3; i++) sum[i] += at[i] * alpha;
	}
	return sum.map((value) => value / weight);
};
const hash = () =>
	`${Bun.hash(new Uint8Array(stage.packets().slice().buffer))}-${Bun.hash(new Uint8Array(written().slice().buffer))}`;
const line: MechanicalPoint[] = [
	[0, 0, 0],
	[2, 0, 0],
	[2, 1, 0],
	[2, 1, 4],
];

test("fifty impacts in one update stay within the budget", () => {
	stage.setBudget(1, 600);
	for (let i = 0; i < 50; i++)
		effects.impact({
			point: [i, 0, 0],
			normal: [0, 1, 0],
			response: impactResponse("metal", 1e6),
			seed: i,
		});
	run(frame);
	const { oneShots, particles, dropped } = effects.getStatistics();
	expect(oneShots).toBe(50);
	expect(particles).toBeGreaterThan(300);
	expect(particles).toBeLessThanOrEqual(600);
	expect(dropped).toBe(0);
	stage.setBudget(1);
	for (let i = 0; i < 200; i++)
		effects.impact({
			point: [i, 0, 0],
			response: impactResponse("wood", 5),
		});
	expect(effects.getStatistics().oneShots).toBe(128);
	expect(effects.getStatistics().dropped).toBe(122);
	run(2);
	expect(effects.getStatistics()).toMatchObject({ oneShots: 0, particles: 0 });
});

test("a full stage drops effects instead of failing", () => {
	for (let i = 0; i < 512; i++) stage.play("sparkle");
	expect(effects.goal({ point: [0, 0, 0] })).toBeNull();
	expect(effects.getStatistics().dropped).toBe(2);
	const trails = Array.from({ length: 70 }, () => effects.trail());
	let x = 0;
	run(0.1, () => {
		x += 1;
		for (const [i, trail] of trails.entries()) trail.moveTo([x, i, 0]);
	});
	expect(stage.getStatistics().trails).toBe(64);
});

test("one-shot effects stand on their normal and accept useless input", () => {
	effects.bell({ point: [1, 2, 3], axis: [0, 0, -5], intensity: 1, seed: 1 });
	run(0.2);
	const packets = stage.packets();
	expect(packets.length).toBeGreaterThan(0);
	const [x, y, z, w] = packets.subarray(4, 8);
	const normal = new Vector3(0, 1, 0).applyQuaternion({ x, y, z, w } as never);
	expect(normal.z).toBeCloseTo(-1, 3);
	expect(
		effects.bell({ point: [0, 0, 0], axis: [0, 1, 0], intensity: 0 }),
	).toBe(null);
	const response = impactResponse("wood", 4);
	expect(effects.impact({ point: [Number.NaN, 0, 0], response })).toBeNull();
	expect(effects.impact({ point: [0, 0, 0], response: null })).toBeNull();
	for (const normal of [
		[0, 0, 0],
		[Number.NaN, 0, 0],
	] as const)
		expect(
			effects.impact({ point: [0, 0, 0], normal, response }),
		).not.toBeNull();
	expect(effects.splash({ point: [0, 0, 0], speed: 0 })).toBeNull();
	expect(effects.splash({ point: [0, 0, 0], speed: 4 })).not.toBeNull();
	run(0.1);
});

test("the goal flourish keeps to its budget and plays once", () => {
	const authored = ["confetti", "collect-burst"] as const;
	const total = authored
		.flatMap((name) => particlePresets[name].emitters)
		.reduce((sum, emitter) => sum + (emitter.burst ?? 0), 0);
	expect(total).toBe(goalParticles);
	for (const budget of [10, 24, 40, 88, 89]) {
		stage.clear();
		effects.goal({ point: [0, 0, 0], budget, seed: 3 });
		run(0.1);
		const { particles } = stage.getStatistics();
		expect(particles).toBeLessThanOrEqual(budget);
		expect(particles).toBeGreaterThan(budget * 0.6);
	}
	run(4);
	expect(stage.getStatistics()).toMatchObject({ effects: 0, particles: 0 });
	expect(() => effects.goal({ point: [0, 0, 0], budget: 500 })).toThrow();
});

test("a pulse moves by arc length, forwards and backwards", () => {
	const path = new Path(line);
	const there = effects.pulse({ points: line });
	const back = effects.pulse({ points: line, reverse: true });
	for (const progress of [0, 0.2, 0.5, 0.9, 1]) {
		there.setProgress(progress);
		back.setProgress(progress);
		effects.update(0);
		for (const [pulse, share] of [
			[there, progress],
			[back, 1 - progress],
		] as const) {
			const want = path.at(share * path.length).position;
			for (let i = 0; i < 3; i++)
				expect(pulse.position?.[i]).toBeCloseTo(want[i], 6);
		}
		expect(lines().every(({ at }) => at.every(Number.isFinite))).toBe(true);
	}
	there.setProgress(0.5);
	back.dispose();
	effects.update(0);
	// The tail lies behind the flash, also around a corner. The round light is 0.24 m wide.
	const reach = Math.max(...lines().map(({ at }) => at[2]));
	expect(reach).toBeLessThan((there.position?.[2] as number) + 0.25);
	expect(there.active).toBe(true);
	run(5);
	expect(there.progress).toBe(0.5);
});

test("a timed pulse ends after its duration at every quality", () => {
	for (const quality of ["low", "medium", "high"] as const) {
		effects.setQuality(quality);
		const pulse = effects.pulse({ points: line, duration: 0.5 });
		run(0.25);
		expect(pulse.progress).toBeCloseTo(0.5, 6);
		run(0.2);
		expect(pulse.active).toBe(true);
		run(0.3);
		expect(pulse.active).toBe(false);
		expect(effects.getStatistics()).toMatchObject({ handles: 0, vertices: 0 });
	}
});

test("a pulse draws while its tail is shorter than a rounding step", () => {
	for (let step = 1; step <= 16; step++) {
		const pulse = effects.pulse({ points: line, duration: 0.5 });
		effects.update(0.62 - step * 2 ** -53);
		expect(pulse.active).toBe(true);
		expect(lines().every(({ at }) => at.every(Number.isFinite))).toBe(true);
		pulse.dispose();
	}
});

test("paths without length and missing endpoints draw nothing", () => {
	const paths: MechanicalPoint[][] = [
		[],
		[[1, 1, 1]],
		[
			[1, 1, 1],
			[1, 1, 1],
		],
		[
			[Number.NaN, 0, 0],
			[1, 0, 0],
		],
	];
	for (const points of paths) {
		const pulse = effects.pulse({ points });
		pulse.setProgress(0.5);
		const beam = effects.beam({ points });
		run(0.2);
		expect(pulse.position).toBeNull();
		expect(effects.getStatistics()).toMatchObject({ vertices: 0, effects: 0 });
		pulse.dispose();
		beam.dispose();
	}
	const ends = [
		[null, null],
		[[0, 0, 0], null],
		[
			[1, 1, 1],
			[1, 1, 1],
		],
		[
			[0, 0, 0],
			[Number.NaN, 0, 0],
		],
	] as [MechanicalPoint | null, MechanicalPoint | null][];
	const field = effects.magnet();
	for (const [from, to] of ends) {
		field.setEndpoints(from, to);
		run(0.5);
		expect(effects.getStatistics().vertices).toBe(0);
	}
});

test("zero-length pieces do not disturb a path", () => {
	const repeated = line.flatMap((point) => [point, point, point]);
	const clean = effects.pulse({ points: line });
	const messy = effects.pulse({ points: repeated });
	for (const progress of [0, 0.3, 0.7, 1]) {
		clean.setProgress(progress);
		messy.setProgress(progress);
		effects.update(frame);
		expect(messy.position).toEqual(clean.position);
		expect(written().every(Number.isFinite)).toBe(true);
	}
	// A path that turns straight back is fine as well.
	const back = effects.pulse({
		points: [
			[0, 0, 0],
			[1, 0, 0],
			[0, 0, 0],
		],
	});
	back.setProgress(0.5);
	effects.update(frame);
	expect(back.position).toEqual([1, 0, 0]);
	expect(written().every(Number.isFinite)).toBe(true);
});

test("a beam draws exactly the given segments", () => {
	effects.setQuality("low");
	const beam = effects.beam({ points: line, fade: 0 });
	run(frame);
	expect(lines().map(({ at }) => at)).toEqual([
		line[0],
		line[1],
		line[1],
		line[2],
		line[2],
		line[3],
	] as Triple[]);
	expect(stage.getStatistics().effects).toBe(0);
	effects.setQuality("high");
	run(0.2);
	expect(stage.getStatistics().effects).toBe(1);
	const packets = stage.packets();
	expect(packets.length).toBeGreaterThan(0);
	// The sparks start at the end and fly back along the last segment.
	for (let i = 0; i < packets.length; i += 16) {
		expect(packets[i + 2]).toBeLessThanOrEqual(4.001);
		expect(packets[i + 2]).toBeGreaterThan(3.4);
	}
	beam.hit = false;
	run(1);
	expect(stage.getStatistics().particles).toBe(0);
	beam.stop();
	run(0.1);
	expect(effects.getStatistics().vertices).toBe(0);
	beam.dispose();
	stage.update(frame);
	expect(stage.getStatistics().effects).toBe(0);
});

test("air stays inside its field and fades when it stops", () => {
	const air = effects.airflow({
		origin: [1, 0, 0],
		direction: [0, 3, 0],
		length: 2,
		width: 0.6,
		angle: 0.3,
	});
	let most = 0;
	run(3, () => {
		for (const { at, width } of lines()) {
			most = Math.max(most, at[1]);
			expect(at[1]).toBeGreaterThanOrEqual(-1e-5);
			expect(at[1]).toBeLessThanOrEqual(2 + 1e-5);
			const radius = 0.3 + at[1] * Math.tan(0.3);
			expect(Math.hypot(at[0] - 1, at[2]) + width / 2).toBeLessThan(
				radius + 1e-5,
			);
		}
	});
	expect(most).toBeGreaterThan(1.9);
	air.set({ length: 0.5 });
	run(frame);
	expect(Math.max(...lines().map(({ at }) => at[1]))).toBeLessThanOrEqual(
		0.5 + 1e-6,
	);
	air.stop();
	run(0.5);
	expect(effects.getStatistics().vertices).toBe(0);
	air.start();
	run(0.5);
	expect(effects.getStatistics().vertices).toBeGreaterThan(0);
	air.set({ length: 0 });
	run(frame);
	expect(effects.getStatistics().vertices).toBe(0);
	expect(() => air.set({ width: Number.NaN })).toThrow(RangeError);
});

test("arcs follow objects and fade out when one is removed", () => {
	const magnet = new Object3D();
	const carrier = new Group();
	const target = new Object3D();
	carrier.add(target);
	scene.add(magnet, carrier);
	const field = effects.magnet({ from: magnet, to: target });
	carrier.position.x = 4;
	run(0.5);
	expect(middle()[0]).toBeCloseTo(2, 1);
	carrier.position.x = 8;
	run(frame);
	expect(middle()[0]).toBeCloseTo(4, 1);
	carrier.removeFromParent();
	run(0.1);
	expect(effects.getStatistics().vertices).toBeGreaterThan(0);
	run(0.3);
	expect(effects.getStatistics().vertices).toBe(0);
	scene.add(carrier);
	run(0.3);
	expect(effects.getStatistics().vertices).toBeGreaterThan(0);
	field.stop();
	run(0.3);
	expect(effects.getStatistics().vertices).toBe(0);
});

test("handles follow a moving parent and survive its removal", () => {
	const parent = new Group();
	const base = new Group().add(parent);
	scene.add(base);
	const beam = effects.beam({
		parent,
		fade: 0,
		points: [
			[0, 0, 0],
			[1, 0, 0],
		],
	});
	const spring = effects.spring({ parent, position: [0, 0, 0], fade: 0 });
	const wake = effects.wake({ parent });
	base.position.set(0, 5, 0);
	parent.rotation.z = Math.PI / 2;
	run(0.2);
	const tops = lines().map(({ at }) => at[1]);
	expect(Math.max(...tops)).toBeCloseTo(6, 4);
	expect(stage.getStatistics().effects).toBe(1);
	spring.setTravel(1);
	expect(spring.release()).not.toBeNull();
	base.removeFromParent();
	spring.setTravel(1);
	wake.set([0, 0, 0], 0.5, 4);
	run(1);
	expect(effects.getStatistics()).toMatchObject({
		detached: 3,
		vertices: 0,
		particles: 0,
	});
	expect(spring.release()).toBeNull();
	expect(beam.attached).toBe(false);
	scene.add(base);
	run(0.2);
	expect(effects.getStatistics().detached).toBe(0);
	expect(effects.getStatistics().vertices).toBeGreaterThan(0);
	expect(stage.getStatistics().particles).toBeGreaterThan(0);
	base.removeFromParent();
	for (const handle of [beam, spring, wake]) handle.dispose();
	run(1);
	expect(effects.getStatistics()).toMatchObject({ handles: 0, effects: 0 });
});

test("a spring shows its travel and bursts along its normal", () => {
	const spring = effects.spring({
		position: [0, 1, 0],
		normal: [1, 0, 0],
		radius: 0.5,
		stroke: 0.2,
	});
	const radius = () =>
		Math.max(...lines().map(({ at }) => Math.hypot(at[1] - 1, at[2])));
	run(frame);
	expect(effects.getStatistics().vertices).toBe(0);
	spring.setTravel(0.05);
	run(frame);
	const slack = radius();
	spring.setTravel(0.2);
	run(frame);
	expect(spring.compression).toBeCloseTo(1);
	expect(radius()).toBeLessThan(slack);
	expect(lines().every(({ at }) => Math.abs(at[0]) < 1e-6)).toBe(true);
	expect(spring.release(undefined, 4)).not.toBeNull();
	expect(spring.compression).toBe(0);
	run(0.1);
	const packets = stage.packets();
	let forward = 0;
	for (let i = 0; i < packets.length; i += 16) forward += packets[i];
	expect(forward).toBeGreaterThan(0);
	run(0.5);
	expect(effects.getStatistics().vertices).toBe(0);
	expect(spring.release()).toBeNull();
});

test("a wake needs speed and a body that cuts the surface", () => {
	const wake = effects.wake({ seed: 1 });
	let x = 0;
	const swim = (immersion: number, speed: number) => {
		stage.clear();
		run(0.5, () => {
			x += speed * frame;
			wake.set([x, 0, 0], immersion, speed);
		});
		return stage.getStatistics().particles;
	};
	const full = swim(0.5, 4);
	expect(full).toBeGreaterThan(10);
	expect(swim(0.5, 1)).toBeLessThan(full);
	expect(swim(1, 4)).toBe(0);
	expect(swim(0, 4)).toBe(0);
	expect(swim(0.5, 4)).toBeGreaterThan(10);
	wake.set(null);
	run(1.2);
	expect(stage.getStatistics().particles).toBe(0);
});

test("a trail starts above its speed, pauses and gives its slot back", () => {
	const trail = effects.trail({ minSpeed: 2, lifetime: 0.3 });
	let x = 0;
	const roll = (speed: number, seconds: number) =>
		run(seconds, () => {
			x += speed * frame;
			trail.moveTo([x, 0, 0]);
		});
	const vertices = () => stage.ribbons().length / 13;
	roll(1, 0.3);
	expect(stage.getStatistics().trails).toBe(0);
	roll(5, 0.3);
	expect(trail.visible).toBe(true);
	expect(vertices()).toBeGreaterThan(8);
	effects.pause();
	const held = vertices();
	for (let i = 0; i < 20; i++) {
		trail.moveTo([x, 0, 0]);
		effects.update(frame);
		stage.update(0);
	}
	expect(vertices()).toBe(held);
	effects.resume();
	// The seek must not join the old place and the new one.
	x = 100;
	effects.clear();
	roll(5, 0.1);
	const ribbons = stage.ribbons();
	let start = 0;
	for (const count of stage.strips()) {
		const from = ribbons[start * 13];
		const to = ribbons[(start + count - 1) * 13];
		expect(Math.abs(to - from)).toBeLessThan(3);
		start += count;
	}
	roll(0.5, 1);
	expect(trail.visible).toBe(false);
	expect(stage.getStatistics().trails).toBe(0);
	roll(5, 0.2);
	stage.clear();
	effects.clear();
	roll(5, 0.2);
	expect(vertices()).toBeGreaterThan(4);
	trail.dispose();
	run(0.6);
	expect(stage.getStatistics().trails).toBe(0);
});

test("a small body gets a trail with points of its own size", () => {
	const points = (spacing?: number) => {
		const trail = effects.trail({ minSpeed: 0.1, lifetime: 1, spacing });
		let x = 0;
		run(0.25, () => {
			x += 0.01;
			trail.moveTo([x, 0, 0]);
		});
		const count = stage.strips()[0];
		trail.dispose();
		stage.clear();
		return count;
	};
	expect(points(0.01)).toBeGreaterThan(points() * 2);
});

test("magnetic arcs hold still at speed 0", () => {
	const field = effects.magnet({ from: [0, 0, 0], to: [1, 0, 0], speed: 0 });
	run(0.5);
	const still = written().slice();
	expect(still.length).toBeGreaterThan(0);
	run(0.5);
	expect(written()).toEqual(still);
	field.setSpeed(1);
	run(0.5);
	expect(written()).not.toEqual(still);
	expect(() => field.setSpeed(-1)).toThrow(RangeError);
});

test("a beam without a core only adds soft light around the ray", () => {
	effects.beam({ points: line, fade: 0, core: 0, hit: false });
	run(frame);
	// One strip for each of the three segments, four widths of the core wide, and nothing that covers.
	expect(lines().map(({ at }) => at)).toEqual([
		line[0],
		line[1],
		line[1],
		line[2],
		line[2],
		line[3],
	] as Triple[]);
	expect(lines().every(({ width }) => width === Math.fround(0.2))).toBe(true);
	const drawn = written();
	for (let i = 12; i < drawn.length; i += 13) expect(drawn[i]).toBe(1);
	// The soft light is left out at low quality, and no line is left then.
	effects.setQuality("low");
	run(frame);
	expect(effects.getStatistics().vertices).toBe(0);
	expect(() => effects.beam({ core: 2 })).toThrow(RangeError);
	expect(() => effects.beam({ flow: -1 })).toThrow(RangeError);
});

test("the sparkle of a beam can stand off its end, at a size of its own", () => {
	const ray: MechanicalPoint[] = [
		[0, 0, 0],
		[2, 0, 0],
	];
	/** Size and depth of the glow, which stays where the sparkle stands. */
	const glow = (options: Parameters<typeof effects.beam>[0]) => {
		const beam = effects.beam({ points: ray, fade: 0, ...options });
		run(0.2);
		const packets = stage.packets();
		const found: { size: number; z: number }[] = [];
		for (let i = 0; i < packets.length; i += 16)
			if (packets[i] === 2 && packets[i + 1] === 0)
				found.push({ size: packets[i + 3], z: packets[i + 2] });
		beam.dispose();
		stage.clear();
		stage.update(0);
		return found;
	};
	const usual = glow({});
	expect(usual.length).toBeGreaterThan(0);
	expect(usual.every(({ z }) => z === 0)).toBe(true);
	const moved = glow({ hitScale: 3, hitOffset: [0, 0, 1.5] });
	expect(moved.length).toBe(usual.length);
	for (const [i, { size, z }] of moved.entries()) {
		expect(z).toBe(1.5);
		expect(size).toBeCloseTo(usual[i].size * 3, 4);
	}
	// The ray itself stays where its points are.
	effects.beam({ points: ray, fade: 0, hitOffset: [0, 0, 1.5] });
	run(frame);
	expect(lines().every(({ at }) => at[2] === 0)).toBe(true);
	expect(() => effects.beam({ hitScale: 0 })).toThrow(RangeError);
	expect(() => effects.beam({ hitOffset: [0, Number.NaN, 0] })).toThrow(
		RangeError,
	);
});

test("light runs along a beam at the speed of its flow", () => {
	// A ray as long as the distance between two bright stretches, which is 36 widths.
	const ray: MechanicalPoint[] = [
		[0, 0, 0],
		[1.8, 0, 0],
	];
	effects.beam({ points: ray, fade: 0, core: 0, hit: false, flow: 2 });
	const brightest = () =>
		lines().reduce((best, next) => (next.alpha > best.alpha ? next : best))
			.at[0];
	effects.update(0, 0);
	expect(lines().every(({ at }) => at[0] >= 0 && at[0] <= 1.8)).toBe(true);
	const start = brightest();
	// 0.45 m further after 0.225 s, within the distance between two cross-sections.
	effects.update(0, 0.225);
	expect(Math.abs(brightest() - start - 0.45)).toBeLessThan(0.12);
	// One whole distance later the picture is the same again.
	effects.update(0, 0.9);
	expect(brightest()).toBeCloseTo(start, 5);
	// Without a time of the host the seconds count.
	effects.update(0.225);
	expect(Math.abs(brightest() - start - 0.45)).toBeLessThan(0.12);
});

test("looping lines take their phase from the time of the host", () => {
	effects.airflow();
	effects.magnet({ from: [0, 0, 0], to: [1, 0, 0] });
	effects.beam({ points: line, flow: 1, hit: false });
	const at = (time: number) => {
		effects.update(frame, time);
		return [...written()];
	};
	run(1);
	const first = at(2.5);
	expect(first.length).toBeGreaterThan(0);
	expect(at(7)).not.toEqual(first);
	// The seconds that passed in between do not show.
	run(0.4);
	expect(at(2.5)).toEqual(first);
	// Paused lines hold still, whatever the time is.
	effects.pause();
	expect(at(9)).toEqual(first);
	effects.resume();
	expect(at(9)).not.toEqual(first);
	expect(() => effects.update(0, Number.NaN)).toThrow(RangeError);
});

test("pause holds the handles and resume continues without catching up", () => {
	const pulse = effects.pulse({ points: line, duration: 1 });
	effects.airflow();
	run(0.5);
	const before = [...written()];
	effects.pause();
	for (let i = 0; i < 90; i++) effects.update(frame);
	expect([...written()]).toEqual(before);
	expect(pulse.progress).toBeCloseTo(0.5, 6);
	effects.resume();
	effects.update(frame);
	expect(pulse.progress).toBeCloseTo(0.5 + frame, 6);
	expect(() => effects.update(-1)).toThrow(RangeError);
	effects.stop();
	run(1);
	expect(effects.getStatistics().vertices).toBe(0);
});

test("clear also ends the burst of a spring", () => {
	const spring = effects.spring({ position: [0, 0, 0] });
	const burst = spring.release(1);
	run(frame);
	expect(burst?.playing).toBe(true);
	expect(effects.getStatistics().oneShots).toBe(1);
	effects.clear();
	expect(burst?.playing).toBe(false);
	expect(effects.getStatistics()).toMatchObject({ oneShots: 0, handles: 1 });
});

test("clear removes what was started and keeps what lasts", () => {
	const foreign = stage.play("sparkle");
	const manual = effects.pulse({ points: line });
	const timed = effects.pulse({ points: line, duration: 5 });
	const air = effects.airflow();
	effects.goal({ point: [0, 0, 0] });
	run(0.3);
	effects.clear();
	expect(timed.active).toBe(false);
	expect([manual.active, air.active, foreign.playing]).toEqual([
		true,
		true,
		true,
	]);
	expect(effects.getStatistics()).toMatchObject({
		handles: 2,
		oneShots: 0,
		effects: 1,
	});
});

test("a seek rebuilds the same picture for the same seeds", () => {
	type Event = { point: Triple; kind: "hit" | "pulse" | "bell" };
	const timeline = new PresentationTimeline<Event>(
		{
			clear: () => {
				stage.clear();
				effects.clear();
			},
			advance: (seconds) => {
				effects.update(seconds);
				stage.update(seconds);
			},
		},
		({ point, kind }, { seed }) => {
			if (kind === "hit")
				effects.impact({ point, response: impactResponse("wood", 5), seed });
			else if (kind === "bell")
				effects.bell({ point, axis: [0, 0, 1], intensity: 0.8, seed });
			else effects.pulse({ points: line, duration: 0.8 });
		},
	);
	timeline.begin("run");
	for (let i = 0; i < 60; i++) {
		const event: Event = {
			point: [i, 0, 0],
			kind: (["hit", "pulse", "bell"] as const)[i % 3],
		};
		timeline.submit(`run:${i}`, event, { time: i * 0.1 });
		timeline.submit(`run:${i}`, event, { time: i * 0.1 });
	}
	expect(timeline.getStatistics()).toMatchObject({ duplicates: 60, played: 1 });
	for (let i = 0; i < 300; i++) timeline.advance(frame);
	timeline.seek(3.05);
	const first = hash();
	const statistics = effects.getStatistics();
	expect(statistics.particles).toBeGreaterThan(20);
	expect(statistics.handles).toBeGreaterThan(1);
	timeline.seek(5.5);
	expect(hash()).not.toBe(first);
	timeline.seek(0.4);
	timeline.seek(3.05);
	expect(hash()).toBe(first);
	expect(effects.getStatistics()).toEqual(statistics);
	timeline.reset();
	effects.update(0);
	expect(effects.getStatistics()).toMatchObject({
		handles: 0,
		effects: 0,
		particles: 0,
	});
});

test("all handles share one mesh and one material, and disposal is complete", () => {
	const view = new ParticleView();
	scene.add(view.object);
	const handles = Array.from({ length: 40 }, (_, i) =>
		effects.airflow({ origin: [i, 0, 0] }),
	);
	const { material } = mesh();
	const freed: string[] = [];
	(material as import("three").Material).addEventListener("dispose", () =>
		freed.push("material"),
	);
	run(0.5);
	expect(effects.object.children.length).toBe(1);
	expect(effects.getStatistics().growths).toBeGreaterThan(0);
	const { capacity } = effects.getStatistics();
	handles[0].dispose();
	handles[0].dispose();
	run(frame);
	expect(freed).toEqual([]);
	expect(mesh().material).toBe(material);
	expect(effects.getStatistics()).toMatchObject({ handles: 39, capacity });
	mesh().geometry.addEventListener("dispose", () => freed.push("geometry"));
	effects.goal({ point: [0, 0, 0] });
	const foreign = stage.play("sparkle");
	stage.update(frame);
	view.update(stage);
	effects.dispose();
	effects.dispose();
	expect(freed.sort()).toEqual(["geometry", "material"]);
	expect(effects.object.parent).toBeNull();
	expect(handles.every((handle) => !handle.active)).toBe(true);
	expect(foreign.playing).toBe(true);
	expect(stage.getStatistics().effects).toBe(1);
	effects.update(frame);
	expect(effects.getStatistics().handles).toBe(0);
	expect(() => effects.airflow()).toThrow("disposed");
	expect(view.object.parent).toBe(scene);
	view.dispose();
});

test("disposal works after the stage is gone", async () => {
	const own = await createParticleStage(wasm);
	const other = new MechanicalEffects(own);
	const beam = other.beam({ points: line });
	const trail = other.trail({ minSpeed: 0 });
	other.goal({ point: [0, 0, 0] });
	for (let i = 0; i < 5; i++) {
		trail.moveTo([i, 0, 0]);
		other.update(frame);
		own.update(frame);
	}
	own.dispose();
	beam.dispose();
	other.dispose();
	expect(trail.active).toBe(false);
});
