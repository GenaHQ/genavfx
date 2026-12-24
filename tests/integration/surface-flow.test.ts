import { expect, test } from "bun:test";
import {
	type FlowPath,
	SurfaceFlow,
} from "../../packages/three/src/surface-flow";

// The workspace root has no Three.js of its own.
const { Vector3 } = (await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../packages/three/src`)
)) as typeof import("three");

const up = new Vector3(0, 1, 0);
const straight = (length: number, count = 5): FlowPath => ({
	width: 0.5,
	points: Array.from(
		{ length: count },
		(_, i) => new Vector3(0, 0, (i / (count - 1)) * length),
	),
	normals: Array.from({ length: count }, () => up),
});

test("strips lie across their normals with the asked width", () => {
	const flow = new SurfaceFlow([straight(4), straight(2)]);
	const position = flow.object.geometry.getAttribute("position");
	expect(position.count).toBe(20);
	const a = new Vector3().fromBufferAttribute(position, 0);
	const b = new Vector3().fromBufferAttribute(position, 1);
	expect(a.distanceTo(b)).toBeCloseTo(0.5, 6);
	expect(flow.length(0)).toBeCloseTo(4, 6);
	expect(flow.length(1)).toBeCloseTo(2, 6);
	// The front of every triangle looks along the normal.
	const index = flow.object.geometry.getIndex();
	if (!index) throw Error("no index");
	for (let i = 0; i < index.count; i += 3) {
		const [p, q, r] = [0, 1, 2].map((k) =>
			new Vector3().fromBufferAttribute(position, index.getX(i + k)),
		);
		expect(q.sub(p).cross(r.sub(p)).dot(up)).toBeGreaterThan(0);
	}
	flow.dispose();
});

test("each path fills on its own and an empty flow is not drawn", () => {
	const flow = new SurfaceFlow([straight(4), straight(2)]);
	expect(flow.object.visible).toBe(false);
	flow.set(1, { amount: 1.5, reverse: true, offset: 4 });
	const state = flow.object.geometry.getAttribute("flowState");
	expect([state.getX(0), state.getY(0), state.getZ(0)]).toEqual([0, 0, 0]);
	expect([state.getX(10), state.getY(10), state.getZ(10)]).toEqual([1, 1, 4]);
	expect(flow.object.visible).toBe(true);
	flow.set(1, { amount: 0 });
	expect(flow.object.visible).toBe(false);
	expect(() => flow.set(2, { amount: 1 })).toThrow(RangeError);
	flow.dispose();
});

test("incomplete paths are rejected", () => {
	expect(() => new SurfaceFlow([straight(1, 1)])).toThrow(RangeError);
	expect(() => new SurfaceFlow([{ ...straight(1), normals: [up] }])).toThrow(
		RangeError,
	);
});
