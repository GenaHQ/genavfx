import { afterAll, beforeEach, expect, test } from "bun:test";
import {
	AttachedEmitter,
	createParticleStage,
	LinkEmitter,
	type MountPose,
	type ParticleDocument,
	type ParticlePresetName,
	particlePresets,
	type Triple,
} from "../../packages/core/src";
import { objectMount } from "../../packages/three/src/mount";
import { ParticleView } from "../../packages/three/src/particles";

// The workspace root has no Three.js of its own.
const { Group, Matrix4, MeshStandardMaterial, Object3D, Vector3 } =
	(await import(
		Bun.resolveSync("three", `${import.meta.dir}/../../packages/three/src`)
	)) as typeof import("three");

const stage = await createParticleStage(
	await Bun.file(
		"packages/core/src/generated/genavfx_wasm_bg.wasm",
	).arrayBuffer(),
);
afterAll(() => stage.dispose());
beforeEach(() => {
	stage.clear();
	stage.update(0);
	stage.setGravity([0, -9.81, 0]);
	stage.setBudget(1);
});

const frame = 1 / 60;
const statistics = () => stage.getStatistics();
const count = () => statistics().particles;
const positions = () => {
	const packets = stage.packets();
	const all: Triple[] = [];
	for (let i = 0; i < packets.length; i += 16)
		all.push([packets[i], packets[i + 1], packets[i + 2]]);
	return all;
};
const near = (actual: readonly number[], expected: readonly number[]) => {
	expect(actual.length).toBe(expected.length);
	for (const [axis, value] of expected.entries())
		expect(actual[axis]).toBeCloseTo(value, 4);
};
/** A mount that moves along +X at a speed in m/s. */
const slider = (speed: number, direction: Triple = [0, 1, 0]) => {
	const pose: MountPose & { position: [number, number, number] } = {
		position: [0, 0, 0],
		rotation: [0, 0, 0, 1],
	};
	return {
		pose,
		direction,
		source: () => pose,
		step: () => {
			pose.position[0] += speed * frame;
		},
	};
};
/** Most particles alive while an effect follows a mount for a second. */
const most = (name: ParticlePresetName, strength: number, speed: number) => {
	stage.clear();
	const mount = slider(speed);
	const emitter = new AttachedEmitter(stage, name, mount.source, {
		strength,
		seed: 3,
	});
	let peak = 0;
	for (let i = 0; i < 60; i++) {
		mount.step();
		emitter.update();
		stage.update(frame);
		peak = Math.max(peak, count());
	}
	emitter.dispose();
	return peak;
};

const loops = [
	"thruster-plume",
	"nozzle-glow",
	"skid-dust",
	"wing-ribbons",
	"bubble-wake",
	"magnet-arcs",
] as const;
const shots = ["foot-puff", "spring-ring", "snap-sparks", "swap-poof"] as const;

test("the presets for attached effects are bundled as loops and one-shots", () => {
	const looping = (document: ParticleDocument) =>
		document.emitters.map((emitter) => emitter.loop === true);
	for (const name of loops) {
		expect(particlePresets[name].id).toBe(name);
		expect(looping(particlePresets[name])).not.toContain(false);
	}
	for (const name of shots) {
		expect(particlePresets[name].id).toBe(name);
		expect(looping(particlePresets[name])).not.toContain(true);
	}
});

test("a looping preset emits nothing at strength 0 and more with more strength", () => {
	for (const name of loops) {
		expect(most(name, 0, 6)).toBe(0);
		const one = most(name, 1, 6);
		const three = most(name, 3, 6);
		expect(one).toBeGreaterThan(3);
		expect(three).toBeGreaterThan(one * 2);
	}
});

test("a one-shot preset ends by itself and grows with its strength", () => {
	for (const name of shots) {
		const burst = (strength: number) => {
			stage.clear();
			const effect = stage.play(name, { strength, seed: 9 });
			let peak = 0;
			let frames = 0;
			for (; effect.playing && frames < 120; frames++) {
				stage.update(frame);
				peak = Math.max(peak, count());
			}
			expect(effect.playing).toBe(false);
			// Short enough for a click or a swap.
			expect(frames).toBeLessThan(60);
			return peak;
		};
		expect(burst(0)).toBe(0);
		expect(burst(3)).toBeGreaterThan(burst(0.5));
	}
});

