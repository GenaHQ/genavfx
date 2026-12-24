import type { DuelCostume } from "@genavfx/three/scenes";
import * as T from "three";
import { armor } from "./survival-hero-armor";

// Survival faces +X. Scene joints face +Z, with each limb extending down.
const yaw = -Math.PI / 2;
export function sceneArmor(hero: number): DuelCostume {
	const torso = new T.Group();
	const body = armor(torso, hero);
	torso.rotation.y = yaw;
	torso.scale.setScalar(0.81);
	function chain(upper: T.Group, lower: T.Group, end: T.Group, radius: number) {
		const sleeve = body.part(upper, "sleeve");
		sleeve.rotation.x = Math.PI;
		sleeve.scale.set(radius, -lower.position.y, radius);
		const vambrace = body.part(lower, "vambrace");
		vambrace.rotation.x = Math.PI;
		vambrace.scale.set(radius * 1.1, -end.position.y, radius * 1.1);
		body.part(lower, "knee").scale.setScalar(radius);
	}
	return {
		torso(parent, head) {
			parent.add(torso);
			head.add(body.head);
			body.head.rotation.y = yaw;
			body.head.position.y =
				body.head.position.y * torso.scale.y - head.position.y;
			body.head.scale.copy(torso.scale);
		},
		arm(upper, lower, hand) {
			chain(upper, lower, hand, 0.084 * body.width);
			const side = -Math.sign(upper.position.x);
			const shoulder = body.shoulder(side);
			body.spine.add(shoulder);
			shoulder.position.set(
				0,
				upper.position.y / torso.scale.y,
				-upper.position.x / torso.scale.x,
			);
			const glove = body.part(hand, "gauntlet");
			glove.rotation.y = yaw;
			glove.scale.set(0.84, 0.84, side * 0.84);
		},
		leg(thigh, shin, foot) {
			chain(thigh, shin, foot, 0.114 * body.width);
			const boot = body.part(foot, "sabatons");
			boot.rotation.y = yaw;
			boot.position.y = -0.085;
			boot.scale.setScalar(0.85);
		},
		animate(time, stride, air, hit, windup) {
			body.accents(time, Math.abs(stride), air, hit, windup);
		},
	};
}
