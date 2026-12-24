import { expect, test } from "bun:test";
import { Path, PathEmitter } from "../../packages/core/src/path-emitter";
import { Stroke, StrokeGeometry } from "../../packages/three/src/stroke";

/** Drawn triangles with the offset applied at half width 1. */
function triangles(geometry: StrokeGeometry) {
	const position = geometry.getAttribute("position");
	const offset = geometry.getAttribute("strokeOffset");
	const index = geometry.index as NonNullable<typeof geometry.index>;
	const out: [number, number][][] = [];
	for (let i = 0; i < geometry.drawRange.count; i += 3)
		out.push(
			[0, 1, 2].map((k) => {
				const v = index.getX(i + k);
				return [
					position.getX(v) + offset.getX(v),
					position.getY(v) + offset.getY(v),
				] as [number, number];
			}),
		);
	return out;
}
const signed = ([a, b, c]: [number, number][]) =>
	((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
const area = (geometry: StrokeGeometry) =>
	triangles(geometry).reduce((sum, t) => sum + signed(t), 0);
const covers = (geometry: StrokeGeometry, x: number, y: number) =>
	triangles(geometry).some((t) => {
		const side = [0, 1, 2].map((i) => signed([t[i], t[(i + 1) % 3], [x, y]]));
		return side.every((s) => s >= -1e-9) || side.every((s) => s <= 1e-9);
	});

test("caps change the area of a straight stroke as expected", () => {
	const line = [
		{ x: 0, y: 0 },
		{ x: 10, y: 0 },
	];
	const make = (cap: "round" | "butt" | "square") => {
		const geometry = new StrokeGeometry({ cap, roundSegments: 64 });
		geometry.set(line);
		return geometry;
	};
	expect(area(make("butt"))).toBeCloseTo(20);
	expect(area(make("square"))).toBeCloseTo(24);
	expect(area(make("round"))).toBeCloseTo(20 + Math.PI, 2);
});

test("joins fill the outer side of both turning directions", () => {
	for (const sign of [1, -1]) {
		const corner = [
			{ x: 0, y: 0 },
			{ x: 5, y: 0 },
			{ x: 5, y: 5 * sign },
		];
		const make = (join: "round" | "bevel" | "miter", miterLimit?: number) => {
			const geometry = new StrokeGeometry({ join, miterLimit, cap: "butt" });
			geometry.set(corner);
			return geometry;
		};
		// The tip belongs to a miter only, the arc to round and miter, the middle to all.
		expect(covers(make("miter"), 5.95, -0.95 * sign)).toBe(true);
		expect(covers(make("round"), 5.95, -0.95 * sign)).toBe(false);
		expect(covers(make("round"), 5.65, -0.65 * sign)).toBe(true);
		expect(covers(make("bevel"), 5.65, -0.65 * sign)).toBe(false);
		expect(covers(make("bevel"), 5.4, -0.4 * sign)).toBe(true);
		// Beyond the limit a miter falls back to a bevel.
		expect(covers(make("miter", 1.2), 5.95, -0.95 * sign)).toBe(false);
	}
});

test("every triangle faces +Z, also after sharp turns, a full reversal and short steps", () => {
	const geometry = new StrokeGeometry();
	for (const [x, y] of [
		[0, 0],
		[4, 0],
		[0.5, 0.2],
		[0.5, 0.2],
		[6, 0.2],
		[2, 0.2],
		[2, 3],
		[2.0001, 3],
		[2, 3.0001],
		[-3, -3],
		[-6, -5],
	])
		geometry.push({ x, y });
	expect(geometry.points).toBe(10);
	for (const t of triangles(geometry)) {
		expect(t.flat().every(Number.isFinite)).toBe(true);
		expect(signed(t)).toBeGreaterThan(-1e-6);
	}
});

test("growing point by point gives the same strip as setting the path", () => {
	const path = Array.from({ length: 700 }, (_, i) => ({
		x: Math.cos(i * 0.13) * i * 0.02,
		y: Math.sin(i * 0.13) * i * 0.02,
	}));
	const grown = new StrokeGeometry();
	for (const point of path) {
		grown.push({ x: 50, y: 50 });
		grown.pop();
		grown.push(point);
	}
	const set = new StrokeGeometry();
	set.set(path);
	expect(grown.points).toBe(700);
	expect(grown.length).toBeCloseTo(set.length, 4);
	expect(grown.drawRange.count).toBe(set.drawRange.count);
	for (const name of ["position", "strokeOffset", "strokeTravel"]) {
		const a = grown.getAttribute(name);
		const b = set.getAttribute(name);
		for (let i = 0; i < a.count && i < 2000; i++)
			expect(a.getX(i)).toBeCloseTo(b.getX(i), 4);
	}
	expect(area(grown)).toBeCloseTo(area(set), 3);
});

test("a new point uploads the end only and reuses the buffers", () => {
	const stroke = new Stroke();
	for (let i = 0; i < 100; i++) stroke.push({ x: i, y: 0 });
	const buffer = stroke.object.geometry.getAttribute("position");
	const { data } = buffer as unknown as {
		data: {
			updateRanges: { start: number; count: number }[];
			clearUpdateRanges(): void;
		};
	};
	// The renderer clears the ranges when it has uploaded them.
	data.clearUpdateRanges();
	stroke.push({ x: 100, y: 1 });
	stroke.push({ x: 101, y: 1 });
	expect(stroke.object.geometry.getAttribute("position")).toBe(buffer);
	// Both points came before one frame. Nothing of the first may be lost.
	expect(data.updateRanges).toHaveLength(1);
	expect(data.updateRanges[0].start).toBeGreaterThan(90 * 4 * 7);
	expect(data.updateRanges[0].count).toBeLessThan(60 * 7);
	stroke.clear();
	expect(stroke.object.geometry.drawRange.count).toBe(0);
	stroke.push({ x: 0, y: 0 });
	expect(stroke.object.geometry.drawRange.count).toBeGreaterThan(0);
	stroke.dispose();
});

test("a closed path has no caps and measures its last side", () => {
	const square = [
		{ x: 0, y: 0 },
		{ x: 8, y: 0 },
		{ x: 8, y: 8 },
		{ x: 0, y: 8 },
	];
	const geometry = new StrokeGeometry({ join: "miter" });
	geometry.set(square, { closed: true });
	expect(geometry.length).toBeCloseTo(32);
	expect(covers(geometry, -0.95, -0.95)).toBe(true);
	expect(covers(geometry, -0.5, 4)).toBe(true);
	geometry.set([...square, { x: 0, y: 0 }], { closed: true });
	expect(geometry.points).toBe(4);
	expect(geometry.length).toBeCloseTo(32);
	expect(geometry.push({ x: 1, y: 1 })).toBe(false);
});

test("bad points are refused", () => {
	const geometry = new StrokeGeometry();
	expect(() => geometry.push({ x: Number.NaN, y: 0 })).toThrow(RangeError);
	expect(geometry.points).toBe(0);
});

test("effects run once and end in a stable state", () => {
	const stroke = new Stroke({ dash: { mark: 1, gap: 1 } });
	stroke.set([
		{ x: 0, y: 0 },
		{ x: 10, y: 0 },
	]);
	const u = stroke.object.material.stroke;
	stroke.reveal(1);
	expect(stroke.object.visible).toBe(false);
	expect(stroke.update(0.5)).toBe(true);
	expect(u.strokeTo.value).toBeCloseTo(5);
	expect(stroke.update(0.6)).toBe(false);
	expect(u.strokeTo.value).toBeGreaterThan(1000);
	stroke.hit(5);
	expect(stroke.update(0.1)).toBe(true);
	expect(stroke.update(1)).toBe(false);
	stroke.dissolve(0.5);
	stroke.update(1);
	expect(stroke.object.visible).toBe(false);
	stroke.reset();
	expect(stroke.object.visible).toBe(true);
	expect(u.strokeDissolve.value).toBe(0);
	stroke.dispose();
});

test("path emission depends on the distance and not on the frame rate", () => {
	const places = (steps: number) => {
		const out: number[] = [];
		const stage = {
			play: (_: unknown, options: { position: readonly number[] }) => {
				out.push(options.position[0]);
				return undefined as never;
			},
		};
		const emitter = new PathEmitter(stage as never, "ink-drop", {
			spacing: 0.3,
		});
		for (let i = 0; i <= steps; i++) emitter.moveTo([(i / steps) * 6, 0, 0]);
		return out;
	};
	const slow = places(4);
	const fast = places(333);
	expect(slow).toHaveLength(20);
	expect(fast).toHaveLength(20);
	for (const [i, x] of slow.entries()) expect(fast[i]).toBeCloseTo(x, 5);
});

test("a path answers by distance and can be swept backwards", () => {
	const path = new Path([
		[0, 0, 0],
		[4, 0, 0],
		[4, 0, 0],
		[4, 3, 0],
	]);
	expect(path.length).toBe(7);
	expect(path.at(5.5).position).toEqual([4, 1.5, 0]);
	expect(path.at(5.5).tangent).toEqual([0, 1, 0]);
	expect(path.at(99).position).toEqual([4, 3, 0]);
	const seen: { position: readonly number[]; normal?: readonly number[] }[] =
		[];
	const emitter = new PathEmitter(
		{
			play: (_: unknown, options: never) => {
				seen.push(options);
				return undefined as never;
			},
		} as never,
		"ink-dust",
		{ spacing: 1, along: "tangent" },
	);
	expect(emitter.sweep(path, 1, 0)).toBe(7);
	expect(seen[0].position).toEqual([4, 2, 0]);
	expect(seen[0].normal?.[1]).toBe(-1);
	const curve = Path.curve([
		[0, 0, 0],
		[1, 1, 0],
		[2, 0, 0],
	]);
	expect(curve.at(curve.length / 2).position[0]).toBeCloseTo(1, 3);
	expect(() => new Path([[0, 0, 0]])).toThrow(RangeError);
});
