import { afterAll, beforeEach, expect, test } from "bun:test";
import {
	AttachedEmitter,
	AttachedEmitterSet,
	createParticleStage,
	type MountPose,
	type ParticleDocument,
	type ParticleEmitter,
	pointVelocity,
	type Quadruple,
	type Triple,
} from "../../packages/core/src";

// The workspace root has no Three.js of its own.
const { Matrix4, Quaternion, Vector3 } = (await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../packages/three/src`)
)) as typeof import("three");

const wasm = await Bun.file(
	"packages/core/src/generated/genavfx_wasm_bg.wasm",
).arrayBuffer();
const stage = await createParticleStage(wasm);
afterAll(() => stage.dispose());
beforeEach(() => {
	stage.clear();
	stage.update(0);
	stage.timeScale = 1;
	stage.setGravity([0, -9.81, 0]);
	stage.setBudget(1);
});

const frame = 1 / 60;
const level: Quadruple = [0, 0, 0, 1];
/** Rotation about +Y, which takes +X toward −Z. */
const aboutY = (angle: number): Quadruple => [
	0,
	Math.sin(angle / 2),
	0,
	Math.cos(angle / 2),
];
const run = (frames: number, each?: (index: number) => void) => {
	for (let i = 1; i <= frames; i++) {
		each?.(i);
		stage.update(frame);
	}
};
/** One particle per frame that lives long and starts at rest, unless changed. */
const flow = (
	id: string,
	change: Partial<ParticleEmitter> = {},
): ParticleDocument => {
	const document: ParticleDocument = {
		schemaVersion: "1.0",
		id,
		name: "Probe",
		category: "test",
		emitters: [
			{
				sprite: "disc",
				facing: "camera",
				space: "world",
				volume: { kind: "point" },
				rate: 60,
				loop: true,
				lifetime: [10, 10],
				size: [1, 1],
				colors: ["#ffffff"],
				...change,
			},
		],
	};
	stage.define(document);
	return document;
};
/** A mount that the test moves, removes and brings back. */
class Mount {
	pose: MountPose | null;
	constructor(
		position: Triple = [0, 0, 0],
		rotation: Quadruple = level,
		scale?: Triple,
	) {
		this.pose = { position, rotation, scale };
	}
	readonly source = () => this.pose;
	move(position: Triple, rotation: Quadruple = level) {
		this.pose = { ...this.pose, position, rotation };
	}
}
const statistics = () => stage.getStatistics();
const count = () => statistics().particles;
const positions = () => {
	const packets = stage.packets();
	const all: number[][] = [];
	for (let i = 0; i < packets.length; i += 16)
		all.push([packets[i], packets[i + 1], packets[i + 2]]);
	return all;
};
const newest = () => positions().at(-1) as number[];
const near = (
	actual: readonly number[],
	expected: readonly number[],
	digits = 3,
) => {
	expect(actual.length).toBe(expected.length);
	for (const [axis, value] of expected.entries())
		expect(actual[axis]).toBeCloseTo(value, digits);
};
const turned = (rotation: Quadruple, vector: Triple) =>
	new Vector3(...vector).applyQuaternion(new Quaternion(...rotation)).toArray();
/** Velocity of the newest particle in m/s, measured over ten frames in which nothing is born. */
const speedOfNewest = (emitter: AttachedEmitter) => {
	emitter.stop();
	const before = newest();
	run(10);
	return newest().map((value, axis) => (value - before[axis]) * 6);
};

test("the velocity of a point adds the turning of its body once", () => {
	expect(pointVelocity([1, 2, 3], [0, 0, 1], [1, 0, 0])).toEqual([1, 3, 3]);
	expect(pointVelocity([0, 0, 0], [0, 3, 0], [2, 0, 0])).toEqual([0, 0, -6]);
	expect(pointVelocity([4, 5, 6], [0, 0, 0], [7, 8, 9])).toEqual([4, 5, 6]);
});

test("the effect stands at the mount pose, then the offset, then the direction", () => {
	// A quarter turn about +Z takes +X to +Y and +Y to −X.
	const quarter: Quadruple = [0, 0, Math.SQRT1_2, Math.SQRT1_2];
	const mount = new Mount([1, 2, 3], quarter);
	const emitter = new AttachedEmitter(
		stage,
		flow("pose", { lift: [2, 2] }),
		mount.source,
		{ offset: [1, 0, 0] },
	);
	emitter.update();
	near(emitter.position, [1, 3, 3]);
	near(turned(emitter.rotation, [0, 1, 0]), [-1, 0, 0]);
	stage.update(frame);
	near(newest(), [1, 3, 3]);
	// The particle leaves along the direction, half a second at 2 m/s.
	emitter.stop();
	run(30, () => emitter.update());
	near(newest(), [0, 3, 3]);

	emitter.options.direction = [3, 0, 0];
	emitter.options.offset = [0, 0, -2];
	emitter.update();
	near(emitter.position, [1, 2, 1]);
	near(turned(emitter.rotation, [0, 1, 0]), [0, 1, 0]);
	// With +Y as the direction the effect has the axes of the mount.
	emitter.options.direction = [0, 1, 0];
	emitter.update();
	near(emitter.rotation, quarter);
});

test("a turning parent carries the emitter around and leaves world particles behind", () => {
	const mount = new Mount();
	const emitter = new AttachedEmitter(stage, flow("turn"), mount.source, {
		offset: [1, 0, 0],
		direction: [1, 0, 0],
	});
	run(90, (i) => {
		const angle = i * 0.1;
		mount.move([0, 0, 0], aboutY(angle));
		emitter.update();
		near(emitter.position, [Math.cos(angle), 0, -Math.sin(angle)]);
		near(turned(emitter.rotation, [0, 1, 0]), [
			Math.cos(angle),
			0,
			-Math.sin(angle),
		]);
	});
	expect(count()).toBe(90);
	// Every particle stayed on the circle, at most a chord behind where the emitter was.
	const angles = new Set<number>();
	for (const [x, y, z] of positions()) {
		expect(Math.hypot(x, z)).toBeGreaterThan(0.998);
		expect(Math.hypot(x, z)).toBeLessThan(1.0001);
		expect(y).toBe(0);
		angles.add(Math.round(Math.atan2(-z, x) * 10));
	}
	expect(angles.size).toBeGreaterThan(45);
});

test("local particles follow the mount, world particles keep their history, and neither moves on detach", () => {
	const mount = new Mount();
	const world = new AttachedEmitter(stage, flow("world"), mount.source);
	const local = new AttachedEmitter(
		stage,
		flow("local", { space: "local", perMeter: 20 }),
		mount.source,
	);
	const both = () => {
		world.update();
		local.update();
	};
	run(1, both);
	world.stop();
	local.stop();
	expect(count()).toBe(2);
	const [first, second] = [0, 1].map((index) => () => positions()[index]);
	mount.move([0, 2, 0], aboutY(Math.PI / 2));
	run(1, both);
	near(first(), [0, 0, 0]);
	near(second(), [0, 2, 0]);

	world.detach();
	local.detach();
	expect([world.mount, world.attached, world.running]).toEqual([
		null,
		false,
		false,
	]);
	mount.move([9, 9, 9]);
	run(30, both);
	near(first(), [0, 0, 0]);
	near(second(), [0, 2, 0]);
	expect(count()).toBe(2);
	expect(statistics().effects).toBe(2);

	// On another mount the effect continues there. The way to it leaves nothing.
	const other = new Mount([5, 0, 0]);
	local.attach(other.source);
	local.start();
	run(1, both);
	expect(local.attached).toBe(true);
	expect(count()).toBe(3);
	near(newest(), [5, 0, 0]);
	near(second(), [5, 0, 0]);
	near(first(), [0, 0, 0]);
});

test("particles inherit the derived velocity or the one the host gives, never both", () => {
	const document = flow("inherit", { inheritVelocity: 1 });
	const moving = (emitter: AttachedEmitter, mount: Mount, motion?: Triple) =>
		run(30, (i) => {
			mount.move([i * 0.1, 0, 0]);
			emitter.update(motion);
		});

	let mount = new Mount();
	let emitter = new AttachedEmitter(stage, document, mount.source);
	moving(emitter, mount);
	near(speedOfNewest(emitter), [6, 0, 0], 1);

	// The mount still travels along +X, yet the host says the point moves up.
	stage.clear();
	mount = new Mount();
	emitter = new AttachedEmitter(stage, document, mount.source);
	moving(emitter, mount, [0, 3, 0]);
	near(speedOfNewest(emitter), [0, 3, 0], 2);

	// Half of it reaches the particles, and the derived velocity returns when none is given.
	stage.clear();
	mount = new Mount();
	emitter = new AttachedEmitter(stage, document, mount.source, {
		inherit: 0.5,
	});
	moving(emitter, mount, [0, 3, 0]);
	near(speedOfNewest(emitter), [0, 1.5, 0], 2);
	emitter.start();
	run(30, (i) => {
		mount.move([3 + i * 0.1, 0, 0]);
		emitter.update();
	});
	near(speedOfNewest(emitter), [6, 0, 0], 1);

	expect(
		() => new AttachedEmitter(stage, document, null, { inherit: 2 }),
	).toThrow(RangeError);
});

test("the turning of a body reaches the particles exactly once", () => {
	const document = flow("spin", { inheritVelocity: 1 });
	// A nozzle two meters from an axle along +Y.
	const spin = (rate: number, given: boolean, inherit = 1) => {
		stage.clear();
		const mount = new Mount();
		const emitter = new AttachedEmitter(stage, document, mount.source, {
			inherit,
		});
		run(30, (i) => {
			const angle = rate * i * frame;
			mount.move([2 * Math.cos(angle), 0, -2 * Math.sin(angle)], aboutY(angle));
			emitter.update(
				given
					? { linear: [0, 0, 0], angular: [0, rate, 0], center: [0, 0, 0] }
					: undefined,
			);
		});
		return Math.hypot(...speedOfNewest(emitter));
	};
	// 3 rad/s on a 2 m arm is 6 m/s, from the body motion or from the movement of the point.
	expect(spin(3, true)).toBeCloseTo(6, 2);
	expect(spin(3, false)).toBeCloseTo(6, 1);
	expect(spin(3, true, 0.5)).toBeCloseTo(3, 2);
	// One whole turn per frame: the point is seen at one place, only the body knows its speed.
	const fast = 2 * Math.PI * 60;
	expect(spin(fast, false)).toBeLessThan(0.5);
	expect(spin(fast, true)).toBeCloseTo(2 * fast, 0);
});

test("a mirrored mount mirrors the offset and the direction", () => {
	const offset: Triple = [0.5, 0.2, 0.3];
	const direction: Triple = [1, 1, 0.5];
	const document = flow("mirror", { lift: [2, 2] });
	const emit = (mount: Mount) => {
		stage.clear();
		const emitter = new AttachedEmitter(stage, document, mount.source, {
			offset,
			direction,
		});
		emitter.update();
		stage.update(frame);
		const start = [...emitter.position];
		const way = turned(emitter.rotation, [0, 1, 0]);
		emitter.stop();
		run(30, () => emitter.update());
		const particle = newest();
		// The particle went where the effect points.
		near(
			particle,
			start.map((value, axis) => value + way[axis]),
		);
		return { start, way, particle };
	};
	const plain = emit(new Mount());
	const mirrored = emit(new Mount([0, 0, 0], level, [-1, 1, 1]));
	near(mirrored.start, [-plain.start[0], plain.start[1], plain.start[2]]);
	near(mirrored.way, [-plain.way[0], plain.way[1], plain.way[2]]);
	near(mirrored.particle, [
		-plain.particle[0],
		plain.particle[1],
		plain.particle[2],
	]);

	// Any pose and any mirrored axis agree with the matrix of the mount.
	for (const scale of [
		[-1, 1, 1],
		[1, -2, 1],
		[1, 1, -0.5],
		[-1, -1, -1],
		[2, 3, 0.5],
	] as Triple[]) {
		const position: Triple = [3, -1, 2];
		const rotation = new Quaternion()
			.setFromAxisAngle(new Vector3(1, 2, -1).normalize(), 1.1)
			.toArray() as Quadruple;
		const matrix = new Matrix4().compose(
			new Vector3(...position),
			new Quaternion(...rotation),
			new Vector3(...scale),
		);
		const { start, way } = emit(new Mount(position, rotation, scale));
		near(start, new Vector3(...offset).applyMatrix4(matrix).toArray());
		near(way, new Vector3(...direction).transformDirection(matrix).toArray());
	}
});

test("a direction without length stands on the +Y axis of the mount", () => {
	const quarter: Quadruple = [0, 0, Math.SQRT1_2, Math.SQRT1_2];
	for (const direction of [
		[0, 0, 0],
		[Number.NaN, 0, 0],
		[0, Number.POSITIVE_INFINITY, 0],
		[1e-20, 0, 0],
	] as Triple[]) {
		stage.clear();
		const mount = new Mount([1, 1, 1], quarter);
		const emitter = new AttachedEmitter(
			stage,
			flow("fallback", { lift: [1, 1] }),
			mount.source,
			{ direction },
		);
		run(5, () => emitter.update());
		near(emitter.rotation, quarter);
		expect(count()).toBe(5);
		expect(stage.packets().every(Number.isFinite)).toBe(true);
		const upward = emitter.burst(flow("pop", { rate: 0, burst: 1 }), {
			direction,
		});
		expect(upward?.playing).toBe(true);
	}
	// A mirrored +Y points the other way.
	const mount = new Mount([0, 0, 0], level, [1, -1, 1]);
	const emitter = new AttachedEmitter(stage, flow("fallback"), mount.source, {
		direction: [0, 0, 0],
	});
	emitter.update();
	near(turned(emitter.rotation, [0, 1, 0]), [0, -1, 0]);
});

test("a missing mount emits nothing, throws nothing and resumes cleanly", () => {
	const mount = new Mount();
	mount.pose = null;
	const emitter = new AttachedEmitter(
		stage,
		flow("missing", { perMeter: 50, inheritVelocity: 1 }),
		mount.source,
	);
	run(20, () => emitter.update());
	expect(statistics()).toMatchObject({ effects: 0, particles: 0 });
	expect([emitter.attached, emitter.running]).toEqual([false, true]);
	expect(emitter.burst("landing-dust")).toBeNull();

	mount.pose = { position: [0, 0, 0], rotation: level };
	run(10, () => emitter.update());
	expect(emitter.attached).toBe(true);
	expect(count()).toBe(10);

	// Gone for two seconds, or with a pose that is no pose, then back somewhere else.
	for (const broken of [
		null,
		{ position: [Number.NaN, 0, 0], rotation: level },
		{ position: [0, 0, 0], rotation: [0, 0, 0, 0] },
		{ position: [0, 0, 0], rotation: level, scale: [1, Number.NaN, 1] },
	] as (MountPose | null)[]) {
		const before = count();
		mount.pose = broken;
		run(120, () => emitter.update());
		expect(emitter.attached).toBe(false);
		expect(statistics()).toMatchObject({ effects: 1, particles: before });
		mount.pose = { position: [before, 40, 0], rotation: level };
		run(1, () => emitter.update());
		// One particle of the rate, at the new place and at rest. Nothing for the way there.
		expect(count()).toBe(before + 1);
		near(newest(), [before, 40, 0]);
		near(speedOfNewest(emitter), [0, 0, 0]);
		emitter.start();
	}
	expect(stage.packets().every(Number.isFinite)).toBe(true);
});

test("stopping keeps the slot and starting releases no backlog", () => {
	const mount = new Mount();
	const emitter = new AttachedEmitter(
		stage,
		flow("pause", { perMeter: 10 }),
		mount.source,
	);
	run(30, () => emitter.update());
	expect(count()).toBe(30);
	emitter.stop();
	emitter.stop();
	expect(emitter.running).toBe(false);
	// Two seconds and twenty meters pass.
	run(120, (i) => {
		mount.move([i / 6, 0, 0]);
		emitter.update();
	});
	expect(statistics()).toMatchObject({ effects: 1, particles: 30 });
	emitter.start();
	expect(emitter.running).toBe(true);
	run(1, () => emitter.update());
	expect(count()).toBe(31);
	near(newest(), [20, 0, 0]);

	// An emitter that waits for its start plays nothing before.
	emitter.stop();
	const late = new AttachedEmitter(stage, flow("late"), mount.source, {
		autoStart: false,
	});
	run(10, () => late.update());
	expect(statistics()).toMatchObject({ effects: 1, particles: 31 });
	late.start();
	run(10, () => late.update());
	expect(statistics()).toMatchObject({ effects: 2, particles: 41 });
});

test("the strength follows a signal and 0 emits nothing", () => {
	const mount = new Mount();
	const emitter = new AttachedEmitter(
		stage,
		flow("throttle", { lift: [2, 2], perMeter: 5 }),
		mount.source,
		{ strength: 0 },
	);
	const drive = (frames: number) =>
		run(frames, (i) => {
			mount.move([(mount.pose?.position[0] ?? 0) + 0.1, 0, 0]);
			emitter.update();
			expect(i).toBeGreaterThan(0);
		});
	drive(60);
	expect(statistics()).toMatchObject({ effects: 1, particles: 0 });
	emitter.setStrength(4);
	drive(1);
	// Four of the rate and nearly two of the tenth of a meter: counts scale with the strength.
	const born = count();
	expect(born === 5 || born === 6).toBe(true);
	emitter.setStrength(0);
	drive(60);
	expect(count()).toBe(born);
	// Speeds scale with the square root: 2 m/s becomes 4 m/s.
	near(speedOfNewest(emitter), [0, 4, 0], 2);
	for (const wrong of [-1, 8.5, Number.NaN]) {
		expect(() => emitter.setStrength(wrong)).toThrow(RangeError);
		expect(
			() => new AttachedEmitter(stage, "sparkle", null, { strength: wrong }),
		).toThrow(RangeError);
	}
});

test("a reset moves the effect without a streak, a burst or a ribbon across the jump", () => {
	const document = flow("jump", { perMeter: 50, inheritVelocity: 1 });
	const jump = (reset: boolean) => {
		stage.clear();
		stage.update(0);
		const mount = new Mount();
		const emitter = new AttachedEmitter(stage, document, mount.source, {
			trail: { lifetime: 5, spacing: 0.01 },
		});
		run(10, (i) => {
			mount.move([i * 0.02, 0, 0]);
			emitter.update();
		});
		const before = count();
		expect(stage.strips().length).toBe(1);
		mount.move([100, 0, 0]);
		if (reset) emitter.reset();
		run(1, () => emitter.update());
		const born = count() - before;
		const between = positions().filter(([x]) => x > 1 && x < 99.9).length;
		run(5, (i) => {
			mount.move([100 + i * 0.02, 0, 0]);
			emitter.update();
		});
		const strips = stage.strips().length;
		const speed = speedOfNewest(emitter);
		emitter.dispose();
		return { born, between, strips, speed };
	};
	const warped = jump(true);
	expect(warped).toMatchObject({ born: 1, between: 0, strips: 2 });
	near(warped.speed, [1.2, 0, 0], 1);
	// Without the reset the jump is travel: particles all along it and one ribbon.
	const travelled = jump(false);
	expect(travelled.born).toBeGreaterThan(1000);
	expect(travelled.between).toBeGreaterThan(1000);
	expect(travelled.strips).toBe(1);
});

test("a long frame or a far jump gives a bounded number of particles", () => {
	stage.setBudget(1, 100000);
	const document = flow("flood", {
		rate: 2000,
		perMeter: 200,
		inheritVelocity: 1,
		lifetime: [30, 30],
	});
	for (const [distance, seconds] of [
		[1e30, frame],
		[1e6, 0.5],
		[0, 10],
		[50, 10],
		[50, 1000],
	]) {
		stage.clear();
		const mount = new Mount();
		const emitter = new AttachedEmitter(stage, document, mount.source, {
			strength: 8,
		});
		emitter.update();
		stage.update(0);
		mount.move([distance, 0, 0]);
		emitter.update();
		stage.update(seconds);
		const born = count();
		expect(born).toBeGreaterThan(0);
		expect(born).toBeLessThanOrEqual(2000);
		expect(stage.packets().every(Number.isFinite)).toBe(true);
		// Nothing is owed: the next frame at rest gives its own share.
		emitter.update();
		stage.update(frame);
		expect(count() - born).toBeGreaterThanOrEqual(266);
		expect(count() - born).toBeLessThanOrEqual(268);
	}
});

test("the frame rate changes neither the particles per meter nor those per second", () => {
	const document = flow("even", { rate: 30, perMeter: 4 });
	const born = (steps: number[]) => {
		stage.clear();
		const mount = new Mount();
		const emitter = new AttachedEmitter(stage, document, mount.source);
		emitter.update();
		stage.update(0);
		let time = 0;
		for (const step of steps) {
			time += step;
			// 20 m/s.
			mount.move([time * 20, 0, 0]);
			emitter.update();
			stage.update(step);
		}
		return count();
	};
	// 0.6 seconds and 12 meters: 18 of the rate and 48 of the distance.
	const even = (fps: number) =>
		Array<number>(Math.round(fps * 0.6)).fill(1 / fps);
	for (const fps of [5, 10, 30, 60, 144])
		expect(Math.abs(born(even(fps)) - 66)).toBeLessThanOrEqual(1);
	const uneven = [0.004, 0.05, 0.016, 0.1, 0.03, 0.2, 0.001, 0.099, 0.1];
	expect(uneven.reduce((sum, step) => sum + step, 0)).toBeCloseTo(0.6, 9);
	expect(Math.abs(born(uneven) - 66)).toBeLessThanOrEqual(1);
});

test("paused time emits nothing and owes nothing", () => {
	const mount = new Mount();
	const emitter = new AttachedEmitter(
		stage,
		flow("frozen", { perMeter: 10, inheritVelocity: 1 }),
		mount.source,
	);
	run(10, () => emitter.update());
	const before = [...stage.packets()];
	// Both ways to pause, while an editor drags the part ten meters.
	for (const pause of [
		() => stage.update(0),
		() => {
			stage.timeScale = 0;
			stage.update(frame);
			stage.timeScale = 1;
		},
	]) {
		for (let i = 1; i <= 20; i++) {
			mount.move([(mount.pose?.position[0] ?? 0) + 0.5, 0, 0]);
			emitter.update();
			pause();
		}
		expect([...stage.packets()]).toEqual(before);
	}
	run(1, () => emitter.update());
	expect(count()).toBe(11);
	near(newest(), [20, 0, 0]);
	near(speedOfNewest(emitter), [0, 0, 0]);
});

test("a one-shot plays once per start and follows the mount meanwhile", () => {
	const document = flow("once", {
		space: "local",
		rate: 0,
		loop: false,
		burst: 1,
		lifetime: [0.5, 0.5],
	});
	const mount = new Mount();
	const emitter = new AttachedEmitter(stage, document, mount.source);
	run(10, (i) => {
		mount.move([i, 0, 0]);
		emitter.update();
	});
	expect(statistics()).toMatchObject({ effects: 1, particles: 1 });
	near(newest(), [10, 0, 0]);
	run(40, () => emitter.update());
	expect(statistics()).toMatchObject({ effects: 0, particles: 0 });
	run(10, () => emitter.update());
	expect(emitter.running).toBe(false);
	expect(statistics()).toMatchObject({ effects: 0, particles: 0 });
	emitter.start();
	run(1, () => emitter.update());
	expect(statistics()).toMatchObject({ effects: 1, particles: 1 });
	// A start during a play begins another one. The first finishes where it is.
	mount.move([20, 0, 0]);
	emitter.start();
	run(1, () => emitter.update());
	expect(statistics()).toMatchObject({ effects: 2, particles: 2 });
	expect(positions().map(([x]) => x)).toEqual([10, 20]);
	run(40, () => emitter.update());
	expect(statistics()).toMatchObject({ effects: 0, particles: 0 });
});

test("a burst plays at the mount and stays where it began", () => {
	const mount = new Mount([1, 0, 0], [0, 0, Math.SQRT1_2, Math.SQRT1_2]);
	const emitter = new AttachedEmitter(stage, flow("host"), mount.source, {
		offset: [0, 1, 0],
		autoStart: false,
	});
	const pop = flow("pop", {
		rate: 0,
		loop: false,
		burst: 1,
		lift: [2, 2],
		inheritVelocity: 1,
	});
	const effect = emitter.burst(pop, { velocity: [0, 0, 4] });
	expect(effect?.playing).toBe(true);
	stage.update(0);
	// The offset of the emitter, turned by the mount.
	near(newest(), [0, 0, 0]);
	mount.move([50, 0, 0]);
	run(30, () => emitter.update());
	// Half a second along −X with the mount and along +Z with the given velocity.
	near(newest(), [-1, 0, 2]);
	const other = emitter.burst(pop, { offset: [0, 0, 0], direction: [1, 0, 0] });
	stage.update(0);
	near(newest(), [50, 0, 0]);
	run(30);
	near(newest(), [51, 0, 0]);
	expect(other?.id).not.toBe(effect?.id);
	emitter.dispose();
	expect(emitter.burst(pop)).toBeNull();
});

test("emitters free what they own, also when created and destroyed over and over", () => {
	const document = flow("short", { lifetime: [0.05, 0.05], perMeter: 4 });
	const mount = new Mount();
	for (let i = 0; i < 1500; i++) {
		const emitter = new AttachedEmitter(stage, document, mount.source, {
			trail: { lifetime: 0.05 },
		});
		mount.move([i * 0.1, 0, 0]);
		emitter.update();
		stage.update(frame);
		mount.move([i * 0.1 + 0.05, 0, 0]);
		emitter.update();
		stage.update(frame);
		// Every other one fades out by itself, the rest go at once.
		if (i % 2) emitter.release();
		else emitter.dispose();
		emitter.dispose();
		emitter.update();
		expect(emitter.running).toBe(false);
		const { effects, trails } = statistics();
		expect(effects).toBeLessThanOrEqual(8);
		expect(trails).toBeLessThanOrEqual(8);
	}
	run(30);
	expect(statistics()).toMatchObject({ effects: 0, particles: 0, trails: 0 });
});

test("a set swaps effects on its keys without leaking slots", () => {
	const loop = flow("loop-a", { lifetime: [0.1, 0.1] });
	const other = flow("loop-b", { lifetime: [0.1, 0.1], rate: 120 });
	const pop = flow("swap-pop", {
		rate: 0,
		loop: false,
		burst: 3,
		lifetime: [0.1, 0.1],
	});
	const sockets = ["front", "rear", "left", "right", "top", "tail"];
	const mounts = new Map(
		sockets.map((key, index) => [key, new Mount([index, 0, 0])]),
	);
	const set = new AttachedEmitterSet<string>(stage);
	for (const key of sockets)
		set.attach(key, loop, (mounts.get(key) as Mount).source, { seed: 7 });
	expect(set.size).toBe(6);
	expect([...set.keys()]).toEqual(sockets);
	expect(set.swap("nowhere", other)).toBeNull();
	expect(set.detach("nowhere")).toBe(false);

	const tick = () => {
		set.update();
		stage.update(frame);
	};
	for (let i = 0; i < 6; i++) tick();
	expect(statistics()).toMatchObject({ effects: 6, particles: 36 });
	// 600 swaps start 1,200 effects, more than twice the slots of a stage.
	for (let round = 0; round < 100; round++) {
		for (const key of sockets) {
			const before = set.get(key);
			const next = set.swap(key, round % 2 ? loop : other, { burst: pop });
			expect(next).not.toBe(before);
			expect(set.get(key)).toBe(next as AttachedEmitter);
			expect(before?.running).toBe(false);
		}
		for (let i = 0; i < 8; i++) tick();
		// Six loops. The released ones and the bursts ended within eight frames.
		expect(statistics().effects).toBe(6);
	}
	expect(statistics()).toMatchObject({ effects: 6, particles: 36, trails: 0 });

	// A motion per key, a reset for all, and the removal of one.
	const seen: string[] = [];
	set.update((key) => {
		seen.push(key);
		return key === "front" ? [0, 1, 0] : undefined;
	});
	expect(seen).toEqual(sockets);
	set.reset();
	expect(set.detach("tail")).toBe(true);
	expect(set.get("tail")).toBeUndefined();
	for (let i = 0; i < 8; i++) tick();
	expect(statistics().effects).toBe(5);
	set.dispose();
	set.dispose();
	expect(set.size).toBe(0);
	stage.update(frame);
	expect(statistics()).toMatchObject({ effects: 0, particles: 0, trails: 0 });
	// The set works again afterwards.
	set.attach("front", loop, (mounts.get("front") as Mount).source);
	tick();
	expect(statistics().effects).toBe(1);
	set.dispose();
});

test("emitters survive a cleared stage and can be disposed after a disposed one", async () => {
	const mount = new Mount();
	const emitter = new AttachedEmitter(stage, flow("clear"), mount.source, {
		trail: {},
	});
	run(5, (i) => {
		mount.move([i, 0, 0]);
		emitter.update();
	});
	expect(statistics()).toMatchObject({ effects: 1, particles: 5, trails: 1 });
	stage.clear();
	expect(statistics()).toMatchObject({ effects: 0, particles: 0, trails: 0 });
	// A looping effect returns by itself.
	run(5, (i) => {
		mount.move([5 + i, 0, 0]);
		emitter.update();
	});
	expect(statistics()).toMatchObject({ effects: 1, particles: 5, trails: 1 });
	stage.clear();
	emitter.dispose();
	emitter.dispose();
	stage.update(frame);
	expect(statistics()).toMatchObject({ effects: 0, particles: 0, trails: 0 });

	const short = await createParticleStage(wasm);
	const first = new AttachedEmitter(short, "sparkle", mount.source, {
		trail: {},
	});
	const set = new AttachedEmitterSet(short);
	set.attach("a", "sparkle", mount.source);
	first.update();
	set.update();
	short.update(frame);
	short.dispose();
	first.dispose();
	first.release();
	set.dispose();
	expect(() => first.update()).not.toThrow();
});

test("the same calls and seeds give the same particles", () => {
	const document = flow("replay", {
		perMeter: 5,
		inheritVelocity: 1,
		speed: [1, 3],
		volume: { kind: "sphere", radius: 0.3, inner: 0 },
	});
	const record = (seed: number) => {
		stage.clear();
		stage.update(0);
		const mount = new Mount();
		const set = new AttachedEmitterSet<number>(stage);
		for (const key of [0, 1, 2])
			set.attach(key, document, mount.source, {
				seed: seed + key,
				offset: [key, 0, 0],
				direction: [1, key, 0],
			});
		const seen: number[] = [];
		run(120, (i) => {
			const angle = i * 0.07;
			mount.pose =
				i > 40 && i < 50
					? null
					: {
							position: [Math.sin(angle) * 3, 0, i * 0.05],
							rotation: aboutY(angle),
						};
			if (i === 70) set.reset();
			if (i === 80) set.swap(1, "skid-dust", { seed, burst: "snap-sparks" });
			if (i === 90) set.get(2)?.stop();
			if (i === 100) set.get(2)?.start();
			set.get(0)?.setStrength(1 + (i % 3));
			set.update((key) => (key === 0 ? [0, i * 0.01, 0] : undefined));
			seen.push(...stage.packets());
		});
		set.dispose();
		return seen;
	};
	const first = record(11);
	expect(first.length).toBeGreaterThan(10000);
	expect(record(11)).toEqual(first);
	expect(record(12)).not.toEqual(first);
});

test("effects that never use an attached emitter are unchanged by idle ones", () => {
	const record = (idle: boolean) => {
		stage.clear();
		stage.update(0);
		const mount = new Mount();
		const waiting = idle
			? new AttachedEmitter(stage, "thruster-plume", mount.source, {
					autoStart: false,
				})
			: null;
		const empty = idle ? new AttachedEmitterSet(stage) : null;
		const absent = idle
			? new AttachedEmitter(stage, "skid-dust", () => null)
			: null;
		const effects = (["steam-train", "sparkle", "landing-dust"] as const).map(
			(name, index) => stage.play(name, { seed: 40 + index }),
		);
		const seen: number[] = [];
		run(90, (i) => {
			mount.move([i * 0.3, 1, 0], aboutY(i * 0.2));
			for (const [index, effect] of effects.entries())
				effect.place([i * 0.1, index, Math.sin(i * 0.1)], aboutY(i * 0.05));
			waiting?.update([1, 2, 3]);
			absent?.update();
			empty?.update();
			empty?.reset();
			seen.push(...stage.packets());
		});
		waiting?.dispose();
		absent?.dispose();
		empty?.dispose();
		return seen;
	};
	const plain = record(false);
	expect(plain.length).toBeGreaterThan(10000);
	expect(record(true)).toEqual(plain);
});
