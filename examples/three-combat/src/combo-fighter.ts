import type { Attack } from "@genavfx/combat";
import * as T from "three";
import { equip, poseBowString, type Weapon } from "./armory";
import { motion } from "./knight-motion";
import { knight } from "./mannequins";
import { group } from "./stage";

const armament: Record<Attack, Weapon> = {
	"Crescent Cleave": "Sword",
	"Piercing Thrust": "Spear",
	"Meteor Hammer": "Hammer",
	"Frost Needle": "Bow",
	"Static Fang": "Staff",
	"Solar Furnace": "Orb",
};
type Role = "strike" | "dodge" | "guard" | "hit";
const ease = T.MathUtils.smoothstep;

export function comboFighter(side: 1 | -1) {
	const root = new T.Group();
	const facing = group(root);
	facing.rotation.y = side === 1 ? Math.PI : 0;
	const rig = knight(facing, side === 1);
	const hand = group(facing),
		tip = group(hand);
	let bowString: T.Object3D[] = [];
	const arsenal = new Map<Weapon, { model: T.Group; reach: number }>();
	let current: T.Group | undefined;
	function pose(
		attack: Attack,
		time: number,
		p: number,
		role: Role,
		distance: number,
		blocked: boolean,
		variant = 0,
	) {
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
		const strike = role === "strike";
		// Retime the original poses around release and contact, leaving root travel to the director.
		const end = ranged ? 1.25 : 2;
		const at = ranged ? 0.42 : 0.68;
		const sample =
			p < at ? (end * p) / at : end + ((4 - end) * (p - at)) / (1 - at);
		const m = motion(strike ? sample : 0, attack, weapon, blocked, tip, hand);
		m.x = m.start = m.goal = 0;
		const pulse = (from: number, peak: number, hold: number, to: number) =>
			ease(p, from, peak) * (1 - ease(p, hold, to));
		const impact = pulse(0.68, 0.745, 0.76, 0.99);
		const run = pulse(0.06, 0.22, 0.53, 0.82);
		if (strike && variant !== 0) {
			const rise = variant === 1;
			const wind = pulse(0.025, at * 0.5, at * 0.77, at);
			const finish = blocked ? 0 : pulse(at, at + 0.08, at + 0.115, 1);
			if (ranged) {
				const low = rise ? 1 : -1;
				m.height -= wind * (rise ? 0.24 : 0.08);
				m.twist += low * (wind * 0.52 - finish * 0.38);
				m.lean += low * wind * 0.22;
				m.wrist.y -= low * (wind * 0.28 - finish * 0.21);
				m.support.y -= low * (wind * 0.28 - finish * 0.21);
				hand.rotation.x = low * wind * 0.74;
			} else {
				const blend = T.MathUtils.lerp;
				m.height = blend(m.height, rise ? 0.68 : 0.98, wind);
				m.lean = blend(m.lean, rise ? 0.44 : -0.18, wind);
				m.twist = blend(m.twist, rise ? -0.78 : 0.18, wind);
				m.wrist.lerp(
					new T.Vector3(0.13, rise ? 0.72 : 2.03, rise ? 0.55 : 0.16),
					wind,
				);
				hand.rotation.y = blend(hand.rotation.y, rise ? -1.46 : 0.12, wind);
				hand.rotation.z = blend(hand.rotation.z, rise ? -0.31 : 1.91, wind);
				m.wrist.lerp(new T.Vector3(0.58, rise ? 1.84 : 0.82, 0.12), finish);
				hand.rotation.z = blend(hand.rotation.z, rise ? 1.12 : -0.38, finish);
				hand.rotation.y = blend(hand.rotation.y, rise ? 0.63 : -0.46, finish);
				m.lean = blend(m.lean, rise ? 0.06 : 0.63, finish);
				if (weapon !== "Sword")
					m.support
						.set(weapon === "Hammer" ? -0.165 : -0.32, 0, 0)
						.applyQuaternion(hand.quaternion)
						.add(m.wrist);
			}
		}
		if (strike && !ranged) {
			const reach =
				(distance - prop.reach - 0.91) * pulse(0.52, 0.68, 0.68, 0.81);
			m.wrist.x += reach;
			if (weapon === "Spear" || weapon === "Hammer") m.support.x += reach;
			m.rush = Math.max(m.rush, run);
		}
		if (!strike) {
			const guard = role === "guard" ? pulse(0.22, 0.51, 0.77, 0.98) : 0;
			const dodge = role === "dodge" ? pulse(0.35, 0.6, 0.7, 0.95) : 0;
			const hit = role === "hit" ? impact : 0;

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
			if (weapon === "Spear" || weapon === "Staff" || weapon === "Hammer") {
				m.support
					.set(
						guard * 0.63 - (1 - guard) * (weapon === "Hammer" ? 0.165 : 0.32),
						0,
						0,
					)
					.applyQuaternion(hand.quaternion)
					.add(m.wrist);
			} else {
				m.support.set(
					0.49 - 0.12 * guard - 0.69 * hit,
					1.35 - 0.18 * guard + 0.31 * dodge - 0.32 * hit,
					-0.3 - 0.21 * hit,
				);
			}
		}
		if (weapon === "Bow") poseBowString(bowString, m.draw);
		hand.position.copy(m.wrist);
		rig(m, time);
	}
	return { root, hand, tip, pose };
}
