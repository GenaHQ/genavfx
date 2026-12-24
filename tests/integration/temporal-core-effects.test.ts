import { afterAll, beforeEach, expect, test } from "bun:test";
import {
	AmbientEmitter,
	type AmbientPresetName,
	ambientPresets,
	CameraImpulse,
	createParticleStage,
	FootImpacts,
	footSurfaces,
	particlePresets,
	ShiftableStage,
	type Triple,
} from "../../packages/core/src";

const stage = await createParticleStage(
	await Bun.file(
		"packages/core/src/generated/genavfx_wasm_bg.wasm",
	).arrayBuffer(),
);
afterAll(() => stage.dispose());
beforeEach(() => {
	stage.clear();
	stage.setBudget(1);
	stage.setGravity([0, -9.81, 0]);
	stage.update(0);
});
const frame = 1 / 60;
const length = (v: readonly number[]) => Math.hypot(...v);

test("camera offsets stay in their limits, repeat, and end", () => {
	const camera = new CameraImpulse({ maxOffset: 0.2, maxAngle: 0.03 });
	for (let i = 0; i < 40; i++)
		camera.add({
			time: 1 + i * 0.01,
			strength: 5,
			direction: [1, 2, 3],
			seed: i,
		});
	expect(camera.count).toBe(16);
	const seen: string[] = [];
	let most = 0;
	for (let i = 0; i <= 120; i++) {
		const { position, rotation } = camera.sample(1 + i / 60);
		expect(length(position)).toBeLessThanOrEqual(0.2 + 1e-9);
		expect(length(rotation)).toBeLessThanOrEqual(0.03 + 1e-9);
		most = Math.max(most, length(position));
		seen.push(JSON.stringify([position, rotation]));
	}
	expect(most).toBeGreaterThan(0.05);
	expect(length(camera.sample(3).position)).toBe(0);
	// Backward in time the same offsets appear.
	for (let i = 120; i >= 0; i--) {
		const { position, rotation } = camera.sample(1 + i / 60);
		expect(JSON.stringify([position, rotation])).toBe(seen[i]);
	}
	camera.truncate(0.5);
	expect(camera.count).toBe(0);
});

test("reduced motion holds the camera, and a push does not jump", () => {
	const camera = new CameraImpulse();
	camera.add({ time: 0 });
	let last = 0;
	for (let i = 0; i <= 60; i++) {
		const now = length(camera.sample(i / 240).position);
		expect(Math.abs(now - last)).toBeLessThan(0.02);
		last = now;
	}
	camera.setReducedMotion(true);
	expect(camera.sample(0.05).position).toEqual([0, 0, 0]);
	expect(camera.sample(0.05).rotation).toEqual([0, 0, 0]);
	const softer = new CameraImpulse({ reducedMotion: true, reducedShare: 0.2 });
	softer.add({ time: 0 });
	expect(length(softer.sample(0.05).position)).toBeGreaterThan(0);
	expect(length(softer.sample(0.05).position)).toBeLessThanOrEqual(0.036);
	softer.add({ time: Number.NaN });
	softer.add({ time: 0, strength: 0 });
	expect(softer.count).toBe(1);
	expect(() => new CameraImpulse({ maxOffset: -1 })).toThrow(RangeError);
});

test("a step takes the color of the ground, its normal and a part of the speed", () => {
	const feet = new FootImpacts(stage);
	const middle = () => {
		const packets = stage.packets();
		const sum = [0, 0, 0];
		for (let i = 0; i < packets.length; i += 16)
			for (let k = 0; k < 3; k++)
				sum[k] += packets[i + k] / (packets.length / 16);
		return sum;
	};
	const after = (velocity?: Triple, normal?: Triple) => {
		stage.clear();
		feet.contact({
			position: [0, 0, 0],
			velocity,
			normal,
			surface: "sand",
			seed: 5,
		});
		for (let i = 0; i < 8; i++) stage.update(frame);
		return middle();
	};
	const still = after();
	const moving = after([0, 0, -10]);
	expect(moving[2]).toBeLessThan(still[2] - 0.1);
	expect(moving[0]).toBeCloseTo(still[0], 4);
	expect(after(undefined, [1, 0, 0])[0]).toBeGreaterThan(0.05);
	// The palette of the sand is warm: more red than blue.
	const packets = stage.packets();
	for (let i = 0; i < packets.length; i += 16)
		expect(packets[i + 8]).toBeGreaterThan(packets[i + 10]);
	expect(after()).toEqual(still);
	expect(Object.keys(footSurfaces).length).toBe(5);
});

test("steps respect quality, reduced motion and a full stage", () => {
	const count = (quality: "off" | "low" | "high", reducedMotion = false) => {
		stage.clear();
		const feet = new FootImpacts(stage, { quality, reducedMotion });
		for (let i = 0; i < 20; i++) feet.contact({ position: [i, 0, 0], seed: i });
		stage.update(frame);
		return stage.getStatistics().particles;
	};
	expect(count("off")).toBe(0);
	const [low, high, reduced] = [
		count("low"),
		count("high"),
		count("high", true),
	];
	expect(low).toBeGreaterThan(0);
	expect(low).toBeLessThan(high);
	expect(reduced).toBeLessThan(high);
	stage.clear();
	const feet = new FootImpacts(stage);
	expect(feet.contact({ position: [Number.NaN, 0, 0] })).toBeNull();
	expect(() =>
		feet.contact({ position: [0, 0, 0], surface: "lava" as "sand" }),
	).toThrow(RangeError);
	for (let i = 0; i < 512; i++) stage.play("sparkle");
	expect(feet.contact({ position: [0, 0, 0] })).toBeNull();
	expect(feet.dropped).toBe(1);
});

