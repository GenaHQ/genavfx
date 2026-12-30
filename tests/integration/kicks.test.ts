import { describe, expect, test } from "bun:test";
import {
	KickEffects,
	type KickMoment,
	kickNames,
} from "../../packages/three/src/kicks";
import type {
	InstancedBufferGeometry,
	Mesh,
	ShaderMaterial,
	Vector3 as Point,
} from "three";

// Only the packages depend on three, so its classes come from there.
const Vector3 = new KickEffects().object.position.constructor as new (
	x: number,
	y: number,
	z: number,
) => Point;
const at = new Vector3(3, 0, -2),
	way = new Vector3(1, 0, 0),
	path = (s: number) => new Vector3(3 + 17 * s, 0.4 + 2 * s * (1 - s), -2 + s);
const moment = (act: KickMoment["act"], t: number, clock = t): KickMoment => ({
	act,
	t,
	clock,
	at: act === "work" ? path(t) : at.clone(),
	way: way.clone(),
	path,
});
const drawn = (kicks: KickEffects) => {
	const meshes: Mesh[] = [];
	kicks.object.traverseVisible((child) => {
		if ((child as Mesh).isMesh) meshes.push(child as Mesh);
	});
	return meshes;
};
/** Every number that a mesh gives to its shader, except textures. */
function numbers(mesh: Mesh): number[] {
	const found: number[] = [];
	const add = (value: unknown): void => {
		if (typeof value === "number") found.push(value);
		else if (Array.isArray(value)) value.forEach(add);
		else if (ArrayBuffer.isView(value)) found.push(...(value as Float32Array));
		else if (value && typeof value === "object" && "toArray" in value)
			add((value as Point).toArray());
	};
	for (const { value } of Object.values(
		(mesh.material as ShaderMaterial).uniforms,
	))
		add(value);
	return found;
}