test("the nozzle glow stays on its socket and the plume leaves along the direction", () => {
	// 20 m/s, a third of a meter per frame.
	const mount = slider(20);
	const glow = new AttachedEmitter(stage, "nozzle-glow", mount.source);
	for (let i = 0; i < 90; i++) {
		mount.step();
		glow.update();
		stage.update(frame);
	}
	expect(count()).toBeGreaterThan(8);
	for (const position of positions())
		expect(
			Math.hypot(...position.map((v, axis) => v - mount.pose.position[axis])),
		).toBeLessThan(0.5);
	glow.dispose();

	// A plume that points along −X at rest.
	stage.clear();
	const still = slider(0);
	const plume = new AttachedEmitter(stage, "thruster-plume", still.source, {
		direction: [-1, 0, 0],
	});
	for (let i = 0; i < 60; i++) {
		plume.update();
		stage.update(frame);
	}
	const all = positions();
	expect(all.length).toBeGreaterThan(20);
	const mean = [0, 1, 2].map(
		(axis) => all.reduce((sum, p) => sum + p[axis], 0) / all.length,
	);
	expect(mean[0]).toBeLessThan(-0.2);
	expect(Math.abs(mean[1])).toBeLessThan(0.15);
	expect(Math.abs(mean[2])).toBeLessThan(0.15);
	expect(Math.min(...all.map((p) => p[0]))).toBeLessThan(-0.8);
	expect(Math.max(...all.map((p) => p[0]))).toBeLessThan(0.1);
});

test("wing ribbons need movement, skid dust also slips in place, bubbles rise", () => {
	expect(most("wing-ribbons", 1, 0)).toBe(0);
	expect(most("wing-ribbons", 1, 12)).toBeGreaterThan(10);
	const idle = most("skid-dust", 1, 0);
	expect(idle).toBeGreaterThan(5);
	expect(most("skid-dust", 1, 12)).toBeGreaterThan(idle * 2);

	stage.clear();
	const mount = slider(4);
	const wake = new AttachedEmitter(stage, "bubble-wake", mount.source, {
		seed: 2,
	});
	for (let i = 0; i < 45; i++) {
		mount.step();
		wake.update();
		stage.update(frame);
	}
	wake.stop();
	const height = () =>
		positions().reduce((sum, p) => sum + p[1], 0) / Math.max(1, count());
	const before = height();
	for (let i = 0; i < 20; i++) stage.update(frame);
	expect(count()).toBeGreaterThan(10);
	expect(height()).toBeGreaterThan(before + 0.05);
});

