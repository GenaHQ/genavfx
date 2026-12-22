import { expect, test } from "bun:test";
import {
	farEnd,
	restGrip,
} from "../../examples/three-character/src/weapon-grip";

test("a weapon starts held near the low end of its longest side", () => {
	expect(restGrip([0.05, 0.5, 0.05])).toEqual([0, -0.8, 0]);
	expect(restGrip([0.5, 0.04, 0.27])).toEqual([-0.8, 0, 0]);
	expect(restGrip([0.1, 0.2, 0.5])).toEqual([0, 0, -0.8]);
	// Equal sides: the first axis wins.
	expect(restGrip([0.5, 0.5, 0.5])).toEqual([-0.8, 0, 0]);
});

test("the tip is opposite the held point on the axis it is farthest out on", () => {
	const sword = [0.05, 0.5, 0.05] as [number, number, number];
	expect(farEnd(sword, [0, -0.4, 0])).toEqual([0, 0.5, 0]);
	expect(farEnd(sword, [0, 0.4, 0])).toEqual([0, -0.5, 0]);
	expect(farEnd(sword, [0.05, -0.4, 0])).toEqual([0, 0.5, 0]);
	// A half-open fan held at the pivot, on one flat edge, ends at the middle of
	// its arc, although its other side is longer.
	const fan = [0.04, 0.5, 0.275] as [number, number, number];
	expect(farEnd(fan, [0, 0, -0.23])).toEqual([0, 0, 0.275]);
	expect(farEnd(fan, [0.04, 0.1, -0.23])).toEqual([0, 0, 0.275]);
});

test("a weapon held at its middle ends at the positive end of its longest side", () => {
	expect(farEnd([0.05, 0.5, 0.05], [0, 0, 0])).toEqual([0, 0.5, 0]);
	expect(farEnd([0.5, 0.5, 0.5], [0, 0, 0])).toEqual([0.5, 0, 0]);
});
