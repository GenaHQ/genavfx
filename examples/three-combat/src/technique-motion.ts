import { type Attack, baseAttack, type Technique } from "@genavfx/combat";
import * as T from "three";
import type { Weapon } from "./armory";
import type { Motion } from "./knight-motion";
import { ultimateStrike } from "./ultimate-motion";

const ease = T.MathUtils.smoothstep;
export const armament: Record<Attack, Weapon> = {
	"Crescent Cleave": "Sword",
	"Piercing Thrust": "Spear",
	"Meteor Hammer": "Hammer",
	"Frost Needle": "Bow",
	"Static Fang": "Staff",
	"Solar Furnace": "Orb",
};

// Both timelines use the same release and contact phases for the rig.
export function techniqueMotion(
	technique: Technique,
	weapon: Weapon,
	m: Motion,
	hand: T.Group,
	p: number,
	blocked: boolean,
	targetY: number,
	sequenceVariant = 0,
) {
	const attack = baseAttack(technique);
	const variant =
		technique === "Rising Slash"
			? 1
			: technique === attack
				? sequenceVariant
				: 0;
	const ranged =
		attack === "Frost Needle" ||
		attack === "Static Fang" ||
		attack === "Solar Furnace";
	const at = ranged ? 0.42 : 0.68;
	const pulse = (from: number, peak: number, hold: number, to: number) =>
		ease(p, from, peak) * (1 - ease(p, hold, to));
	if (variant !== 0) {
		const rise = variant === 1;
		const wind = pulse(0.025, at * 0.45, at * 0.87, at);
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
		}
	}
	let turn = 0;

	const wind = pulse(0, 0.29, 0.53, at);
	const follow = blocked ? 0 : pulse(at, 0.73, 0.8, 1);
	ultimateStrike(technique, m, hand, p, blocked, ranged);
	switch (technique) {
		case "Whirlwind":
			turn = Math.PI * 2 * ease(p, 0.2, 0.68);
			m.wrist.x += 0.52 * wind;
			m.wrist.y -= 0.44 * wind;
			hand.rotation.y += 1.14 * wind;
			hand.rotation.z -= 0.41 * wind;
			m.twist += 0.62 * wind;
			break;
		case "Low Sweep": {
			const low = pulse(0, 0.4, 0.75, 0.96);
			m.height -= 0.13 * low;
			m.lean += 0.27 * low;
			m.twist += 0.84 * follow;
			m.wrist.y += (targetY - 1.2) * low;
			hand.rotation.y += -1.53 * wind + 1.35 * follow;
			break;
		}
		case "Vault Breaker":
			m.height -=
				0.22 * pulse(0, 0.16, 0.19, 0.36) +
				0.11 * pulse(0.63, 0.69, 0.72, 0.93);
			m.lean -= 0.21 * wind;
			hand.rotation.z += 0.35 * wind;
			break;
		case "Ember Volley": {
			const aim = pulse(0, 0.34, 0.45, 0.71);
			hand.rotation.x = 1.12 * aim;
			m.height -= 0.24 * aim;
			m.wrist.y -= 0.18 * aim;
			m.support.y -= 0.18 * aim;
			break;
		}
		case "Storm Lance": {
			const thrust = pulse(0.16, 0.42, 0.48, 0.75);
			m.wrist.y += 0.39 * pulse(0, 0.23, 0.29, 0.42);
			m.lean += 0.23 * thrust;
			m.twist -= 0.54 * pulse(0, 0.26, 0.3, 0.42);
			hand.rotation.z -= 0.38 * pulse(0, 0.21, 0.28, 0.42);
			break;
		}
	}
	if (
		weapon === "Staff" ||
		weapon === "Hammer" ||
		weapon === "Axe" ||
		weapon === "Spear"
	)
		m.support
			.set(weapon === "Hammer" || weapon === "Axe" ? -0.165 : -0.32, 0, 0)
			.applyQuaternion(hand.quaternion)
			.add(m.wrist);

	return turn;
}