test("a link draws arcs between two points and nowhere else", () => {
	const trace: ParticleDocument = {
		schemaVersion: "1.0",
		id: "trace",
		name: "Trace",
		category: "test",
		emitters: [
			{
				sprite: "disc",
				facing: "camera",
				space: "world",
				volume: { kind: "point" },
				perMeter: 20,
				loop: true,
				lifetime: [30, 30],
				size: [0.1, 0.1],
				colors: ["#ffffff"],
			},
		],
	};
	stage.define(trace);
	const from: Triple = [1, 2, 3];
	const to: Triple = [5, 2, 3];
	const link = new LinkEmitter(stage, trace, { seed: 5 });
	for (let i = 0; i < 120; i++) {
		link.update(frame, from, to);
		stage.update(frame);
	}
	expect(statistics().effects).toBe(3);
	// Two seconds at 5 m/s on three arcs with 20 particles per meter. A jump back that counted as
	// travel would add four fifths of that.
	expect(count()).toBeGreaterThan(540);
	expect(count()).toBeLessThan(640);
	let highest = 0;
	for (const [x, y, z] of positions()) {
		const away = Math.hypot(y - 2, z - 3);
		highest = Math.max(highest, away);
		expect(x).toBeGreaterThan(0.99);
		expect(x).toBeLessThan(5.01);
		// The arc is a parabola of the height `bulge` times the distance.
		const share = (x - 1) / 4;
		expect(Math.abs(away - 4 * 0.3 * 4 * share * (1 - share))).toBeLessThan(
			0.05,
		);
	}
	expect(highest).toBeGreaterThan(1.1);

	// Without one of the points nothing is emitted, and the effects wait.
	const before = count();
	for (const [a, b] of [
		[null, to],
		[from, null],
		[from, from],
		[[Number.NaN, 0, 0] as Triple, to],
	] as const) {
		for (let i = 0; i < 30; i++) {
			link.update(frame, a, b);
			stage.update(frame);
		}
		expect(statistics()).toMatchObject({ effects: 3, particles: before });
	}
	// The link returns far away. Nothing lies between the two places.
	for (let i = 0; i < 30; i++) {
		link.update(frame, [101, 2, 3], [105, 2, 3]);
		stage.update(frame);
	}
	expect(count()).toBeGreaterThan(before + 100);
	expect(positions().filter(([x]) => x > 6 && x < 100).length).toBe(0);

	// Strength 0, a stop and paused time leave nothing either.
	const settled = () => {
		const now = count();
		for (let i = 0; i < 20; i++) {
			link.update(frame, [101, 2, 3], [105, 2, 3]);
			stage.update(frame);
		}
		return count() - now;
	};
	link.setStrength(0);
	expect(settled()).toBe(0);
	link.setStrength(1);
	link.stop();
	expect(settled()).toBe(0);
	link.start();
	expect(settled()).toBeGreaterThan(50);
	const now = count();
	for (let i = 0; i < 20; i++) {
		link.update(0, [101, 2, 3], [105, 2, 3]);
		stage.update(0);
	}
	expect(count()).toBe(now);

	link.dispose();
	link.dispose();
	stage.update(frame);
	expect(statistics()).toMatchObject({ effects: 0, particles: 0 });
	expect(() => link.update(frame, from, to)).not.toThrow();
	expect(statistics().effects).toBe(0);
});

test("a link follows moving points through every direction and replays with its seed", () => {
	const record = (seed: number) => {
		stage.clear();
		stage.update(0);
		const link = new LinkEmitter(stage, "magnet-arcs", {
			seed,
			strands: 4,
			bulge: 0.5,
			speed: 8,
			twist: 1,
			trail: { width: 0.05, lifetime: 0.2 },
		});
		const seen: number[] = [];
		for (let i = 0; i < 240; i++) {
			const angle = i * 0.05;
			// The second point passes straight above and below the first.
			link.update(
				frame,
				[0, 1, 0],
				[
					2 * Math.sin(angle),
					1 + 2 * Math.cos(angle),
					0.3 * Math.sin(angle * 3),
				],
			);
			stage.update(frame);
			const packets = stage.packets();
			expect(packets.every(Number.isFinite)).toBe(true);
			expect(stage.ribbons().every(Number.isFinite)).toBe(true);
			expect(packets.length / 16).toBeLessThan(600);
			for (let p = 0; p < packets.length; p += 16)
				expect(
					Math.hypot(packets[p], packets[p + 1] - 1, packets[p + 2]),
				).toBeLessThan(3.2);
			seen.push(...packets);
		}
		expect(statistics()).toMatchObject({ effects: 4, trails: 4 });
		link.release();
		for (let i = 0; i < 60; i++) stage.update(frame);
		expect(statistics()).toMatchObject({ effects: 0, particles: 0, trails: 0 });
		return seen;
	};
	const first = record(21);
	expect(first.length).toBeGreaterThan(50000);
	expect(record(21)).toEqual(first);
	expect(record(22)).not.toEqual(first);

	for (const wrong of [
		{ strands: 0 },
		{ strands: 17 },
		{ strands: 1.5 },
		{ bulge: -0.1 },
		{ bulge: 3 },
		{ speed: 0 },
		{ speed: Number.POSITIVE_INFINITY },
		{ twist: Number.NaN },
		{ strength: 9 },
	])
		expect(() => new LinkEmitter(stage, "magnet-arcs", wrong)).toThrow(
			RangeError,
		);
});

