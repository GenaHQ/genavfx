import * as T from "three";
import type { Motion } from "../../../examples/three-combat/src/knight-motion";
import { group } from "../../../examples/three-combat/src/stage";
import type { armor } from "./survival-hero-armor";

const up = new T.Vector3(0, 1, 0);
export function limbs(
	root: T.Group,
	body: ReturnType<typeof armor>,
	planted = false,
) {
	const { width, part, spine } = body;
	const axis = new T.Vector3(),
		bend = axis.clone(),
		mid = axis.clone();
	function segment(size: number, name: string) {
		const node = group(root);
		part(node, name).scale.set(size, 1, size);
		return (a: T.Vector3, b: T.Vector3) => {
			node.position.copy(a);
			axis.subVectors(b, a);
			node.scale.y = axis.length();
			node.quaternion.setFromUnitVectors(up, axis.normalize());
		};
	}
	// Bend each two-link chain in a stable plane, including when fully extended.
	function limb(size: number, length: number, side: number, arm: boolean) {
		const upper = segment(size, "sleeve"),
			lower = segment(size * 1.1, "vambrace");
		const joint = part(root, "knee");
		joint.scale.setScalar(size);
		return (a: T.Vector3, b: T.Vector3) => {
			axis.subVectors(b, a);
			const height = Math.sqrt(
				Math.max(0.0001, length ** 2 - axis.lengthSq() * 0.25),
			);
			axis.normalize();
			bend.set(arm ? -0.49 : 1, arm ? -1 : 0, side * 0.37);
			bend.addScaledVector(axis, -axis.dot(bend)).normalize();
			mid.lerpVectors(a, b, 0.5).addScaledVector(bend, height);
			joint.position.copy(mid);
			upper(a, mid);
			lower(mid, b);
		};
	}
	const sides = [-1, 1].map((side) => {
		const shoulder = body.shoulder(side);
		const glove = part(root, "gauntlet");
		glove.scale.z = side;
		const foot = group(root, 0, 0, side * 0.179 * width);
		part(foot, "sabatons");
		const ankle = axis.clone(),
			hip = axis.clone();
		const arm = limb(0.094 * width, 0.397, side, true);
		const leg = limb(0.125 * width, 0.488, side, false);
		return (
			m: Motion,
			cycle: number,
			run: number,
			dash: number,
			hurt: number,
			forward: number,
			lateral: number,
		) => {
			const step = side > 0 ? m.front : m.back;
			// Combat supplies both planted foot positions relative to its moving pelvis.
			if (planted) {
				const lift = Math.sin(step * Math.PI);
				foot.position.x =
					T.MathUtils.lerp(m.start, m.goal, step) -
					m.x +
					side * (0.32 + 0.22 * step) -
					0.08 * step;
				foot.position.y = 0.21 * lift;
				foot.rotation.set(0, side > 0 ? 0.07 : 0.55, -0.24 * lift);
			} else {
				const stride = side * Math.sin(cycle);

				const reach = 0.295 + 0.119 * step + 0.103 * dash;
				const lift = run * Math.max(0, side * Math.cos(cycle));
				foot.position.x =
					T.MathUtils.lerp(side * reach, stride * 0.473 * forward, run) -
					0.144 * dash -
					0.124 * hurt;
				foot.position.z = side * 0.179 * width + stride * 0.27 * run * lateral;
				foot.position.y =
					0.275 * lift + 0.127 * (1 - run) * Math.sin(Math.PI * step);
				foot.rotation.set(0, side * 0.15, -0.54 * lift);
			}
			ankle.copy(foot.position).y += 0.117;
			hip.set(0, m.height, 0.133 * width * side);
			leg(hip, ankle);
			shoulder.position
				.set(0, 0.524, 0.304 * width * side)
				.applyQuaternion(spine.quaternion)
				.add(spine.position);
			shoulder.quaternion.copy(spine.quaternion);
			glove.position.copy(side > 0 ? m.wrist : m.support);
			arm(shoulder.position, glove.position);
		};
	});
	return (
		m: Motion,
		cycle: number,
		run: number,
		dash: number,
		hurt: number,
		forward: number,
		lateral: number,
	) => {
		for (const pose of sides) pose(m, cycle, run, dash, hurt, forward, lateral);
	};
}
