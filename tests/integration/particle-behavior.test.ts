import { afterAll, beforeEach, expect, test } from "bun:test";
import {
	createParticleStage,
	type ParticleDocument,
	ParticleEffect,
	type ParticleEmitter,
	particlePresets,
	type Quadruple,
	type Triple,
} from "../../packages/core/src";
import { GlowPulse, ParticleView } from "../../packages/three/src/particles";

// The workspace root has no Three.js of its own.
const three = (await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../packages/three/src`)
)) as typeof import("three");
const { Group, Mesh, MeshStandardMaterial, BoxGeometry, Quaternion, Vector3 } =
	three;

const wasm = await Bun.file(
	"packages/core/src/generated/genavfx_wasm_bg.wasm",
).arrayBuffer();
const stage = await createParticleStage(wasm);
afterAll(() => stage.dispose());
beforeEach(() => {
	stage.clear();
	stage.update(0);
	stage.setGravity([0, -9.81, 0]);
	stage.setBudget(1);
});

const frame = 1 / 60;
const run = (seconds: number, each?: (time: number) => void) => {
	const ended: number[] = [];
	for (let i = 1; i <= Math.round(seconds * 60); i++) {
		each?.(i * frame);
		ended.push(...stage.update(frame));
	}
	return ended;
};
/** One long-lived particle that starts at rest in the emitter origin, unless changed. */
const probe = (change: Partial<ParticleEmitter> = {}): ParticleDocument => ({
	schemaVersion: "1.0",
	id: "probe",
	name: "Probe",
	category: "test",
	emitters: [
		{
			sprite: "disc",
			facing: "camera",
			space: "world",
			volume: { kind: "point" },
			burst: 1,
			lifetime: [10, 10],
			size: [1, 1],
			colors: ["#ffffff"],
			...change,
		},
	],
});
const play = (change: Partial<ParticleEmitter>, options = {}) => {
	const document = probe(change);
	stage.define(document);
	const effect = stage.play(document, options);
	stage.update(0);
	return effect;
};
const particle = (index = 0) => [
	...stage.packets().slice(index * 16, index * 16 + 16),
];
const near = (actual: readonly number[], expected: readonly number[]) => {
	for (const axis of [0, 1, 2])
		expect(actual[axis]).toBeCloseTo(expected[axis], 1);
};
/** Quarter turns about the view axis with the surface normal of each. */
const quarters = [0, 1, 2, 3].map((quarter) => {
	const angle = (quarter * Math.PI) / 2;
	return {
		rotation: [
			0,
			0,
			Math.sin(angle / 2),
			Math.cos(angle / 2),
		] as unknown as Quadruple,
		normal: [-Math.sin(angle), Math.cos(angle), 0] as Triple,
	};
});

test("local particles follow the emitter and world particles stay", () => {
	for (const [space, expected] of [
		["local", [-1, 2, 0]],
		["world", [0, 1, 0]],
	] as const) {
		stage.clear();
		const effect = play({ space, lift: [1, 1] });
		run(1);
		near(particle(), [0, 1, 0]);
		effect.place([0, 2, 0], quarters[1].rotation);
		stage.update(0);
		near(particle(), expected);
	}
});

test("local particles keep their place in the frame of a moving parent", () => {
	const parent = new Group();
	const socket = new Group();
	socket.position.set(1, 0.5, 0);
	parent.add(socket);
	const at = new Vector3();
	const turn = new Quaternion();
	const pose = (): [Triple, Quadruple] => {
		socket.updateWorldMatrix(true, false);
		socket.matrixWorld.decompose(at, turn, new Vector3());
		return [at.toArray(), turn.toArray() as unknown as Quadruple];
	};
	const [position, rotation] = pose();
	const effect = play({ space: "local", lift: [1, 1] }, { position, rotation });
	run(1);
	effect.place(...pose());
	run(2, (time) => {
		parent.position.set(time, -time, 2 * time);
		parent.rotation.set(time, 0.4 * time, -time);
		effect.place(...pose());
	});
	const seen = parent.worldToLocal(new Vector3(...particle().slice(0, 3)));
	near(seen.toArray(), [1, 0.5 + 3, 0]);
});

test("gravity can change several times while particles fly", () => {
	play({ gravity: 1, space: "world" });
	run(0.5);
	const [, fallen] = particle();
	expect(fallen).toBeCloseTo(-9.81 / 8, 0);
	stage.setGravity([0, 9.81, 0]);
	run(1);
	// The pull back up first cancels the speed of the fall.
	expect(particle()[1]).toBeGreaterThan(fallen);
	stage.setGravity([9.81, 0, 0]);
	run(0.5);
	expect(particle()[0]).toBeCloseTo(9.81 / 8, 0);
	// Local particles also fall toward the ground of the world, whatever way the emitter faces.
	for (const { rotation } of quarters) {
		stage.clear();
		stage.setGravity([0, -9.81, 0]);
		play({ gravity: 1, space: "local" }, { rotation });
		run(0.5);
		const [x, y] = particle();
		expect(x).toBeCloseTo(0, 3);
		expect(y).toBeCloseTo(-9.81 / 8, 0);
	}
});

test("emission follows the surface at all four quarter turns", () => {
	for (const { rotation, normal } of quarters)
		for (const space of ["world", "local"] as const)
			for (const options of [{ normal }, { rotation }]) {
				stage.clear();
				play({ space, lift: [2, 2] }, options);
				run(0.5);
				near(particle(), normal);
				// Dust from a disc spreads in the plane of the surface only.
				stage.clear();
				play(
					{
						space,
						volume: { kind: "disc", radius: 0.5, inner: 0 },
						speed: [1, 2],
						burst: 20,
					},
					options,
				);
				run(0.5);
				for (let i = 0; i < 20; i++) {
					const [x, y] = particle(i);
					expect(x * normal[0] + y * normal[1]).toBeCloseTo(0, 4);
				}
				// A surface sprite lies flat: its local +Y is the normal.
				stage.clear();
				play({ space, facing: "surface" }, options);
				const [, , , , ...rest] = particle();
				const up = new Vector3(0, 1, 0).applyQuaternion(
					new Quaternion(...(rest.slice(0, 4) as unknown as Quadruple)),
				);
				near(up.toArray(), normal);
			}
});

test("particles inherit the chosen share of the emitter velocity", () => {
	for (const inheritVelocity of [0, 0.5, 1]) {
		stage.clear();
		const effect = play({ burst: 0, rate: 60, loop: true, inheritVelocity });
		run(0.5, (time) => effect.place([4 * time, 0, 0]));
		effect.stop();
		const [from] = particle();
		run(1);
		expect(particle()[0] - from).toBeCloseTo(4 * inheritVelocity, 1);
	}
});

test("a turning emitter turns the direction of new particles", () => {
	const effect = play({ burst: 0, rate: 4, loop: true, lift: [1, 1] });
	for (const { rotation } of quarters) {
		effect.place([0, 0, 0], rotation);
		run(0.25);
	}
	effect.stop();
	run(1);
	const { particles } = stage.getStatistics();
	expect(particles).toBe(4);
	for (let i = 0; i < particles; i++) {
		const [x, y, z] = particle(i);
		const away = new Vector3(x, y, z).normalize();
		near(away.toArray(), quarters[i].normal);
	}
});

test("a trail keeps the path it was given and forgets old points", () => {
	const trail = stage.trail({ lifetime: 0.5, spacing: 0.01, points: 256 });
	// Around a corner: right, then up.
	run(0.2, (time) => trail.extend([time * 10, 0, 0]));
	run(0.2, (time) => trail.extend([2, time * 10, 0]));
	const vertices = stage.ribbons();
	const path: number[][] = [];
	for (let i = 0; i < vertices.length; i += 26)
		path.push([vertices[i], vertices[i + 1]]);
	expect(path.length).toBeGreaterThan(20);
	for (const [x, y] of path) expect(Math.min(2 - x, y)).toBeCloseTo(0, 4);
	near([...(path.at(-1) as number[]), 0], [2, 2, 0]);
	// Without new points the history expires while the trail stays usable.
	run(0.6);
	expect(stage.ribbons().length).toBe(0);
	expect(stage.getStatistics().trails).toBe(1);
	run(0.1, (time) => trail.extend([time, 5, 0]));
	expect(stage.ribbons().length).toBeGreaterThan(0);
	trail.release();
	run(0.6);
	expect(stage.getStatistics().trails).toBe(0);
	// A released trail ignores further calls.
	trail.extend([0, 0, 0]);
	trail.cut();
	trail.release();
	stage.update(frame);
	expect(stage.ribbons().length).toBe(0);
	// The point limit drops the oldest first.
	const short = stage.trail({ lifetime: 5, spacing: 0, points: 8 });
	run(1, (time) => short.extend([time, 0, 0]));
	expect([...stage.strips()]).toEqual([16]);
});

test("stop lets particles finish, kill and clear remove them", () => {
	const change = { lifetime: [0.5, 0.5] as [number, number], burst: 5 };
	const stopped = play({ ...change, loop: true, rate: 60 });
	run(0.2);
	stopped.stop();
	const { particles } = stage.getStatistics();
	expect(particles).toBeGreaterThan(5);
	stage.update(frame);
	expect(stage.getStatistics().particles).toBe(particles);
	expect(run(1)).toEqual([stopped.id]);
	expect(stage.getStatistics()).toMatchObject({ effects: 0, particles: 0 });

	const killed = play(change);
	const other = play(change);
	killed.kill();
	expect(stage.getStatistics()).toMatchObject({ effects: 1, particles: 5 });
	expect([...stage.update(frame)]).toEqual([killed.id]);
	expect(stage.packets().length).toBe(5 * 16);

	const trail = stage.trail();
	stage.clear();
	expect(stage.packets().length).toBe(0);
	expect(stage.getStatistics()).toMatchObject({
		effects: 0,
		particles: 0,
		trails: 0,
	});
	expect([...stage.update(frame)]).toEqual([other.id]);
	trail.extend([1, 1, 1]);
	expect(stage.getStatistics().trails).toBe(0);
	// Definitions survive, so the next level can play at once.
	expect(stage.play("probe").playing).toBe(true);
});

test("the handle of a finished effect never touches a later one", () => {
	const first = play({ lifetime: [0.1, 0.1] });
	run(0.3);
	expect(first.playing).toBe(false);
	// The next effect takes over the freed slot.
	const second = play({});
	expect(second.id).not.toBe(first.id);
	first.place([9, 9, 9]);
	first.stop();
	first.kill();
	stage.update(frame);
	expect(second.playing).toBe(true);
	near(particle(), [0, 0, 0]);
	expect(first.playing).toBe(false);
});

test("omitted options and fields equal their documented defaults", () => {
	const packets = (options: object) => {
		stage.clear();
		stage.play("debris-burst", { seed: 3, ...options });
		run(0.2);
		return particle(5);
	};
	const plain = packets({});
	for (const options of [
		{ position: [0, 0, 0] },
		{ normal: [0, 1, 0] },
		{ normal: [0, 7, 0] },
		{ rotation: [0, 0, 0, 1] },
		{ scale: 1 },
		{ strength: 1 },
	])
		expect(packets(options)).toEqual(plain);

	const fields = (change: Partial<ParticleEmitter>) => {
		stage.clear();
		play({ lift: [1, 1], ...change });
		run(0.2);
		return particle();
	};
	expect(
		fields({
			rate: 0,
			perMeter: 0,
			delay: 0,
			duration: 0,
			loop: false,
			offset: [0, 0, 0],
			speed: [0, 0],
			swirl: [0, 0],
			inheritVelocity: 0,
			aspect: 1,
			angle: [0, 0],
			spin: [0, 0],
			gravity: 0,
			drag: 0,
			orbit: 0,
			attract: 0,
			wind: 0,
			intensity: 1,
			additive: 0,
			sizeCurve: [[0, 1]],
			opacityCurve: [[0, 1]],
		}),
	).toEqual(fields({}));

	const ribbon = (options?: Parameters<typeof stage.trail>[0]) => {
		stage.clear();
		const trail = stage.trail(options);
		run(0.5, (time) => trail.extend([time * 3, 0, 0]));
		return [...stage.ribbons()];
	};
	expect(
		ribbon({
			width: 0.3,
			lifetime: 0.4,
			spacing: 0.08,
			points: 48,
			color: "#ffffff",
			endColor: "#ffffff",
			opacity: 0.8,
			additive: 0,
		}),
	).toEqual(ribbon());
	expect(stage.timeScale).toBe(1);
});

test("a new stage has earth gravity, no wind and the full budget", async () => {
	const fresh = await createParticleStage(wasm);
	fresh.play(probe({ gravity: 1, wind: 1, burst: 2000 }));
	for (let i = 0; i <= 60; i++) fresh.update(frame);
	near(
		[...fresh.packets().slice(0, 3)].map((v) => v / 4.905),
		[0, -1, 0],
	);
	expect(fresh.getStatistics()).toEqual({
		effects: 1,
		particles: 2000,
		trails: 0,
		dropped: 0,
	});
	fresh.dispose();
});

test("a disposed stage says so and leaves other stages alone", async () => {
	const other = await createParticleStage(wasm);
	const effect = other.play("sparkle");
	expect(effect).toBeInstanceOf(ParticleEffect);
	const trail = other.trail();
	const kept = play({});
	other.dispose();
	other.dispose();
	for (const use of [
		() => effect.playing,
		() => effect.stop(),
		() => trail.extend([0, 0, 0]),
		() => other.play("sparkle"),
		() => other.update(frame),
		() => other.packets(),
		() => other.clear(),
	])
		expect(use).toThrow("Particle stage disposed");
	stage.update(frame);
	expect(kept.playing).toBe(true);
});

test("a view frees every GPU resource it made and nothing of the host", () => {
	const chunkMaterial = new MeshStandardMaterial();
	for (const options of [{}, { chunkMaterial }]) {
		const view = new ParticleView(options);
		const parent = new Group().add(view.object);
		const made = new Set<object>();
		const freed = new Set<object>();
		// Watch everything that a renderer would upload, also what growth replaces.
		const watch = () => {
			for (const mesh of view.object.children as InstanceType<typeof Mesh>[])
				for (const resource of [mesh.geometry, mesh.material, mesh] as {
					addEventListener(type: "dispose", listener: () => void): void;
				}[]) {
					const instanced = resource !== mesh || "instanceMatrix" in mesh;
					if (!instanced || made.has(resource)) continue;
					made.add(resource);
					resource.addEventListener("dispose", () => freed.add(resource));
				}
		};
		watch();
		stage.clear();
		for (const burst of [100, 700, 1500]) {
			play({ burst });
			play({ burst, sprite: "chunk" });
			const trails = [0, 1, 2, 3].map((y) => {
				const trail = stage.trail({ points: 256, spacing: 0, lifetime: 9 });
				return { trail, y };
			});
			for (let i = 0; i < 100; i++) {
				for (const { trail, y } of trails) trail.extend([i, y, 0]);
				stage.update(0.001);
			}
			view.update(stage);
			watch();
		}
		// Seven at first. Sprites, trails and chunks each grew at least once.
		expect(made.size).toBeGreaterThan(9);
		view.dispose();
		view.dispose();
		expect(parent.children.length).toBe(0);
		const kept = [...made].filter((resource) => !freed.has(resource));
		expect(kept).toEqual("chunkMaterial" in options ? [chunkMaterial] : []);
	}
});

test("sprites and trails share the distances at which they fade in front of the camera", () => {
	const distances = (options?: { nearFade: [number, number] }) => {
		const view = new ParticleView(options);
		const found = view.object.children.flatMap((child) => {
			const { uniforms } = (child as Mesh).material as {
				uniforms?: { nearFade: { value: { x: number; y: number } } };
			};
			return uniforms
				? [[uniforms.nearFade.value.x, uniforms.nearFade.value.y]]
				: [];
		});
		view.dispose();
		return found;
	};
	// Without the option nothing fades, as before.
	expect(distances()).toEqual([
		[0, 0],
		[0, 0],
	]);
	expect(distances({ nearFade: [0.8, 2.5] })).toEqual([
		[0.8, 2.5],
		[0.8, 2.5],
	]);
});

test("a glow frees its material copies", () => {
	const mesh = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
	const original = mesh.material;
	const glow = new GlowPulse(mesh);
	let freed = 0;
	mesh.material.addEventListener("dispose", () => freed++);
	original.addEventListener("dispose", () => {
		throw Error("The host owns this material");
	});
	glow.dispose();
	expect(freed).toBe(1);
	expect(mesh.material).toBe(original);
});

test("every gameplay category has a preset", () => {
	const categories = new Set(
		Object.values(particlePresets).map((document) => document.category),
	);
	for (const category of [
		"impact",
		"movement",
		"collectible",
		"celebration",
		"magic",
		"environment",
		"energy",
		"transition",
	])
		expect(categories).toContain(category);
	expect(Object.keys(particlePresets).length).toBeGreaterThanOrEqual(21);
});
