import * as T from "three";
import { poseBowString } from "../../../examples/three-combat/src/armory";
import { motion } from "../../../examples/three-combat/src/knight-motion";
import { group } from "../../../examples/three-combat/src/stage";
import {
	armament,
	techniqueMotion,
} from "../../../examples/three-combat/src/technique-motion";
import {
	attacks,
	baseAttack,
	techniques,
} from "../../../packages/combat/src/index";
import { armor } from "./survival-hero-armor";
import { limbs } from "./survival-hero-limbs";
import { equip } from "./survival-weapons";

const names = techniques();
const restPitch = [0.54, 0.82, 0.86, 0.44, 1.19, 0.48];
const restYaw = [-0.74, -0.54, -0.61, -1.49, -0.71, -0.48];
const { smoothstep: ease, lerp } = T.MathUtils;

/** Local +X is forward. The caller owns world movement, direction and scene disposal. */
export function createHero(scene: T.Scene, hero: number) {
	const root = group(scene),
		pivot = group(root);
	const body = armor(pivot, hero);
	const { spine, head } = body;
	const solve = limbs(pivot, body);
	const hand = group(pivot),
		weapon = armament[attacks[hero]];
	const gear = group(hand);
	const reach = equip(gear, weapon, body);
	const tip = group(hand, reach);
	const strings: T.Object3D[] = [];
	if (weapon === "Bow") {
		const line = gear.children[gear.children.length - 1];
		strings.push(line, line.clone());
		gear.add(strings[1]);
	}
	const rest = new T.Vector3(),
		free = new T.Vector3();
	function pose(
		time: number,
		moving: boolean,
		dash: number,
		hurt: number,
		attack: number,
		phase: number,
		forward = 1,
		lateral = 0,
	) {
		const active = attack >= 0;
		const name = active ? names[attack] : attacks[hero];
		const base = baseAttack(name);
		const ranged = attacks.indexOf(base) >= 3;
		const p = active ? T.MathUtils.clamp(phase, 0, 1) : 0;
		const at = ranged ? 0.42 : 0.68,
			end = ranged ? 1.25 : 2;
		const seconds =
			p < at ? (p * end) / at : end + ((4 - end) * (p - at)) / (1 - at);
		const m = motion(seconds, base, weapon, false, tip, hand);
		const turn = techniqueMotion(name, weapon, m, hand, p, false, 0.54);
		const weight = ease(p, 0, 0.125) * (1 - ease(p, 0.825, 1));
		const cycle = time * (hero === 2 ? 9 : 12);
		const run = moving ? 1 - 0.31 * weight : 0;
		const swing = Math.sin(cycle) * run;
		const breath = 0.027 * Math.sin(time * 2.85 + hero);
		const vault =
			name === "Vault Breaker"
				? 0.71 * Math.sin(Math.PI * ease(p, 0.17, 0.68))
				: 0;
		pivot.position.set(
			-0.12 * hurt,
			vault + 0.078 * Math.sin(dash * Math.PI),
			0,
		);
		pivot.rotation.y = turn;
		m.height =
			lerp(
				0.956 + breath - 0.081 * run - 0.06 * Math.abs(swing),
				m.height,
				weight,
			) -
			0.207 * dash -
			0.137 * hurt;
		m.twist = lerp(0.16 + 0.27 * swing, m.twist, weight) - 0.52 * hurt;
		m.lean =
			lerp(0.06 + 0.285 * run + breath, m.lean, weight) +
			0.432 * dash -
			0.57 * hurt;
		spine.position.y = m.height;
		spine.rotation.set(0.14 * dash, m.twist, -m.lean, "ZYX");
		head.quaternion.copy(spine.quaternion).invert();
		head.rotateY(m.twist * 0.29);
		head.rotateZ(-0.22 * m.lean);
		const pitch = restPitch[hero];
		hand.rotation.z = lerp(
			pitch + breath + 0.128 * swing,
			hand.rotation.z,
			weight,
		);
		hand.rotation.y = lerp(
			restYaw[hero] - 0.13 * swing,
			hand.rotation.y,
			weight,
		);
		rest.set(
			0.43 - 0.21 * swing - 0.24 * dash - 0.28 * hurt,
			m.height + 0.304 + 0.052 * swing,
			0.42 + 0.087 * dash,
		);
		m.wrist.lerp(rest, 1 - weight);
		m.wrist.y = Math.max(m.wrist.y, 0.16 - Math.sin(hand.rotation.z) * reach);
		free.set(0.38 + 0.29 * swing, m.height + 0.299, -0.417);
		m.support.lerp(free, 1 - weight);
		if (weapon === "Hammer" || weapon === "Spear" || weapon === "Staff") {
			m.support
				.set(weapon === "Hammer" ? -0.165 : -0.32, 0, 0)
				.applyQuaternion(hand.quaternion)
				.add(m.wrist);
		}
		if (weapon === "Bow") {
			const draw = ease(p, 0.05, at * 0.79) * (1 - ease(p, at - 0.04, at));
			poseBowString(strings, draw);
			free
				.set(-0.286 - 0.41 * draw, 0, 0)
				.applyQuaternion(hand.quaternion)
				.add(m.wrist);
			m.support.lerp(free, ease(p, 0, 0.15) * (1 - ease(p, at, at + 0.11)));
		}
		hand.position.copy(m.wrist);

		body.accents(time, run, dash, hurt, m.wind);
		solve(m, cycle, run, dash, hurt, forward, lateral);
	}
	pose(0, false, 0, 0, -1, 0);
	return { root, tip, pose };
}
