import * as T from "three";
import type { Motion } from "./knight-motion";
import { box, group, lit, mesh, ring, solid, tube } from "./stage";

const up = new T.Vector3(0, 1, 0);
function limb(
	root: T.Group,
	width: number,
	armor: T.Material,
	suit: T.Material,
) {
	const bone = group(root);
	tube(bone, suit, width * 0.77, width * 0.77, 1, 0.5);
	tube(bone, armor, width, width * 0.8, 0.68, 0.48, 8);
	mesh(bone, new T.IcosahedronGeometry(width * 0.86, 1), suit).scale.y = 2;
	const axis = new T.Vector3();
	return (a: T.Vector3, b: T.Vector3) => {
		bone.position.copy(a);
		axis.subVectors(b, a);
		bone.scale.y = axis.length();
		bone.quaternion.setFromUnitVectors(up, axis.normalize());
	};
}

export function knight(parent: T.Group, rival = false) {
	const root = group(parent);
	const ivory = solid(rival ? 0xb73b48 : 0xdbe8f8),
		suit = solid(0x19233a),
		gold = solid(0xffbc59),
		cyan = lit(rival ? 0xffb348 : 0x6dfaff),
		blue = solid(rival ? 0xfa3422 : 0x047798);
	const spine = group(root);
	tube(spine, suit, 0.224, 0.192, 0.68, 0.28).scale.z = 1.26;
	tube(spine, ivory, 0.29, 0.197, 0.35, 0.474, 8).scale.set(0.82, 1, 1.18);
	tube(spine, gold, 0.205, 0.216, 0.078, 0.065).scale.z = 1.3;
	tube(spine, blue, 0.204, 0.249, 0.16, 0.675);
	const scarf = group(spine, -0.19, 0.69);
	box(scarf, blue, 0.55, 0.136, 0.049, -0.245).rotation.z = 0.21;
	const tail = group(scarf, -0.49, -0.053);
	box(tail, blue, 0.47, 0.113, 0.043, -0.235);
	box(tail, gold, 0.044, 0.115, 0.047, -0.39);
	const helmet = group(spine, 0, 0.92);
	mesh(helmet, new T.IcosahedronGeometry(0.233, 1), ivory).scale.set(
		1,
		1.19,
		0.95,
	);
	box(helmet, suit, 0.16, 0.19, 0.327, 0.13, -0.029).rotation.z = -0.15;
	box(helmet, cyan, 0.06, 0.039, 0.334, 0.193, 0.005);
	box(helmet, gold, 0.27, 0.043, 0.046, -0.021, 0.245);
	const limbs = [-1, 1].map((side) => {
		const foot = group(root, 0, 0, side * 0.18);
		box(foot, suit, 0.35, 0.154, 0.2, 0.045, 0.086);
		box(foot, ivory, 0.165, 0.089, 0.202, 0.142, 0.126).rotation.z = -0.22;
		const shoulder = group(root);
		mesh(shoulder, new T.IcosahedronGeometry(0.178, 1), ivory);
		tube(shoulder, gold, 0.176, 0.155, 0.048, -0.053);
		const glove = mesh(root, new T.IcosahedronGeometry(0.104, 1), suit);
		const thigh = limb(root, 0.138, suit, suit),
			shin = limb(root, 0.127, ivory, suit);
		const arm = limb(root, 0.093, suit, suit),
			brace = limb(root, 0.107, ivory, suit);
		const hip = new T.Vector3(),
			knee = hip.clone(),
			ankle = hip.clone(),
			elbow = hip.clone();

		const axis = hip.clone(),
			bend = hip.clone();
		function joint(a: T.Vector3, b: T.Vector3, mid: T.Vector3, length: number) {
			axis.subVectors(b, a);
			const flex = Math.sqrt(
				Math.max(0.002, length * length - axis.lengthSq() * 0.25),
			);
			axis.normalize();
			bend.addScaledVector(axis, -bend.dot(axis)).normalize();
			mid.lerpVectors(a, b, 0.5).addScaledVector(bend, flex);
		}
		return (m: Motion) => {
			const lead = side === 1;
			const step = lead ? m.front : m.back;
			const lift = Math.sin(step * Math.PI);
			foot.position.x =
				T.MathUtils.lerp(m.start, m.goal, step) -
				m.x +
				side * (0.32 + 0.22 * step) -
				0.08 * step;
			foot.position.y = 0.21 * lift;
			foot.rotation.set(0, lead ? 0.07 : 0.55, -0.24 * lift);
			ankle.copy(foot.position).y += 0.116;
			hip.set(0, m.height, side * 0.127);
			bend.set(1, 0, side * 0.37);
			joint(hip, ankle, knee, 0.49);
			thigh(hip, knee);
			shin(ankle, knee);
			shoulder.position
				.set(0, 0.535, side * 0.31)
				.applyQuaternion(spine.quaternion)
				.add(spine.position);
			shoulder.quaternion.copy(spine.quaternion);
			glove.position.copy(lead ? m.wrist : m.support);
			bend.set(-0.53, -1, side * (0.46 + m.wind * 0.52));
			joint(shoulder.position, glove.position, elbow, 0.38);
			arm(shoulder.position, elbow);
			brace(elbow, glove.position);
		};
	});
	return (m: Motion, time: number) => {
		root.position.x = m.x;
		spine.position.y = m.height;
		spine.rotation.set(0, m.twist, -m.lean, "ZYX");
		helmet.quaternion.copy(spine.quaternion).invert();
		helmet.rotateY(0.24 * m.twist);
		helmet.rotateZ(-0.15 * m.lean);
		const phase = time * Math.PI * 4;
		scarf.rotation.set(
			0,
			-m.twist * 0.8,
			m.lean + 0.31 - 0.6 * m.rush + 0.09 * Math.sin(phase),
		);
		tail.rotation.set(
			0,
			0.28 * Math.sin(phase - 1.1),
			-0.27 + 0.27 * Math.sin(phase - 0.95) - 0.31 * m.rush,
		);
		for (const pose of limbs) pose(m);
	};
}