describe("kick effects", () => {
	test("has twenty-one forms with names of their own", () => {
		expect(new Set(kickNames).size).toBe(21);
	});

	test("draws a form at another size in the same place", () => {
		const full = new KickEffects(),
			half = new KickEffects({ size: 0.5 });
		// Where the wall of tiles stands on the pitch, and how wide it is.
		const reach = (kicks: KickEffects) => {
			kicks.begin(0.5);
			kicks.draw("tile-wall", moment("work", 0.5));
			const { bones } = (
				drawn(kicks).find(({ geometry }) => geometry.attributes.surface)
					?.material as ShaderMaterial
			).uniforms;
			const size = kicks.object.scale.x,
				rows = bones.value as Float32Array,
				middles = Array.from({ length: 9 }, (_, i) => rows[i * 12 + 11] * size);
			return {
				middle: middles.reduce((a, b) => a + b) / 9,
				wide: Math.max(...middles) - Math.min(...middles),
			};
		};
		const [a, b] = [reach(full), reach(half)];
		expect(b.middle).toBeCloseTo(a.middle, 4);
		expect(b.wide).toBeCloseTo(a.wide / 2, 4);
		full.dispose();
		half.dispose();
	});

	test("a narrow wall has fewer tiles and the same height", () => {
		const kicks = new KickEffects();
		const reach = (breadth?: number) => {
			kicks.begin(0.5);
			kicks.draw("tile-wall", { ...moment("work", 0.5), breadth });
			const { bones } = (
				drawn(kicks).find(({ geometry }) => geometry.attributes.surface)
					?.material as ShaderMaterial
			).uniforms;
			const rows = bones.value as Float32Array,
				seen = Array.from({ length: 18 }, (_, i) => [
					rows[i * 12 + 7],
					rows[i * 12 + 11],
				]).filter(([y]) => y > 0);
			return {
				count: seen.length,
				high: Math.max(...seen.map(([y]) => y)),
			};
		};
		const full = reach(),
			narrow = reach(5 / 9);
		expect(full.count).toBe(18);
		expect(narrow.count).toBe(10);
		expect(narrow.high).toBeCloseTo(full.high, 5);
		kicks.dispose();
	});

	test("a guard that takes blows loses plates", () => {
		const kicks = new KickEffects();
		const plates = (wear: number) => {
			kicks.begin(0.5);
			kicks.draw("turtle-dome", { ...moment("work", 0.5), wear });
			return Math.max(
				...drawn(kicks).map((mesh) => (mesh as { count?: number }).count ?? 0),
			);
		};
		const [whole, worn, broken] = [0, 0.5, 1].map(plates);
		expect(whole).toBeGreaterThan(worn);
		expect(worn).toBeGreaterThan(broken);
		kicks.dispose();
	});

	for (const name of kickNames)
		test(`${name} draws every act with finite numbers`, () => {
			const kicks = new KickEffects();
			kicks.prepare(name);
			for (const act of ["gather", "work", "burst"] as const) {
				let most = 0;
				for (const t of [0, 0.02, 0.2, 0.5, 0.8, 1]) {
					kicks.begin(t);
					kicks.draw(name, moment(act, t));
					const meshes = drawn(kicks);
					most = Math.max(most, meshes.length);
					for (const mesh of meshes)
						expect(numbers(mesh).every(Number.isFinite)).toBe(true);
				}
				expect(most).toBeGreaterThan(0);
			}
			kicks.dispose();
		});

	test("a form that is not drawn is not seen", () => {
		const kicks = new KickEffects();
		kicks.begin(0);
		// The pools of puffs and streaks stay, without anything in them.
		const pools = drawn(kicks).length;
		kicks.draw("blazing-ox", moment("work", 0.5));
		expect(drawn(kicks).length).toBeGreaterThan(pools);
		kicks.begin(0.1);
		expect(drawn(kicks).length).toBe(pools);
		kicks.dispose();
	});

	test("the same moment gives the same picture", () => {
		const kicks = new KickEffects();
		const picture = () => {
			kicks.begin(0.4);
			kicks.draw("dancing-lion", moment("work", 0.4));
			return drawn(kicks).map(numbers);
		};
		const first = picture();
		kicks.begin(0.9);
		kicks.draw("dancing-lion", moment("burst", 0.5));
		expect(picture()).toEqual(first);
		kicks.dispose();
	});

	test("two forms of one name need different keys", () => {
		const kicks = new KickEffects();
		expect(kicks.prepare("tile-wall", 0)).toBe(kicks.prepare("tile-wall", 0));
		expect(kicks.prepare("tile-wall", 1)).not.toBe(
			kicks.prepare("tile-wall", 0),
		);
		kicks.dispose();
	});

	test("less detail keeps the outline with fewer triangles", () => {
		// The shapes of one form: how many triangles they have, and how far they reach.
		const shapes = (name: (typeof kickNames)[number], detail: number) => {
			const kicks = new KickEffects({ detail });
			kicks.begin(0.5);
			kicks.draw(name, moment("work", 0.5));
			const found = drawn(kicks)
				.filter(
					({ geometry }) =>
						geometry.attributes.surface && geometry.index?.count,
				)
				.map(({ geometry }) => {
					const { position, normal, bone } = geometry.attributes;
					expect(normal.count).toBe(position.count);
					expect(bone.count).toBe(position.count);
					for (const i of geometry.index?.array ?? [])
						expect(i < position.count).toBe(true);
					const reach = [0, 1, 2].map((k) => {
						let low = Infinity,
							high = -Infinity;
						for (let i = 0; i < position.count; i++) {
							low = Math.min(low, position.getComponent(i, k));
							high = Math.max(high, position.getComponent(i, k));
						}
						return high - low;
					});
					return { triangles: (geometry.index?.count ?? 0) / 3, reach };
				});
			kicks.dispose();
			return found;
		};
		for (const name of ["blazing-ox", "dancing-lion", "tile-wall"] as const) {
			const full = shapes(name, 1),
				light = shapes(name, 0.3);
			expect(light.length).toBe(full.length);
			for (const [i, { triangles, reach }] of light.entries()) {
				expect(triangles).toBeGreaterThan(200);
				expect(triangles).toBeLessThan(Math.max(300, full[i].triangles * 0.4));
				const most = Math.max(...full[i].reach);
				for (const [k, length] of reach.entries())
					expect(Math.abs(length - full[i].reach[k])).toBeLessThan(most * 0.05);
			}
		}
	});

	test("stays small enough for a phone", () => {
		for (const name of kickNames) {
			const kicks = new KickEffects();
			let triangles = 0;
			kicks.begin(0.5);
			kicks.draw(name, moment("work", 0.5));
			for (const { geometry } of drawn(kicks)) {
				const copies = (geometry as InstancedBufferGeometry).instanceCount;
				triangles +=
					((geometry.index?.count ?? 0) / 3) *
					(Number.isFinite(copies) ? copies : 1);
			}
			expect({ name, small: triangles < 200_000 || triangles }).toEqual({
				name,
				small: true,
			});
			kicks.dispose();
		}
	});
});