test("an object in a scene is a mount with its world pose", () => {
	const root = new Group();
	const body = new Group();
	const socket = new Object3D();
	root.add(body);
	body.add(socket);
	body.position.set(1, 2, 3);
	body.rotation.y = Math.PI / 2;
	socket.position.set(1, 0, 0);
	const mount = objectMount(socket, { root });
	const pose = mount();
	// A quarter turn about +Y takes +X to −Z.
	near(pose?.position ?? [], [1, 2, 2]);
	near(pose?.rotation ?? [], [0, Math.SQRT1_2, 0, Math.SQRT1_2]);
	near(pose?.scale ?? [], [1, 1, 1]);
	// The same object every time, with the values of the moment.
	body.position.x = 11;
	expect(mount()).toBe(pose);
	near(pose?.position ?? [], [11, 2, 2]);

	// The scene was updated already: nothing is computed again.
	const lazy = objectMount(socket, { root, refresh: false });
	body.position.x = 21;
	near(lazy()?.position ?? [], [11, 2, 2]);
	root.updateMatrixWorld();
	near(lazy()?.position ?? [], [21, 2, 2]);

	// Out of the scene there is no mount, whichever parent was taken away.
	body.remove(socket);
	expect(mount()).toBeNull();
	expect(objectMount(socket)()).toBeNull();
	body.add(socket);
	expect(mount()).not.toBeNull();
	expect(objectMount(socket)()).not.toBeNull();
	root.remove(body);
	expect(mount()).toBeNull();
	// Without a root a parent is enough.
	expect(objectMount(socket)()).not.toBeNull();
	root.add(body);
	expect(mount()).not.toBeNull();
});

test("an emitter on a mirrored object emits mirrored", () => {
	const offset: Triple = [0.4, 0.1, 0.2];
	const direction: Triple = [1, 0.5, 0.25];
	for (const flip of [
		[-1, 1, 1],
		[1, -1, 1],
		[1, 1, -1],
	] as Triple[]) {
		const root = new Group();
		const side = new Group();
		const socket = new Object3D();
		root.add(side);
		side.add(socket);
		side.scale.set(...flip);
		side.position.set(2, 0, -1);
		socket.position.set(0.5, 0.25, 0);
		socket.rotation.set(0.3, -0.8, 0.2);
		const emitter = new AttachedEmitter(
			stage,
			"thruster-plume",
			objectMount(socket, { root }),
			{ offset, direction },
		);
		emitter.update();
		const matrix = new Matrix4().copy(socket.matrixWorld);
		expect(matrix.determinant()).toBeLessThan(0);
		near(
			emitter.position,
			new Vector3(...offset).applyMatrix4(matrix).toArray(),
		);
		const [x, y, z, w] = emitter.rotation;
		const way = new Vector3(0, 1, 0).applyQuaternion({ x, y, z, w });
		near(
			way.toArray(),
			new Vector3(...direction).transformDirection(matrix).toArray(),
		);
		emitter.dispose();
	}
});

test("a view draws chunks with a host material and leaves it as it was", () => {
	const chunkMaterial = new MeshStandardMaterial({
		color: 0x336699,
		roughness: 0.4,
		metalness: 0.2,
	});
	const before = JSON.stringify(chunkMaterial.toJSON());
	const version = chunkMaterial.version;
	let freed = 0;
	chunkMaterial.addEventListener("dispose", () => freed++);
	const view = new ParticleView({ chunkMaterial });
	const mount = slider(5);
	const emitter = new AttachedEmitter(stage, "skid-dust", mount.source);
	for (let i = 0; i < 40; i++) {
		mount.step();
		emitter.update();
		if (i % 10 === 0) emitter.burst("debris-burst", { strength: 4 });
		stage.update(frame);
		view.update(stage);
	}
	const sprites = particlePresets["debris-burst"].emitters.map((e) => e.sprite);
	expect(sprites).toContain("chunk");
	view.dispose();
	expect(JSON.stringify(chunkMaterial.toJSON())).toBe(before);
	expect(chunkMaterial.version).toBe(version);
	expect(freed).toBe(0);
});
