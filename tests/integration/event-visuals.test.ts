import { expect, test } from "bun:test";
import { AtlasSprites } from "../../packages/three/src/atlas-sprites";
import { matrixMount, objectMount } from "../../packages/three/src/mount";
import { Shockwaves } from "../../packages/three/src/shockwave";
import { SkinnedEcho } from "../../packages/three/src/temporal";

// The workspace root has no Three.js of its own.
const three = (await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../packages/three/src`)
)) as typeof import("three");
const {
	Bone,
	BoxGeometry,
	Float32BufferAttribute,
	Group,
	Matrix4,
	Mesh,
	Quaternion,
	Skeleton,
	SkinnedMesh,
	Texture,
	Uint16BufferAttribute,
	Vector3,
} = three;
type Pooled = import("three").Mesh<
	import("three").InstancedBufferGeometry,
	import("three").ShaderMaterial
>;

/** Four floats of an instance attribute. */
const values = (mesh: Pooled, name: string, index = 0) => {
	const attribute = mesh.geometry.getAttribute(name);
	return [
		attribute.getX(index),
		attribute.getY(index),
		attribute.getZ(index),
		attribute.getW(index),
	].map((value) => +value.toFixed(4));
};
const meshOf = (effects: { object: import("three").Object3D }) =>
	effects.object.children[0] as Pooled;

test("shockwaves share one draw call and end by themselves", () => {
	const waves = new Shockwaves();
	const mesh = meshOf(waves);
	expect(waves.getStatistics()).toEqual({
		instances: 0,
		drawCalls: 0,
		triangles: 0,
	});
	waves.update(10);
	const crest = waves.play({
		at: [1, 0, 2],
		radius: 3,
		from: 1.5,
		color: "#f00",
	});
	waves.play({
		kind: "dome",
		at: [0, 1, 0],
		radius: 2,
		time: 1,
		color: "#0f0",
	});
	waves.play({
		kind: "pulse",
		at: [0, 0, 0],
		radius: 2,
		width: 0.3,
		color: "#00f",
		start: 9.9,
	});
	waves.update(10.2);
	expect(waves.getStatistics()).toMatchObject({ instances: 3, drawCalls: 1 });
	expect(values(mesh, "place")).toEqual([1, 0, 2, 0.5]);
	expect(values(mesh, "form")).toEqual([0, 3, 0.6, 0.5]);
	expect(values(mesh, "form", 1)[0]).toBe(1);
	expect(values(mesh, "form", 2)).toEqual([2, 2, 0.4, 0.3]);
	expect(values(mesh, "when").slice(0, 2)).toEqual([0.2, 0.5]);
	expect(values(mesh, "when", 2)[0]).toBeCloseTo(0.3);
	expect(crest.alive).toBe(true);
	waves.update(10.6);
	expect(crest.alive).toBe(false);
	expect(waves.getStatistics().instances).toBe(1);
	waves.clear();
	expect(mesh.visible).toBe(false);
	waves.dispose();
	waves.dispose();
});

test("shockwaves take a moving middle, a level and a full pool", () => {
	const waves = new Shockwaves({ capacity: 2, quality: "low" });
	const mesh = meshOf(waves);
	const first = waves.play({ at: [0, 0, 0], radius: 1, color: "#fff" });
	first.set([4, 0, 5]);
	waves.update(0.1);
	expect(values(mesh, "place")).toEqual([4, 0, 5, 0]);
	const few = waves.getStatistics().triangles;
	waves.setQuality("high");
	expect(waves.getStatistics().triangles).toBeGreaterThan(few * 2);
	waves.play({ at: [0, 0, 0], radius: 1, color: "#fff" });
	waves.play({ at: [0, 0, 0], radius: 1, color: "#fff" });
	expect(waves.getStatistics().instances).toBe(2);
	expect(first.alive).toBe(false);
	waves.setQuality("off");
	expect(waves.getStatistics().drawCalls).toBe(0);
	expect(waves.play({ at: [0, 0, 0], radius: 0, color: "#fff" }).alive).toBe(
		false,
	);
	expect(() => waves.setQuality("best" as never)).toThrow(RangeError);
	expect(() => new Shockwaves({ capacity: 0 })).toThrow(RangeError);
	waves.dispose();
});

test("atlas sprites play cells, follow a point and stay until they are ended", () => {
	const texture = new Texture();
	const sprites = new AtlasSprites({
		texture,
		columns: 4,
		rows: 2,
		capacity: 8,
	});
	expect(texture.premultiplyAlpha).toBe(true);
	const mesh = meshOf(sprites);
	sprites.play({
		at: [1, 2, 3],
		cell: { first: 2, count: 3, fps: 8, loop: true },
		size: 0.5,
		time: 1,
		velocity: [0, 2, 0],
		gravity: 3,
		drag: 1,
		lift: 0.4,
	});
	const lasting = sprites.play({ at: [0, 0, 0], cell: 7, size: 1 });
	sprites.update(0.5);
	expect(values(mesh, "clip")).toEqual([2, 3, 8, 1]);
	expect(values(mesh, "fly")).toEqual([0, 2, 0, 3]);
	expect(values(mesh, "place")).toEqual([1, 2, 3, 0.4]);
	expect(values(mesh, "clip", 1)).toEqual([7, 1, 12, 0]);
	expect(sprites.getStatistics()).toMatchObject({ instances: 2, drawCalls: 1 });
	lasting.set([5, 5, 5]);
	sprites.update(60);
	expect(sprites.getStatistics().instances).toBe(1);
	expect(values(mesh, "place")).toEqual([5, 5, 5, 0]);
	lasting.end();
	sprites.update(60.1);
	expect(lasting.alive).toBe(true);
	sprites.update(60.3);
	expect(lasting.alive).toBe(false);
	expect(() => sprites.play({ at: [0, 0, 0], cell: 8, size: 1 })).toThrow(
		RangeError,
	);
	expect(() => new AtlasSprites({ texture, columns: 0, rows: 1 })).toThrow(
		RangeError,
	);
	sprites.dispose();
});

/** Two boxes, one on each bone. */
function character() {
	const geometry = new BoxGeometry(1, 1, 1);
	const { count } = geometry.attributes.position;
	const upper = (i: number) => +(geometry.attributes.position.getY(i) > 0);
	const every = Array.from({ length: count }, (_, i) => i);
	geometry.setAttribute(
		"skinIndex",
		new Uint16BufferAttribute(
			every.flatMap((i) => [upper(i), 0, 0, 0]),
			4,
		),
	);
	geometry.setAttribute(
		"skinWeight",
		new Float32BufferAttribute(
			every.flatMap(() => [1, 0, 0, 0]),
			4,
		),
	);
	const hip = new Bone();
	const head = new Bone();
	head.position.y = 1;
	hip.add(head);
	const mesh = new SkinnedMesh(geometry);
	mesh.add(hip);
	mesh.bind(new Skeleton([hip, head]));
	const root = new Group().add(mesh);
	root.updateMatrixWorld(true);
	return { root, mesh, head };
}
/** Bone matrix that an echo keeps in a row. */
const kept = (layer: Pooled, row: number, bone: number) => {
	const { image } = layer.material.uniforms.uBones.value;
	const start = row * image.width * 4 + bone * 16;
	return new Matrix4().fromArray(image.data, start);
};

test("a skinned echo keeps poses that the model has left", () => {
	const { root, mesh, head } = character();
	const echo = new SkinnedEcho({ root, count: 3, lifetime: 0.3, opacity: 0.6 });
	const layer = meshOf(echo);
	const corner = new Vector3(0.5, 0.5, 0.5);
	const poses: InstanceType<typeof Vector3>[] = [];
	for (let i = 0; i < 3; i++) {
		root.position.x = i;
		head.rotation.y = i * 0.7;
		root.updateMatrixWorld(true);
		expect(echo.record(i * 0.1)).toBe(true);
		expect(echo.record(i * 0.1 + 0.05)).toBe(false);
		// Where the renderer of the model puts the vertex.
		mesh.skeleton.update();
		const index = 0;
		const local = corner
			.clone()
			.fromBufferAttribute(mesh.geometry.attributes.position, index);
		poses.push(
			mesh.applyBoneTransform(index, local).applyMatrix4(mesh.matrixWorld),
		);
	}
	const upper = mesh.geometry.attributes.skinIndex.getX(0);
	for (let row = 0; row < 3; row++) {
		const seen = new Vector3()
			.fromBufferAttribute(mesh.geometry.attributes.position, 0)
			.applyMatrix4(mesh.bindMatrix)
			.applyMatrix4(kept(layer, row, upper));
		expect(seen.distanceTo(poses[row])).toBeLessThan(1e-5);
	}
	echo.update(0.25);
	expect(echo.getStatistics()).toEqual({
		instances: 3,
		drawCalls: 1,
		triangles: 36,
	});
	expect(layer.geometry.getAttribute("pose").getY(2)).toBeCloseTo(0.5, 5);
	echo.setQuality("low");
	echo.update(0.25);
	expect(echo.getStatistics().instances).toBe(2);
	echo.rebase([10, 0, 0]);
	expect(kept(layer, 0, 0).elements[12]).toBeCloseTo(10);
	echo.update(2);
	expect(echo.getStatistics().drawCalls).toBe(0);
	echo.reset();
	expect(echo.record(0)).toBe(true);
});

test("a skinned echo shares the geometry and leaves it to the model", () => {
	const { root, mesh } = character();
	const hat = new Mesh(new BoxGeometry(1, 1, 1));
	hat.position.y = 2;
	const hidden = new Mesh(new BoxGeometry(1, 1, 1));
	hidden.visible = false;
	root.add(hat, hidden);
	root.updateMatrixWorld(true);
	const echo = new SkinnedEcho({ root });
	const layers = echo.object.children as unknown as Pooled[];
	expect(layers).toHaveLength(2);
	expect(layers[0].geometry.attributes.position).toBe(
		mesh.geometry.attributes.position as never,
	);
	echo.capture(0);
	expect(kept(layers[1], 0, 0).elements[13]).toBe(2);
	let freed: string[] | undefined;
	layers[0].geometry.addEventListener("dispose", ({ target }) => {
		freed = [...Object.keys(target.attributes), `${target.index}`];
	});
	echo.dispose();
	echo.dispose();
	expect(freed).toEqual(["pose", "null"]);
	expect(Object.keys(mesh.geometry.attributes)).toContain("skinWeight");
	expect(mesh.geometry.index).not.toBeNull();
	expect(() => new SkinnedEcho({ root: new Group() })).toThrow(RangeError);
	expect(() => new SkinnedEcho({ root, count: 17 })).toThrow(RangeError);
});

test("a matrix gives the same mount as an object with that matrix", () => {
	const { root, head } = character();
	root.position.set(1, 2, 3);
	head.rotation.set(0.2, 0.4, 0.6);
	root.scale.setScalar(2);
	root.updateMatrixWorld(true);
	let source: InstanceType<typeof Matrix4> | null = head.matrixWorld;
	const mount = matrixMount(() => source);
	const pose = mount();
	expect(pose).toEqual(objectMount(head)() as never);
	expect(mount()).toBe(pose);
	const grip = matrixMount(() => source, {
		offset: new Matrix4().compose(
			new Vector3(0, 0, 1),
			new Quaternion(),
			new Vector3(1, 1, 1),
		),
	});
	const at = new Vector3(0, 0, 1).applyMatrix4(head.matrixWorld);
	expect(
		at.distanceTo(new Vector3(...(grip()?.position ?? [0, 0, 0]))),
	).toBeLessThan(1e-6);
	source = null;
	expect(mount()).toBeNull();
});