test("a shift of the origin moves particles and trails without a jump or a streak", () => {
	const world = new ShiftableStage(stage);
	/** Play with or without shifts and give the picture relative to the body. */
	const run = (shifts: boolean) => {
		world.clear();
		let origin = 0;
		const place = (i: number): Triple => [0, 1, -i * 0.4 - origin];
		const trail = world.trail({ lifetime: 1, spacing: 0.2 });
		const loop = world.play("motion-streaks", { position: place(0), seed: 3 });
		for (let i = 1; i <= 90; i++) {
			// Also in the middle of an emission, between two updates.
			if (shifts && i % 20 === 0) {
				const before = -i * 0.4 - origin;
				origin += before;
				world.rebase([0, 0, -before]);
			}
			trail.extend(place(i));
			loop.place(place(i));
			world.update(frame);
		}
		const body = place(90)[2];
		const read = (data: Float32Array, stride: number) => {
			const all: number[][] = [];
			for (let i = 0; i < data.length; i += stride)
				all.push([data[i], data[i + 1], data[i + 2] - body]);
			return all;
		};
		return {
			particles: read(world.packets(), 16),
			ribbon: read(world.ribbons(), 13),
		};
	};
	const plain = run(false);
	const shifted = run(true);
	expect(plain.particles.length).toBeGreaterThan(5);
	expect(plain.ribbon.length).toBeGreaterThan(10);
	for (const kind of ["particles", "ribbon"] as const) {
		expect(shifted[kind].length).toBe(plain[kind].length);
		for (const [i, point] of shifted[kind].entries())
			for (let k = 0; k < 3; k++)
				expect(Math.abs(point[k] - plain[kind][i][k])).toBeLessThan(1e-3);
	}
	expect(length(world.offset)).toBeGreaterThan(10);
	// An empty stage goes back to small numbers.
	world.clear();
	expect(world.offset).toEqual([0, 0, 0]);
	expect(() => world.rebase([Number.NaN, 0, 0])).toThrow(RangeError);
});

test("gravity centers and the ground follow a shift", () => {
	const world = new ShiftableStage(stage);
	world.setGravityCenter([0, 0, 0], 20);
	world.play("sparkle", { position: [0, 5, 0] });
	world.rebase([100, 0, 0]);
	const ball = world.play("radial-gravity", { position: [100, 5, 0], seed: 1 });
	for (let i = 0; i < 30; i++) world.update(frame);
	expect(ball.playing).toBe(true);
	const packets = world.packets();
	for (let i = 0; i < packets.length; i += 16)
		expect(Math.abs(packets[i] - 100)).toBeLessThan(6);
	stage.setGravity([0, -9.81, 0]);
	stage.setGround([0, 0, 0], 0);
});

test("every ambient preset surrounds a moving anchor, also through a shift", () => {
	for (const name of Object.keys(ambientPresets) as AmbientPresetName[]) {
		for (const { effect } of ambientPresets[name].layers)
			expect(
				particlePresets[effect as "sparkle"].emitters.some((e) => e.loop),
			).toBe(true);
		stage.clear();
		const world = new ShiftableStage(stage);
		const air = new AmbientEmitter(world, name, { seed: 4 });
		let origin = 0;
		let near = 0;
		for (let i = 0; i < 240; i++) {
			if (i === 120) {
				origin = -i * 0.2;
				world.rebase([0, 0, -origin]);
			}
			const z = -i * 0.2 - origin;
			air.update({ position: [0, 0, z] }, [0, 0, -12]);
			world.update(frame);
			if (i < 121) continue;
			const packets = world.packets();
			for (let k = 0; k < packets.length; k += 16)
				if (Math.abs(packets[k + 2] - z) < 20) near++;
		}
		expect(near).toBeGreaterThan(100);
		// Without an anchor the air pauses, and it does not fail.
		air.update(null);
		air.update({ position: [0, 0, 0] });
		air.setIntensity(0);
		air.dispose();
		air.dispose();
		expect(world.getStatistics().effects).toBe(0);
	}
	expect(() => new AmbientEmitter(stage, "fog" as "steam")).toThrow(RangeError);
});

test("the air gets thinner with quality and reduced motion", () => {
	const count = (quality: "off" | "low" | "high", reducedMotion = false) => {
		stage.clear();
		const air = new AmbientEmitter(stage, "autumn-leaves", {
			quality,
			reducedMotion,
		});
		for (let i = 0; i < 180; i++) {
			air.update({ position: [0, 0, 0] });
			stage.update(frame);
		}
		const { particles } = stage.getStatistics();
		air.dispose();
		return particles;
	};
	const [off, low, high] = [count("off"), count("low"), count("high")];
	expect(off).toBe(0);
	expect(low).toBeGreaterThan(0);
	expect(low).toBeLessThan(high);
	expect(count("high", true)).toBeLessThan(high);
});
