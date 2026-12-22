import { expect, test } from "bun:test";
import {
	sinceSwing,
	swingStarts,
} from "../../examples/three-character/src/swing-detection";

type Point = [number, number, number];
const rate = 10;
/** A path along X that covers each interval at the given speed. */
function path(speeds: number[]): Point[] {
	const points: Point[] = [[0, 0, 0]];
	for (const speed of speeds)
		points.push([points[points.length - 1][0] + speed / rate, 0, 0]);
	return points;
}

test("a swing begins where the point first moves faster than the speed", () => {
	expect(swingStarts(path([0, 1, 4, 5, 1, 0]), rate, 3)).toEqual([0.2]);
	expect(swingStarts(path([5, 5, 0]), rate, 3)).toEqual([0]);
	// Speed is the length of the step, whatever its direction.
	const diagonal: Point[] = [
		[0, 0, 0],
		[0, 0, 0],
		[0.3, -0.4, 0],
	];
	expect(swingStarts(diagonal, rate, 4.9)).toEqual([0.1]);
	expect(swingStarts(diagonal, rate, 5.1)).toEqual([]);
});

test("a swing lasts until the point is slower than half the speed", () => {
	// 2 is slower than the speed but not below half of it: still the same swing.
	expect(swingStarts(path([4, 2, 4, 1, 4]), rate, 3)).toEqual([0, 0.4]);
	expect(swingStarts(path([4, 2, 4, 2, 4]), rate, 3)).toEqual([0]);
});

test("a slow or missing path has no swing", () => {
	expect(swingStarts(path([0, 1, 2, 2.9]), rate, 3)).toEqual([]);
	expect(swingStarts([], rate, 3)).toEqual([]);
	expect(swingStarts([[1, 2, 3]], rate, 3)).toEqual([]);
});

test("an effect runs for one pass after the latest swing", () => {
	const starts = [1, 4];
	const at = (time: number) => sinceSwing(starts, time, 6, 2);
	expect(at(1)).toBe(0);
	expect(at(2.5)).toBeCloseTo(1.5);
	expect(at(3.2)).toBeUndefined();
	// The second swing restarts the effect.
	expect(at(4.5)).toBeCloseTo(0.5);
	expect(at(5.9)).toBeCloseTo(1.9);
	expect(at(0.5)).toBeUndefined();
	expect(sinceSwing([], 1, 6, 2)).toBeUndefined();
});

test("a pass that outlasts the clip carries into the next loop", () => {
	const at = (time: number) => sinceSwing([5], time, 6, 2);
	expect(at(5.5)).toBeCloseTo(0.5);
	expect(at(0.5)).toBeCloseTo(1.5);
	expect(at(1.5)).toBeUndefined();
});
