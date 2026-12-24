import { expect, test } from "bun:test";
import {
	type FieldKind,
	SkillEffects,
	type SkillHandle,
	type SkillPoint,
} from "../../packages/three/src/skills";

// The workspace root has no Three.js of its own.
const { Mesh } = (await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../packages/three/src`)
)) as typeof import("three");
type ThreeMesh = import("three").Mesh<
	import("three").InstancedBufferGeometry,
	import("three").ShaderMaterial
>;

const point: SkillPoint = [1, 0.5, 2];
const color = "#ff8a3d";
const meshesOf = (effects: SkillEffects) =>
	effects.object.children.filter(
		(child): child is ThreeMesh => child instanceof Mesh,
	);
const bufferOf = ({ geometry }: ThreeMesh) =>
	(
		geometry.getAttribute("when") as unknown as {
			data: { array: Float32Array };
		}
	).data.array;
/** Everything that decides the picture: what is visible and the values of its instances. */
const picture = (effects: SkillEffects) =>
	JSON.stringify(
		meshesOf(effects).map((mesh) => {
			if (!mesh.visible) return null;
			const { instanceCount, drawRange } = mesh.geometry;
			const data = bufferOf(mesh);
			const count =
				(data.length / mesh.geometry.getAttribute("when").count) *
				instanceCount;
			return [instanceCount, drawRange, Array.from(data.subarray(0, count))];
		}),
	);
/** One of everything. */
function castAll(effects: SkillEffects, strength = 1) {
	effects.slash({ at: point, dir: 0, radius: 1, arc: 2, color, strength });
	effects.ring({ kind: "dust", at: point, radius: 2, color, strength });
	effects.chain({ points: [point, [3, 1, 2]], color, strength });
	effects.burst({ kind: "ice", at: point, size: 1, color, strength });
	effects.gust({ at: point, dir: 0, length: 2, arc: 1, color, strength });
	const pose = {
		at: point,
		dir: 1,
		from: point,
		to: [3, 1, 2] as SkillPoint,
		left: 3,
		whole: 1,
		hit: 0,
		progress: 0.5,
		fixed: false,
	};
	const handles: SkillHandle<typeof pose>[] = [
		effects.cone({ kind: "fire", length: 2, arc: 1, strength }),
		effects.beam({ kind: "leech", color, strength }),
		effects.bolt({ kind: "saw", size: 0.5, color, strength }),
		effects.field({ kind: "web", radius: 1, life: 3, strength }),
		effects.guard({ color, radius: 1, arc: 2 }),
		effects.telegraph({ shape: "cone", radius: 2, arc: 1 }),
		effects.aura({ kind: "stun", radius: 1, color }),
	];
	for (const handle of handles) handle.set(pose);
	return { handles, pose };
}

test("every class is one draw call, and an empty one costs none", () => {
	const effects = new SkillEffects();
	expect(effects.getStatistics()).toEqual({
		instances: 0,
		drawCalls: 0,
		triangles: 0,
	});
	for (let round = 1; round <= 5; round++) {
		castAll(effects);
		effects.update(0.05);
		const { instances, drawCalls } = effects.getStatistics();
		expect(instances).toBe(12 * round);
		expect(drawCalls).toBe(12);
	}
	expect(meshesOf(effects).length).toBeLessThanOrEqual(14);
	const high = effects.getStatistics().triangles;
	effects.setQuality("medium");
	const medium = effects.getStatistics().triangles;
	effects.setQuality("low");
	const low = effects.getStatistics().triangles;
	expect(low).toBeLessThan(medium);
	expect(medium).toBeLessThan(high);
	effects.setQuality("off");
	expect(effects.getStatistics().drawCalls).toBe(0);
	expect(() => effects.setQuality("best" as never)).toThrow(RangeError);
	effects.dispose();
});

test("effects end by themselves, handles after their end", () => {
	const effects = new SkillEffects();
	const { handles, pose } = castAll(effects);
	effects.update(0.1);
	expect(effects.getStatistics().instances).toBe(12);
	effects.update(2);
	expect(effects.getStatistics().instances).toBe(7);
	expect(handles.every(({ alive }) => alive)).toBe(true);
	for (const handle of handles) handle.end();
	effects.update(2.1);
	// They fade before they go, and calls after that do nothing.
	expect(handles.some(({ alive }) => alive)).toBe(true);
	effects.update(6);
	expect(handles.some(({ alive }) => alive)).toBe(false);
	for (const handle of handles) {
		handle.set(pose);
		handle.end();
	}
	expect(effects.getStatistics().instances).toBe(0);
	// A field knows when its time is over.
	const field = effects.field({ kind: "goo", radius: 1, life: 2 });
	field.set({ at: point, left: 1 });
	effects.update(6.1);
	expect(field.alive).toBe(true);
	field.set({ at: point, left: 0 });
	effects.update(9);
	expect(field.alive).toBe(false);
	effects.dispose();
});

test("full pools keep warnings and give up the oldest and faintest", () => {
	const effects = new SkillEffects();
	effects.update(0);
	const buffers = meshesOf(effects).map(bufferOf);
	const faint = effects.bolt({ kind: "saw", size: 1, color, strength: 0.2 });
	faint.set({ at: point, dir: 0 });
	const bolts = Array.from({ length: 59 }, () =>
		effects.bolt({ kind: "saw", size: 1, color }),
	);
	const warnings = Array.from({ length: 40 }, () =>
		effects.telegraph({ shape: "circle", radius: 1 }),
	);
	for (const bolt of bolts) bolt.set({ at: point, dir: 0 });
	effects.update(1);
	expect(faint.alive).toBe(true);
	const late = effects.bolt({ kind: "spit", size: 1, color });
	expect(faint.alive).toBe(false);
	expect(late.alive).toBe(true);
	expect(bolts.every(({ alive }) => alive)).toBe(true);
	effects.bolt({ kind: "spit", size: 1, color });
	expect(bolts.filter(({ alive }) => !alive)).toEqual([bolts[0]]);
	for (let i = 0; i < 100; i++)
		effects.telegraph({ shape: "circle", radius: 1 });
	expect(warnings.every(({ alive }) => alive)).toBe(true);
	for (let i = 0; i < 300; i++) castAll(effects, (i % 10) / 10);
	effects.update(1.1);
	// The arrays are the ones of the beginning.
	for (const [i, mesh] of meshesOf(effects).entries())
		expect(bufferOf(mesh)).toBe(buffers[i]);
	effects.dispose();
});

test("the pools have room for a crowded fight", () => {
	const effects = new SkillEffects();
	const alive = <P>(count: number, make: () => SkillHandle<P>) => {
		const all = Array.from({ length: count }, make);
		return all.filter((handle) => handle.alive).length;
	};
	const kinds: FieldKind[] = ["fire", "stink", "web", "dust", "goo"];
	expect(alive(60, () => effects.bolt({ kind: "blade", size: 1, color }))).toBe(
		60,
	);
	expect(
		alive(40, () => effects.field({ kind: kinds[0], radius: 1, life: 1 })),
	).toBe(40);
	expect(
		alive(24, () => effects.cone({ kind: "fire", length: 1, arc: 1 })),
	).toBe(24);
	expect(alive(24, () => effects.beam({ kind: "frost", color }))).toBe(24);
	expect(alive(40, () => effects.telegraph({ shape: "lane", radius: 1 }))).toBe(
		40,
	);
	expect(alive(40, () => effects.guard({ color, radius: 1, arc: 1 }))).toBe(40);
	const before = effects.getStatistics().instances;
	for (let i = 0; i < 40; i++) {
		effects.slash({ at: point, dir: 0, radius: 1, arc: 1, color });
		effects.burst({ kind: "goo", at: point, size: 1, color });
	}
	for (let i = 0; i < 24; i++) {
		effects.ring({ kind: "shock", at: point, radius: 1, color });
		effects.chain({ points: [point, [0, 0, 0]], color });
	}
	expect(effects.getStatistics().instances - before).toBe(128);
	effects.dispose();
});

test("the same calls give the same picture, also after clear", () => {
	const play = (effects: SkillEffects) => {
		effects.update(0);
		const { handles, pose } = castAll(effects);
		effects.update(0.1);
		for (const handle of handles) handle.set({ ...pose, dir: 2 });
		effects.update(0.2);
		return picture(effects);
	};
	const effects = new SkillEffects({ seed: 5 });
	const first = play(effects);
	expect(play(new SkillEffects({ seed: 5 }))).toBe(first);
	expect(play(new SkillEffects({ seed: 6 }))).not.toBe(first);
	effects.clear();
	expect(play(effects)).toBe(first);
	// A seed of its own does not change what follows.
	const other = new SkillEffects({ seed: 5 });
	const plain = new SkillEffects({ seed: 5 });
	other.chain({ points: [point, [0, 0, 0]], color, seed: 9 });
	plain.chain({ points: [point, [0, 0, 0]], color });
	expect(picture(other)).not.toBe(picture(plain));
	for (const each of [other, plain]) {
		each.update(1);
		each.burst({ kind: "star", at: point, size: 1, color });
	}
	expect(picture(other)).toBe(picture(plain));
	effects.dispose();
});

test("an effect can start in the past or in the future", () => {
	const effects = new SkillEffects();
	effects.update(10);
	const slash = { at: point, dir: 0, radius: 1, arc: 1, color, time: 0.5 };
	effects.slash({ ...slash, start: 9.8 });
	effects.slash({ ...slash, start: 10.2 });
	effects.update(10.1);
	const mesh = meshesOf(effects).find(({ visible }) => visible) as ThreeMesh;
	const stride =
		bufferOf(mesh).length / mesh.geometry.getAttribute("when").count;
	expect(bufferOf(mesh)[0]).toBeCloseTo(0.3);
	expect(bufferOf(mesh)[stride]).toBeCloseTo(-0.1);
	effects.update(10.4);
	expect(effects.getStatistics().instances).toBe(1);
	effects.dispose();
});

test("values that cannot be drawn are left out", () => {
	const effects = new SkillEffects();
	const nowhere: SkillPoint = [Number.NaN, 0, 0];
	effects.slash({ at: nowhere, dir: 0, radius: 1, arc: 1, color });
	effects.slash({ at: point, dir: 0, radius: 0, arc: 1, color });
	effects.ring({ kind: "dust", at: point, radius: -1, color });
	effects.ring({ kind: "dust", at: point, radius: 1, color, strength: 0 });
	effects.chain({ points: [point], color });
	effects.chain({ points: [point, nowhere], color });
	effects.burst({ kind: "goo", at: point, size: Number.NaN, color });
	effects.gust({ at: point, dir: 0, length: 0, arc: 1, color });
	expect(effects.getStatistics().instances).toBe(0);
	// More points than a chain has are cut off.
	effects.chain({ points: Array.from({ length: 9 }, () => point), color });
	expect(effects.getStatistics().instances).toBe(1);
	effects.dispose();
});

test("disposal leaves the scene and frees every geometry and material", () => {
	const effects = new SkillEffects();
	const { handles } = castAll(effects);
	let freed = 0;
	for (const { geometry, material } of meshesOf(effects)) {
		geometry.addEventListener("dispose", () => freed++);
		material.addEventListener("dispose", () => freed++);
	}
	effects.dispose();
	expect(freed).toBe(24);
	expect(handles.some(({ alive }) => alive)).toBe(false);
	expect(meshesOf(effects).length).toBe(0);
	effects.dispose();
});
