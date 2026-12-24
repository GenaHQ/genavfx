import type { Beat } from "@genavfx/combat";
import * as T from "three";
import { equip, poseBowString, type Weapon } from "./armory";
import { duelMotion } from "./duel-motion";
import { motion } from "./knight-motion";
import { knight } from "./mannequins";
import { group } from "./stage";

import { armament, techniqueMotion } from "./technique-motion";
import { clashPose, ultimateDefense } from "./ultimate-motion";

const ease = T.MathUtils.smoothstep;

export function comboFighter(side: 1 | -1) {
	const root = new T.Group();
	const facing = group(root);
	facing.rotation.y = side === 1 ? Math.PI : 0;
	const rigs = new Map<number, ReturnType<typeof knight>>();
	let rig: ReturnType<typeof knight>;
	function selectHero(id: number) {
		if (rig) rig.root.visible = false;
		let next = rigs.get(id);
		if (!next) {
			next = knight(facing, id);
			rigs.set(id, next);
		}
		rig = next;
		rig.root.visible = true;
	}
	const hand = group(facing),
		tip = group(hand);
	let bowString: T.Object3D[] = [];
	const arsenal = new Map<Weapon, { model: T.Group; reach: number }>();
	let current: T.Group | undefined;
	function pose(
		beat: Beat,
		p: number,
		strike: boolean,
		travel: boolean,
		y: number,
	) {
		const attack = strike ? beat.baseAttack : beat.weapons[side === 1 ? 1 : 0];
		const { outcome: role, reach: distance, dash } = beat;
		const blocked = role === "guard" || role === "parry" || role === "clash";
		const weapon = armament[attack];
		let prop = arsenal.get(weapon);
		if (!prop) {
			const model = group(hand);
			prop = { model, reach: equip(model, weapon) };
			arsenal.set(weapon, prop);
			if (weapon === "Bow") {
				const string = model.children.at(-1);
				if (string) {
					bowString = [string, string.clone()];
					model.add(bowString[1]);
				}
			}
		}
		if (current !== prop.model) {
			if (current) current.visible = false;
			current = prop.model;
			current.visible = true;
		}
		tip.position.x = prop.reach;
		const ranged = weapon === "Staff" || weapon === "Orb" || weapon === "Bow";

		// Retime the original poses around release and contact, leaving root travel to the director.
		const end = ranged ? 1.25 : 2;
		const at = ranged ? 0.42 : 0.68;
		// Ultimate duels release together even when one fighter carries a sword.
		const casting = beat.opposingUltimate !== undefined;
		const phase = casting
			? at * Math.min(1, p / 0.42) + ((1 - at) * Math.max(0, p - 0.68)) / 0.32
			: p;
		const sample =
			phase < at
				? (end * phase) / at
				: end + ((4 - end) * (phase - at)) / (1 - at);
		const m = motion(strike ? sample : 0, attack, weapon, blocked, tip, hand);
		m.x = m.start = m.goal = 0;
		const pulse = (from: number, peak: number, hold: number, to: number) =>
			ease(p, from, peak) * (1 - ease(p, hold, to));
		const impact = pulse(0.68, 0.745, 0.76, 0.99);
		const run = pulse(0.06, 0.22, 0.53, 0.82);
		const turn = strike
			? techniqueMotion(
					beat.attack,
					weapon,
					m,
					hand,
					phase,
					blocked,
					beat.target[1] - beat.height,
					(beat.strike + 2) % 3,
				)
			: 0;
		if (strike && !ranged && !casting) {
			const reach =
				(distance - prop.reach - 0.91) * pulse(0.52, 0.68, 0.68, 0.81);
			m.wrist.x += reach;
			if (weapon === "Spear" || weapon === "Hammer") m.support.x += reach;
			if (!dash) {
				m.front = ease(p, 0.48, 0.61) * (1 - ease(p, 0.81, 0.96));
				m.back = 0;
			}
		}
		if (strike && dash) {
			m.rush = Math.max(m.rush, run);
			if (ranged) {
				m.front = pulse(0.11, 0.23, 0.37, 0.51);
				m.back = pulse(0.21, 0.34, 0.47, 0.6);
			}
		}
		if (!strike) {
			const guard =
				role === "break"
					? pulse(0.22, 0.51, 0.68, 0.76)
					: role === "guard"
						? pulse(0.22, 0.51, 0.77, 0.98)
						: 0;
			const dodge = role === "dodge" ? pulse(0.35, 0.6, 0.7, 0.95) : 0;
			const hit =
				role === "break" ? 1.22 * impact : role === "hit" ? impact : 0;

			const brace = guard * impact;
			m.height -= 0.22 * guard + 0.32 * dodge + 0.17 * hit;
			m.twist += 0.4 * guard - 1.08 * dodge - 0.76 * hit;
			m.lean += 0.22 * guard - 0.28 * brace - 0.78 * dodge - 0.95 * hit;
			m.rush = dodge + hit;
			m.wind = guard + dodge;
			m.front = guard + pulse(0.39, 0.64, 0.69, 0.95) * dodge + hit;
			m.back = guard + hit;
			m.wrist.set(
				0.54 - 0.12 * brace - 0.57 * dodge - 0.76 * hit,
				1.23 - 0.34 * guard - 0.5 * dodge + 0.16 * hit,
				0.37 + 0.17 * guard + 0.18 * dodge,
			);
			hand.rotation.set(
				0,
				1.48 * guard - 1.62 * dodge - 1.08 * hit,
				0.45 + 0.38 * guard - 0.68 * dodge + 0.89 * hit,
				"YXZ",
			);
			m.support.set(
				0.49 - 0.12 * guard - 0.69 * hit,
				1.35 - 0.18 * guard + 0.31 * dodge - 0.32 * hit,
				-0.3 - 0.21 * hit,
			);
			ultimateDefense(beat, p, m, hand);
			if (weapon === "Spear" || weapon === "Staff" || weapon === "Hammer") {
				m.support
					.set(
						guard * 0.63 - (1 - guard) * (weapon === "Hammer" ? 0.165 : 0.32),
						0,
						0,
					)
					.applyQuaternion(hand.quaternion)
					.add(m.wrist);
			}
		}
		// Stagger toe-off and landing for both the advancing and retreating knight.
		const front = travel ? ease(p, 0.05, 0.27) : 0;
		const back = travel ? ease(p, 0.23, 0.48) : 0;
		m.front = T.MathUtils.lerp(m.front, front, 1 - ease(p, 0.44, 0.65));
		m.back = T.MathUtils.lerp(m.back, back, 1 - ease(p, 0.5, 0.67));
		if (!strike && role === "dodge") {
			m.front = pulse(0.29, 0.56, 0.68, 0.9);
			m.back = pulse(0.46, 0.7, 0.79, 1);
		}
		if (beat.last) {
			m.front *= 1 - ease(p, 0.78, 0.93);
			m.back = Math.max(m.back, pulse(0.76, 0.83, 0.86, 1));
		}
		duelMotion(beat, p, strike, m, hand, prop.reach, y);
		if (casting) clashPose(m, hand, p, weapon === "Staff");
		return { m, weapon, rotation: hand.quaternion.clone(), turn };
	}

	type Pose = ReturnType<typeof pose>;
	function apply(
		time: number,
		pose: Pose & { yaw: number },
		other: Pose | undefined,
		weight: number,
	) {
		const { m, rotation, turn, weapon } = pose;
		if (other) {
			for (const key of [
				"height",
				"twist",
				"lean",
				"wind",
				"front",
				"back",
				"rush",
				"draw",
			] as const)
				m[key] = T.MathUtils.lerp(m[key], other.m[key], weight);
			m.wrist.lerp(other.m.wrist, weight);
			m.support.lerp(other.m.support, weight);
			rotation.slerp(other.rotation, weight);
		}
		facing.rotation.y = pose.yaw + turn;
		hand.quaternion.copy(rotation);
		if (weapon === "Bow") poseBowString(bowString, m.draw);
		hand.position.copy(m.wrist);
		rig.pose(m, time);
	}
	return { root, hand, tip, pose, apply, selectHero };
}
