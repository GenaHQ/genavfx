import type { Attack } from "@genavfx/combat";
import * as T from "three";
import type { Weapon } from "./armory";

// Grip relative to pelvis in X/Z, world height, blade yaw and elevation,
// chest twist, forward lean and hip height.
type Stance = [number, number, number, number, number, number, number, number];
type Action = { load: Stance; finish: Stance; duration: number; depth: number };
const actions: Record<Attack, Action> = {
	"Crescent Cleave": {
		load: [-0.17, 1.76, 0.57, -1.88, 0.53, -0.98, 0.03, 0.81],
		finish: [0.39, 0.92, -0.47, 1.31, -0.36, 1.15, 0.48, 0.73],
		duration: 0.35,
		depth: 0.79,
	},
	"Piercing Thrust": {
		load: [0.11, 1.1, 0.32, -0.12, 0.06, -0.69, 0.23, 0.72],
		finish: [0.57, 1.22, 0.14, -0.13, 0.11, 0.37, 0.37, 0.71],
		duration: 0.23,
		depth: 0.65,
	},
	"Meteor Hammer": {
		load: [-0.18, 2.01, 0.24, -0.24, 2.33, -0.32, -0.24, 0.98],
		finish: [0.73, 0.76, 0.05, 0.08, -0.34, 0.28, 0.69, 0.63],
		duration: 0.42,
		depth: 0.72,
	},
	"Frost Needle": {
		load: [0.72, 1.53, 0.08, -0.07, 0.05, 0.93, 0.01, 0.95],
		finish: [0.73, 1.62, 0.08, -0.08, 0.22, 0.89, -0.06, 0.96],
		duration: 0.18,
		depth: 0.93,
	},
	"Static Fang": {
		load: [0.04, 1.37, 0.52, -0.55, 1.49, -0.71, -0.08, 0.79],
		finish: [0.64, 1.26, 0.29, -0.56, -0.32, 0.12, 0.49, 0.77],
		duration: 0.24,
		depth: 0.81,
	},
	"Solar Furnace": {
		load: [0.29, 2.18, 0.1, 0.02, 1.18, 0.06, -0.19, 0.99],
		finish: [0.68, 1.04, -0.09, 0.38, -0.32, 0.47, 0.59, 0.69],
		duration: 0.28,
		depth: 0.79,
	},
};
const ease = T.MathUtils.smoothstep;
const rest: Stance = [0.54, 1.23, 0.37, 0, 0.45, 0.12, 0.15, 0.97];

export function motion(
	t: number,
	attack: Attack,
	weapon: Weapon,
	blocked: boolean,
	tip: T.Group,
	hand: T.Group,
) {
	const { load, finish, duration, depth } = actions[attack];
	const bow = attack === "Frost Needle",
		sun = attack === "Solar Furnace";
	const ranged = bow || sun || attack === "Static Fang";
	const end = ranged ? 1.25 : 2;
	const rise = ease(t, 0.08, 0.94);
	const snap = ease(t, end - duration, end);
	const after = ease(t, end, end + (bow ? 0.12 : 0.25));
	const reset = ease(t, end + 0.38, end + 1.54);
	const wind = rise * (1 - snap);
	const hit = snap * (1 - after);
	const follow = after * (1 - reset);
	const idle = 1 - wind - hit - follow;
	const deflect = blocked && !ranged;
	function channel(i: number, contact: number, rebound = finish[i]) {
		return idle * rest[i] + wind * load[i] + hit * contact + follow * rebound;
	}
	const coil = ranged ? 0 : ease(t, 0.94, 1.44) * (1 - snap);
	const shift = channel(0, ranged ? 0.84 : 0.91, deflect ? 0.42 : finish[0]);
	const breath = idle * 0.017 * Math.sin(t * Math.PI * 2);
	const yaw = channel(3, 0, deflect ? -0.55 : finish[3]);
	const pitch =
		channel(4, 0, deflect ? 0.85 : finish[4]) +
		coil * (attack === "Meteor Hammer" ? 0.25 : -0.16);
	const twist =
		channel(5, bow ? 0.95 : 0.56, deflect ? -0.25 : finish[5]) - 0.24 * coil;
	const lean = channel(
		6,
		bow ? 0.06 : ranged ? 0.37 : 0.53,
		deflect ? -0.08 : finish[6],
	);
	const goal =
		(ranged ? -1.1 : blocked ? 1.32 : 1.9) -
		tip.position.x -
		(ranged ? 0.84 : 0.91);
	const start = ranged ? goal - 0.19 : -2.2;
	const step = (offset: number) =>
		ease(t, end - offset, end - offset + 0.43) *
		(1 - ease(t, end + 0.12 + offset, end + 0.55 + offset));
	const front = ranged ? 0 : step(0.78),
		back = ranged ? 0 : step(0.7);
	const drive = ranged ? snap * (1 - reset) : (front + back) / 2;
	const height =
		channel(7, depth) -
		0.068 * coil +
		breath +
		(ranged ? 0 : 0.12 * Math.sin(drive * Math.PI));
	const x =
		T.MathUtils.lerp(start, goal, drive) -
		wind * 0.14 * (1 - drive) -
		follow * (deflect ? 0.22 : 0.04);
	const wrist = new T.Vector3(
		shift,
		channel(1, ranged ? 1.45 : 1.2, deflect ? 1.64 : finish[1]),
		channel(2, 0),
	);
	hand.rotation.set(0, yaw, pitch, "YXZ");
	hand.position.copy(wrist);
	hand.position.x += x;

	const support = new T.Vector3(0.49, height + 0.38, -0.3);
	support.lerp(new T.Vector3(-0.44, height + 0.39, -0.46), snap * (1 - reset));
	const draw = bow ? ease(t, 0.61, 1.04) * (1 - ease(t, end - 0.035, end)) : 0;
	if (
		weapon === "Hammer" ||
		weapon === "Axe" ||
		weapon === "Spear" ||
		weapon === "Staff"
	) {
		const offset =
			weapon === "Spear"
				? -0.32 + 0.09 * wind
				: weapon === "Staff"
					? -0.32
					: -0.165;
		support.set(offset, 0, 0).applyQuaternion(hand.quaternion).add(wrist);
	} else if (bow) {
		support
			.set(-0.286 - 0.41 * draw, 0, 0)
			.applyQuaternion(hand.quaternion)
			.add(wrist);
		support.lerp(
			new T.Vector3(-0.32, 1.57, -0.34),
			ease(t, end - 0.035, end + 0.12),
		);
		support.lerp(
			new T.Vector3(0.49, height + 0.38, -0.3),
			1 - ease(t, 0.08, 0.61) + reset,
		);
	} else if (sun) {
		support.lerp(new T.Vector3(0.36, 2.13, -0.21), wind);
		support.lerp(new T.Vector3(0.68, 1.49, -0.26), hit);
	}
	return {
		x,
		height,
		twist,
		lean,
		wrist,
		support,
		wind,
		front,
		back,
		start,
		goal,
		draw,
		rush: snap * (1 - ease(t, end + 0.08, end + 0.72)),
	};
}
export type Motion = ReturnType<typeof motion>;
