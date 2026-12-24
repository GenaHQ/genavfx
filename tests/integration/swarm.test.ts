import { expect, test } from "bun:test";
import { createSwarm, swarmStride, swarmStyles } from "../../packages/core/src";
import { SwarmView } from "../../packages/three/src/swarm";

const { BoxGeometry, MeshBasicMaterial, Matrix4, Vector3 } = (await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../packages/three/src`)
)) as typeof import("three");
const bytes = await Bun.file(
	"packages/core/src/generated/genavfx_wasm_bg.wasm",
).arrayBuffer();

test("every style flies, follows its goals and stays finite", async () => {
	for (const [name, style] of Object.entries(swarmStyles)) {
		const swarm = await createSwarm({ ...style, count: 24, seed: 3 }, bytes);
		swarm.setGoals([[6, 1, 0]]);
		for (let i = 0; i < 1800; i++) swarm.update(1 / 60);
		const data = swarm.stream();
		expect(data).toHaveLength(24 * swarmStride);
		expect(data.every(Number.isFinite)).toBe(true);
		let middle = 0;
		for (let i = 0; i < 24; i++) middle += data[i * swarmStride] / 24;
		expect(Math.abs(middle - 6), name).toBeLessThan(6);
		swarm.dispose();
		swarm.dispose();
	}
});

test("Rust refuses styles and counts outside their range", async () => {
	await expect(createSwarm({ count: 513 }, bytes)).rejects.toContain("512");
	await expect(createSwarm({ count: 4, speed: 0 }, bytes)).rejects.toContain(
		"style",
	);
});

test("the view places members, flaps wings and leaves host resources alone", async () => {
	const swarm = await createSwarm({ count: 5 }, bytes);
	const geometry = new BoxGeometry();
	const material = new MeshBasicMaterial();
	let freed = 0;
	geometry.addEventListener("dispose", () => freed++);
	material.addEventListener("dispose", () => freed++);
	const view = new SwarmView(
		[
			{ geometry, material },
			{ geometry, material, flap: { angle: 1, rate: 4 } },
		],
		{ count: 5 },
	);
	swarm.update(0.1);
	view.update(swarm, 0.1);
	const [body, wing] = view.object.children as import("three").InstancedMesh[];
	const matrix = new Matrix4();
	body.getMatrixAt(2, matrix);
	const place = new Vector3().setFromMatrixPosition(matrix);
	expect(place.x).toBeCloseTo(swarm.stream()[2 * swarmStride], 5);
	const before = wing.instanceMatrix.array.slice();
	view.update(swarm, 0.05);
	expect(wing.instanceMatrix.array).not.toEqual(before);
	view.dispose();
	expect(freed).toBe(0);
	swarm.dispose();
});