export function dummy(parent: T.Group, z: number) {
	const base = group(parent, 2.2, 0, z);
	const bark = solid(0xad6547),
		oak = solid(0xffbc76),
		band = solid(0x382d38),
		target = lit(0xff6942);
	ring(base, 0xa55543, 0.692, 0.013, 0.006);
	tube(base, band, 0.37, 0.45, 0.124, 0.062);
	tube(base, bark, 0.31, 0.366, 0.056, 0.143);
	const pivot = group(base, 0, 0.17);
	const body = group(pivot);
	tube(body, bark, 0.113, 0.113, 1, 0.5);
	tube(body, oak, 0.266, 0.222, 0.762, 1.086, 12);
	for (const y of [0.74, 1.39]) tube(body, band, 0.274, 0.274, 0.09, y, 12);
	tube(body, band, 0.117, 0.117, 0.238, 1.49);
	tube(body, oak, 0.209, 0.188, 0.395, 1.782);
	tube(body, band, 0.215, 0.214, 0.113, 1.81);
	box(body, target, 0.045, 0.036, 0.196, -0.194, 1.811);
	box(body, bark, 0.182, 0.184, 1.44, 0, 1.28);
	for (const s of [-1, 1]) {
		box(body, band, 0.2, 0.203, 0.092, 0, 1.28, 0.62 * s);
		box(body, oak, 0.16, 0.16, 0.044, 0, 1.28, 0.721 * s);
	}
	const bull = group(body, -0.161, 1.03, 0.159);
	bull.rotation.z = Math.PI / 2;
	for (const [r, y, material] of [
		[0.302, 0.021, band],
		[0.256, 0.061, target],
		[0.224, 0.068, band],
		[0.162, 0.077, oak],
		[0.125, 0.082, band],
		[0.078, 0.09, target],
	] as const) {
		tube(bull, material, r, r, 0.041, y, 32);
	}
	body.rotation.y = 0.46;
	bull.rotation.x = 0.37;
	return { base, pivot, body };
}
