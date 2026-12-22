// A rigged stand-in built from primitives, so the example needs no bundled asset.
// It has the same shape as a parsed glTF: a scene with a SkinnedMesh and clips.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type Joint = [name: string, parent: number, x: number, y: number, z: number];

// Bind pose: T-pose facing +Z, feet on the ground, 1.8 units tall, left arm on +X.
const joints: Joint[] = [
	["Hips", -1, 0, 0.96, 0],
	["Spine", 0, 0, 1.1, 0],
	["Chest", 1, 0, 1.26, 0],
	["Neck", 2, 0, 1.47, 0],
	["Head", 3, 0, 1.56, 0],
	["LeftUpperArm", 2, 0.2, 1.42, 0],
	["LeftLowerArm", 5, 0.47, 1.42, 0],
	["LeftHand", 6, 0.72, 1.42, 0],
	["RightUpperArm", 2, -0.2, 1.42, 0],
	["RightLowerArm", 8, -0.47, 1.42, 0],
	["RightHand", 9, -0.72, 1.42, 0],
	["LeftUpperLeg", 0, 0.1, 0.92, 0],
	["LeftLowerLeg", 11, 0.1, 0.5, 0],
	["LeftFoot", 12, 0.1, 0.09, 0],
	["RightUpperLeg", 0, -0.1, 0.92, 0],
	["RightLowerLeg", 14, -0.1, 0.5, 0],
	["RightFoot", 15, -0.1, 0.09, 0],
];
const index = (name: string) => joints.findIndex(([joint]) => joint === name);

const skin = 0xe7b48f,
	cloth = 0x2f5d8a,
	dark = 0x1c2a3f,
	trim = 0xf3cf8c;

/** Weight every vertex of a primitive to one bone and move it into the bind pose. */
function part(
	bone: string,
	color: number,
	geometry: T.BufferGeometry,
	x: number,
	y: number,
	z = 0,
	roll = 0,
) {
	geometry.rotateZ(roll).translate(x, y, z);
	const count = geometry.attributes.position.count;
	const indices = new Uint16Array(count * 4),
		weights = new Float32Array(count * 4),
		colors = new Float32Array(count * 3);
	const tint = new T.Color(color);
	for (let i = 0; i < count; i++) {
		indices[i * 4] = index(bone);
		weights[i * 4] = 1;
		tint.toArray(colors, i * 3);
	}
	geometry.setAttribute("skinIndex", new T.BufferAttribute(indices, 4));
	geometry.setAttribute("skinWeight", new T.BufferAttribute(weights, 4));
	geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
	return geometry;
}

const capsule = (radius: number, length: number) =>
	new T.CapsuleGeometry(radius, length, 3, 10);
const box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d);

function body() {
	const side = Math.PI / 2;
	const parts = [
		part("Hips", dark, box(0.34, 0.2, 0.2), 0, 0.98),
		part("Spine", cloth, box(0.3, 0.18, 0.18), 0, 1.16),
		part("Chest", cloth, box(0.4, 0.26, 0.22), 0, 1.36),
		part("Chest", trim, box(0.42, 0.04, 0.24), 0, 1.25),
		part("Neck", skin, new T.CylinderGeometry(0.05, 0.055, 0.1, 10), 0, 1.52),
		part("Head", skin, new T.SphereGeometry(0.125, 14, 10), 0, 1.675),
		part("Head", dark, box(0.2, 0.05, 0.03), 0, 1.69, 0.115),
	];
	for (const [name, sign] of [
		["Left", 1],
		["Right", -1],
	] as const) {
		parts.push(
			part(
				`${name}UpperArm`,
				cloth,
				capsule(0.052, 0.27),
				sign * 0.335,
				1.42,
				0,
				side,
			),
			part(
				`${name}LowerArm`,
				skin,
				capsule(0.043, 0.25),
				sign * 0.595,
				1.42,
				0,
				side,
			),
			part(`${name}Hand`, skin, box(0.12, 0.035, 0.085), sign * 0.78, 1.42),
			part(`${name}UpperLeg`, dark, capsule(0.075, 0.42), sign * 0.1, 0.71),
			part(`${name}LowerLeg`, dark, capsule(0.058, 0.41), sign * 0.1, 0.295),
			part(`${name}Foot`, trim, box(0.11, 0.08, 0.25), sign * 0.1, 0.04, 0.06),
		);
	}
	const merged = mergeGeometries(parts);
	for (const geometry of parts) geometry.dispose();
	if (!merged) throw Error("Sample character geometry is inconsistent");
	return merged;
}

