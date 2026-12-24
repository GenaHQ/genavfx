import { expect, test } from "bun:test";
import { ultimateSkills } from "../../packages/combat/src";
import {
	ultimateColors,
	ultimateEffects,
} from "../../packages/three/src/ultimate-effects";

// The workspace root has no Three.js of its own.
const T = (await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../packages/three/src`)
)) as typeof import("three");
type Mesh = import("three").Mesh;
type Scene = import("three").Scene;
type ShaderMaterial = import("three").ShaderMaterial;

const sculpted = ultimateSkills.map((_, id) => id).slice(14);
const shown = (root: Scene) => {
	const meshes: Mesh[] = [];
	root.traverseVisible((o) => {
		if (o instanceof T.Mesh) meshes.push(o);
	});
	return meshes;
};

/** Every number that decides the picture: places, instances and the uniforms of the shaders. */
function picture(scene: Scene) {
	scene.updateMatrixWorld(true);
	const numbers: number[] = [];
	for (const mesh of shown(scene)) {
		numbers.push(...mesh.matrixWorld.elements);
		const count = mesh instanceof T.InstancedMesh ? mesh.count : 0;
		if (mesh instanceof T.InstancedMesh)
			numbers.push(...mesh.instanceMatrix.array.subarray(0, 16 * count));
		const { uniforms = {} } = mesh.material as ShaderMaterial;
		for (const { value } of Object.values(uniforms)) {
			if (typeof value === "number") numbers.push(value);
			else if (value instanceof Float32Array) numbers.push(...value);
			else if (value instanceof T.Vector3) numbers.push(...value.toArray());
			else if (value instanceof T.Color) numbers.push(...value.toArray());
		}
	}
	return numbers;
}

function arena() {
	const scene = new T.Scene();
	const effects = ultimateEffects(scene);
	return {
		scene,
		effects,
		cast(id: number, t: number, dir = 1, options = {}) {
			effects(
				id,
				t,
				new T.Vector3(-2.6 * dir, 1.4, 0.2),
				new T.Vector3(2.4 * dir, 1.2, 0),
				new T.Vector3(-3 * dir, 0, 0),
				options,
			);
			return picture(scene);
		},
	};
}

test("The sculpted ultimates follow the fourteen earlier ones", () => {
	expect(ultimateSkills).toHaveLength(47);
	expect(ultimateColors).toHaveLength(ultimateSkills.length);
	expect(sculpted.map((id) => ultimateSkills[id])).toEqual([
		"Imperial Dragon",
		"Vermilion Phoenix",
		"White Tiger",
		"Black Tortoise",
		"Dharma Colossus",
		"Myriad Swords",
		"Buddha Palm",
		"Kun Peng",
		"Thunder Suanni",
		"Six Realms Wheel",
		"Bell of Ages",
		"Nine-Leaf Sword",
		"Mirrored Selves",
		"Divine Willow",
		"Heavenly Tribulation",
		"Repentant Dragon Palm",
		"Soaring Dragon Palm",
		"Field Dragon Palm",
		"Wild Goose Palm",
		"Hidden Dragon Palm",
		"River Dragon Palm",
		"Coiling Dragon Palm",
		"Abyss Dragon Palm",
		"Twin Dragon Palm",
		"Tail Sweep Palm",
		"Sudden Dragon Palm",
		"Six Dragon Palm",
		"Cloud Dragon Palm",
		"Waning Dragon Palm",
		"Warring Dragon Palm",
		"Frost Dragon Palm",
		"Ram Horn Palm",
		"Quaking Dragon Palm",
	]);
});

test.each(sculpted)(
	"Ultimate %i repeats every frame after a seek, from both sides and in a clash",
	(id) => {
		const { cast } = arena();
		for (const dir of [1, -1])
			for (const options of [
				{ miss: false },
				{ miss: true },
				{ miss: false, contested: true },
			]) {
				const first = [0.2, 0.45, 0.6, 0.7, 0.9].map((t) =>
					cast(id, t, dir, options),
				);
				for (const frame of first) {
					// Little is left at the end of a strike that met nothing.
					expect(frame.length).toBeGreaterThan(options.miss ? 60 : 100);
					expect(frame.every(Number.isFinite)).toBe(true);
				}
				expect(cast(id, 0.6, dir, options)).toEqual(first[2]);
				expect(cast(id, 0.2, dir, options)).toEqual(first[0]);
			}
	},
	20_000,
);

test("Sculptures have finite unit normals, valid triangles and a bounded size", () => {
	const { scene, cast } = arena();
	for (const id of sculpted) {
		cast(id, 0.6);
		const shapes = new Set(
			shown(scene)
				.map((mesh) => mesh.geometry)
				.filter((geometry) => geometry.hasAttribute("surface")),
		);
		expect(shapes.size).toBeGreaterThan(0);
		let vertices = 0;
		for (const { attributes, index } of shapes) {
			const { position, normal } = attributes;
			vertices += position.count;
			expect(position.array.every(Number.isFinite)).toBe(true);
			let worst = 0;
			for (let i = 0; i < normal.count; i++) {
				const length = Math.hypot(
					normal.getX(i),
					normal.getY(i),
					normal.getZ(i),
				);
				worst = Math.max(worst, Math.abs(length - 1));
			}
			expect(worst).toBeLessThan(0.01);
			expect(index?.array.every((i) => i < position.count)).toBe(true);
		}
		expect(vertices).toBeLessThan(150_000);
	}
});

test("A form is built in advance once, and only for an ultimate that has one", () => {
	const { effects, cast } = arena();
	expect([-1, 0, 13, 47].map((id) => effects.prepare(id))).toEqual([
		false,
		false,
		false,
		false,
	]);
	expect(effects.prepare(20)).toBe(true);
	expect(effects.prepare(20)).toBe(false);
	cast(14, 0.6);
	expect(effects.prepare(14)).toBe(false);
});

test("Casting another ultimate leaves nothing of a sculpture behind", () => {
	const { scene, cast } = arena();
	const alone = arena();
	cast(18, 0.6);
	expect(cast(8, 0.6)).toEqual(alone.cast(8, 0.6));
	cast(14, 0.6);
	cast(14, 1);
	expect(
		shown(scene).filter((mesh) => mesh.geometry.hasAttribute("surface")),
	).toHaveLength(0);
});
