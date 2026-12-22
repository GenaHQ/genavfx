import { expect, test } from "bun:test";
import {
	Attachments,
	attacks,
	Combat,
	type Point,
	phaseAt,
	trail,
} from "../../packages/combat/src";

const launch: Point = [-2.2, 1.2, 1];

test("clip boundaries and authored melee contact", () => {
	expect([0, 0.45, 1.05, 1.25, 2, 2.15, 3].map((t) => phaseAt(t))).toEqual([
		"anticipation",
		"charge",
		"release",
		"travel",
		"impact",
		"aftermath",
		"recovery",
	]);
	for (const attack of attacks.slice(0, 3)) {
		for (const shield of [true, false]) {
			const clip = new Combat(attack, launch, shield, 3);
			expect(clip.projectile(1.5)).toBeNull();
			expect(clip.events(0, 2)).toEqual([
				{
					time: 2,
					target: 0,
					point: [shield ? 1.32 : 1.9, 1.2, 0],
					blocked: shield,
				},
			]);
			expect(clip.events(2, 4)).toEqual([]);
		}
	}
});

test("straight shots arrive on the front face, including on a skipped frame", () => {
	for (const attack of ["Static Fang", "Frost Needle"] as const) {
		const clip = new Combat(attack, launch, false, 1);
		expect(clip.projectile(1)).toBeNull();
		expect(clip.projectile(1.25)).toEqual(launch);
		expect(clip.projectile(1.625)?.[2]).toBe(0.5);
		expect(clip.projectile(2)).toEqual([1.9, 1.2, 0]);
		expect(clip.projectile(2.01)).toBeNull();
		expect(clip.events(0, 4)).toEqual([
			{ time: 2, target: 0, point: [1.9, 1.2, 0], blocked: false },
		]);
	}
});

test("shield clips each path continuously before arrival, with no delayed splash", () => {
	for (const attack of attacks.slice(3)) {
		const clip = new Combat(attack, launch, true, 3);
		const clear = new Combat(attack, launch, false, 3);
		const [hit] = clip.events(0, 4);
		expect(hit.blocked).toBe(true);
		expect(phaseAt(hit.time, hit.time)).toBe("impact");
		expect(phaseAt(hit.time + 0.15, hit.time)).toBe("aftermath");
		expect(phaseAt(3, hit.time)).toBe("recovery");
		expect(hit.time).toBeLessThan(2);
		expect(hit.point[0]).toBe(1.32);
		const position = clear.projectile(hit.time);
		for (const [i, v] of hit.point.entries())
			expect(position?.[i]).toBeCloseTo(v, 10);
		expect(clip.projectile(hit.time)).toEqual(hit.point);
		expect(clip.projectile(hit.time + 0.001)).toBeNull();
		expect(clip.events(0, hit.time)).toEqual([hit]);
		expect(clip.events(hit.time, 4)).toEqual([]);
		expect(clip.events(4, 0)).toEqual([]);
		expect(clip.events(0, 4)).toEqual([hit]);
	}
	expect(
		new Combat("Static Fang", [1.4, 1, 0], true, 1).impacts[0].blocked,
	).toBe(false);
});

test("ground arc hits each active target once", () => {
	for (const count of [1, 2, 3]) {
		const clip = new Combat("Solar Furnace", launch, false, count);
		expect(clip.projectile(1.625)?.[1]).toBeGreaterThan(launch[1]);
		expect(clip.projectile(2)).toEqual([2.2, 0, 0]);
		expect(clip.events(1.99, 2)).toEqual(
			[0, 1.6, -1.6].slice(0, count).map((z, target) => ({
				time: 2,
				point: [2.2, 0, z],
				blocked: false,
				target,
			})),
		);
	}
	expect(() => new Combat("Solar Furnace", launch, false, 4)).toThrow();
	expect(() => new Combat("Solar Furnace", [NaN, 1, 2], false, 1)).toThrow();
});

test("attachment samples the current world transform and supports rebinding", () => {
	const sockets = new Attachments();
	const world = new Float32Array([
		0, 2, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 4, 5, 6, 1,
	]);
	sockets.bind("tip", () => world, [1, 2, 3]);
	expect(sockets.resolve("tip")).toEqual([2, 7, 9]);
	world[12] = 0;
	expect(sockets.resolve("tip")).toEqual([-2, 7, 9]);
	sockets.bind("tip", () => world);
	expect(sockets.resolve("tip")).toEqual([0, 5, 6]);
	expect(() => sockets.resolve("missing")).toThrow();
	sockets.bind("tip", () => []);
	expect(() => sockets.resolve("tip")).toThrow();
	world[12] = NaN;
	sockets.bind("tip", () => world);
	expect(() => sockets.resolve("tip")).toThrow();
});

test("ribbon packs pairs with matching coordinates and opacity", () => {
	const samples = [0, 1, 2].map((x) => ({
		base: [x, 0, 0] as Point,
		tip: [x, 1, 0] as Point,
	}));
	expect(trail(samples.slice(0, 1), [1, 1, 1], 1)).toHaveLength(0);
	const packets = trail(samples, [2, 1, 0], 0.5);
	expect(packets).toHaveLength(60);
	for (let i = 0; i < 6; i++) {
		const x = Math.floor(i / 2);
		expect([...packets.slice(i * 10, i * 10 + 10)]).toEqual([
			x,
			i % 2,
			0,
			0,
			2,
			1,
			0,
			x / 4,
			1,
			x / 2,
		]);
	}
});

test("training variants share their shield and impact times with the visible path", () => {
	for (const shield of [false, true]) {
		for (const move of ["Storm Lance", "Ember Volley"] as const) {
			const clip = new Combat(move, launch, shield, 1);
			const hit = clip.impacts[0];
			expect(clip.projectile(hit.time)).toEqual(hit.point);
			expect(hit.point[0]).toBe(shield ? 1.32 : 1.9);
			expect(hit.blocked).toBe(shield);
		}
		const sweep = new Combat("Low Sweep", launch, shield, 1);
		expect(sweep.impacts[0].point[1]).toBe(shield ? 1.2 : 0.54);
	}
});