const radians = Math.PI / 180;
type Degrees = [x: number, y: number, z: number];
/** Local rotation keys in degrees. Loop by repeating the first key at the end. */
function turn(bone: string, times: number[], keys: Degrees[]) {
	const q = new T.Quaternion(),
		euler = new T.Euler();
	return new T.QuaternionKeyframeTrack(
		`${bone}.quaternion`,
		times,
		keys.flatMap(([x, y, z]) =>
			q
				.setFromEuler(euler.set(x * radians, y * radians, z * radians))
				.toArray(),
		),
	);
}

function clips() {
	const breath = [0, 1.5, 3],
		cast = [0, 0.5, 0.9, 1.5, 2.4];
	return [
		new T.AnimationClip("Idle", 3, [
			turn("LeftUpperArm", breath, [
				[0, 0, -74],
				[0, 0, -70],
				[0, 0, -74],
			]),
			turn("RightUpperArm", breath, [
				[0, 0, 74],
				[0, 0, 70],
				[0, 0, 74],
			]),
			turn("LeftLowerArm", [0], [[0, -12, 0]]),
			turn("RightLowerArm", [0], [[0, 12, 0]]),
			turn("Chest", breath, [
				[0, 0, 0],
				[2, 0, 0],
				[0, 0, 0],
			]),
			turn("Head", breath, [
				[0, -5, 0],
				[0, 5, 0],
				[0, -5, 0],
			]),
		]),
		// Wind the right arm back, thrust it forward at shoulder height, then recover.
		new T.AnimationClip("Cast", 2.4, [
			turn("LeftUpperArm", [0], [[0, 0, -74]]),
			turn("LeftLowerArm", [0], [[0, -12, 0]]),
			turn("RightUpperArm", cast, [
				[0, 0, 74],
				[0, -35, 40],
				[0, 90, 0],
				[0, 90, 0],
				[0, 0, 74],
			]),
			turn("RightLowerArm", cast, [
				[0, 12, 0],
				[0, 70, 0],
				[0, 0, 0],
				[0, 0, 0],
				[0, 12, 0],
			]),
			turn("Chest", cast, [
				[0, 0, 0],
				[0, -18, 0],
				[0, 14, 0],
				[0, 14, 0],
				[0, 0, 0],
			]),
		]),
	];
}

/** A skinned humanoid with Idle and Cast clips, shaped like a GLTFLoader result. */
export function sampleHuman() {
	const bones = joints.map(([name]) => Object.assign(new T.Bone(), { name }));
	joints.forEach(([, parent, x, y, z], i) => {
		const [, , px, py, pz] = parent < 0 ? ["", 0, 0, 0, 0] : joints[parent];
		bones[i].position.set(x - px, y - py, z - pz);
		if (parent >= 0) bones[parent].add(bones[i]);
	});
	const mesh = new T.SkinnedMesh(
		body(),
		new T.MeshStandardMaterial({
			vertexColors: true,
			roughness: 0.62,
			metalness: 0.08,
			flatShading: true,
		}),
	);
	mesh.name = "SampleHuman";
	mesh.add(bones[0]);
	mesh.bind(new T.Skeleton(bones));
	const scene = new T.Group();
	scene.add(mesh);
	return { scene, animations: clips() };
}
