import { type Beat, ultimateId } from "@genavfx/combat";
import * as T from "three";
import type { Motion } from "./knight-motion";

const { smoothstep: ease, lerp } = T.MathUtils;

function altitude(beat: Beat, p: number, active: boolean) {
	const { action, startHeight, height, endHeight } = beat;
	const slam = action === "slam";
	if (p < 0.68) {
		const approach = ease(p, slam ? 0.41 : 0.1, slam ? 0.68 : 0.54);
		const apex = slam && !startHeight ? 1.7 * ease(p, 0.08, 0.38) : 0;
		return lerp(startHeight + apex, height, approach);
	}
	if (action === "launch" && beat.outcome === "hit") {
		const takeoff = active ? 0.715 : 0.68;
		if (!endHeight) return 1.24 * Math.sin(Math.PI * ease(p, takeoff, 0.99));
		return endHeight * ease(p, takeoff, active ? 0.98 : 0.91);
	}
	return lerp(height, endHeight, ease(p, 0.73, 0.98));
}

export function movement(beat: Beat, p: number, i: number) {
	const { from, to, action, outcome, counter } = beat;
	const casting = beat.opposingUltimate !== undefined;
	const active = casting || i === beat.attacker;
	const blink = action === "teleport";
	const finish = action === "finisher";
	const rush = casting
		? ease(p, beat.dash ? 0.13 : 0, 0.42)
		: finish
			? ease(p, 0.35, 0.6)
			: beat.dash
				? ease(p, 0.13, 0.54)
				: ease(p, 0, 0.6);
	const recoil =
		ease(p, 0.68, finish ? 0.82 : 0.76) *
		(1 - ease(p, finish ? 0.85 : 0.78, 1));
	const dodge = !active && outcome === "dodge";
	const sidestep = ease(p, 0.39, 0.63) * (1 - ease(p, 0.76, 1));
	const load =
		active && !blink && (finish || (beat.dash && beat.index > 0))
			? ease(p, 0, finish ? 0.34 : 0.14) *
				(1 - rush) *
				(finish ? 0.87 : counter ? 0.19 : 0.58)
			: 0;
	const push = casting
		? 0.88
		: outcome === "clash"
			? 0.49
			: active
				? outcome === "parry"
					? 0.6
					: 0
				: outcome === "hit"
					? finish
						? 1.85
						: counter
							? 0.76
							: 0.38
					: outcome === "break"
						? 1.1
						: outcome === "guard"
							? 0.19
							: 0;
	const sign = Math.sign(to[1 - i] - to[i]);
	let x = lerp(from[i], to[i], rush) - sign * (load + push * recoil);
	// Keep special action paths and shared contact marks intact.
	const ultimate = ultimateId(beat.attack) >= 0 && !action;
	const stagger = ultimate && !active && outcome === "hit" ? recoil : 0;
	const coil =
		ultimate && active ? ease(p, 0.03, 0.21) * (1 - ease(p, 0.25, 0.42)) : 0;
	const pull = beat.attack === "Black Hole";
	const launch =
		beat.attack === "Phoenix Rebirth" || beat.attack === "Thunder Dragon";
	x -= sign * (0.31 * coil + (pull ? -1.02 : launch ? 0.49 : 0.23) * stagger);
	let yaw = sign < 0 ? Math.PI : 0;
	let scale = 1;
	if (blink) {
		const turn = active ? Number(p >= 0.28) : ease(p, 0.31, 0.57);
		yaw = lerp(Math.PI - yaw, yaw, turn);
		if (active) {
			scale = 1 - ease(p, 0.18, 0.25) + ease(p, 0.32, 0.41);
			x =
				p < 0.28
					? from[i]
					: to[i] - sign * (0.56 * (1 - ease(p, 0.32, 0.58)) + push * recoil);
		}
	}
	// When sides have swapped, reset the loop while both rigs are hidden.
	if (beat.last && p > 0.78) {
		const reverse = to[0] > to[1];
		const reset = reverse
			? Number(p >= 0.91)
			: ease(p, finish ? 0.86 : 0.78, 1);
		x = lerp(x, i ? 2.2 : -2.95, reset);
		if (reverse) {
			scale = 1 - ease(p, 0.85, 0.905) + ease(p, 0.915, 1);
			if (reset) yaw = Math.PI - yaw;
		}
	}
	const vault = active && beat.attack === "Vault Breaker" && action !== "slam";
	const lift = vault
		? 0.76 * Math.sin(Math.PI * ease(p, 0.18, 0.67))
		: active && beat.dash && !blink
			? 0.09 * Math.sin(Math.PI * rush)
			: 0;
	const y =
		altitude(beat, p, active) +
		(launch ? 0.43 : pull ? 0.29 : 0) * stagger +
		lift +
		(!active && finish && outcome === "hit" ? 0.43 * recoil : 0);
	const travel = (active && beat.dash) || Math.abs(to[i] - from[i]) > 0.15;
	return {
		position: new T.Vector3(x, y, dodge ? -1.45 * sidestep : 0),
		yaw,
		scale,
		travel,
	};
}

export function duelMotion(
	beat: Beat,
	p: number,
	strike: boolean,
	m: Motion,
	hand: T.Group,
	length: number,
	y: number,
) {
	const { action, outcome } = beat;
	const pulse = (a: number, b: number, c: number, d: number) =>
		ease(p, a, b) * (1 - ease(p, c, d));
	const impact = pulse(0.68, 0.75, 0.79, 0.99);
	const air = ease(y, 0.14, 1);
	m.front = lerp(m.front, strike ? 0.48 : 0.68, air);
	m.back = lerp(m.back, strike ? 0.73 : 0.4, air);
	m.height -= 0.13 * air;
	if (action === "launch" && strike) {
		const crouch = pulse(0.13, 0.44, 0.52, 0.68);
		m.height -= 0.16 * crouch;
		m.lean += 0.22 * crouch;
		if (outcome === "hit") {
			m.lean -= 0.34 * impact;
			m.wrist.y += 0.46 * impact;
			m.support.y += 0.46 * impact;
		}
	}
	if (action === "slam") {
		const drop = pulse(0.4, 0.68, 0.72, 0.91);
		m.height -= drop * (strike ? 0.12 : 0.19);
		m.lean += drop * (strike ? 0.24 : -0.23);
	}
	if (action === "finisher" && strike) {
		const drive = pulse(0.33, 0.61, 0.7, 0.86);
		m.lean += 0.25 * drive;
		m.height -= 0.13 * drive;
	}
	if (
		beat.opposingUltimate !== undefined ||
		(outcome !== "clash" && outcome !== "parry")
	)
		return;
	const clash = outcome === "clash";
	if (strike) {
		m.twist -= impact * (clash ? 0.3 : 0.82);
		m.lean -= impact * 0.39;
		return;
	}
	const wind = pulse(0.2, 0.51, 0.54, 0.68);
	const bind = pulse(0.53, 0.68, 0.68, 0.79);
	const release = pulse(0.68, 0.79, 0.8, 1);
	m.lean += bind * (clash ? 0.48 : 0.13) - release * 0.28;
	m.height -= 0.18 * wind + 0.17 * bind;
	m.twist += -0.86 * wind + 0.63 * bind + release * (clash ? -0.5 : 1.02);
	m.front = Math.max(m.front, wind + bind * (1 - wind));
	m.wrist.lerp(new T.Vector3(0.14, clash ? 1.96 : 0.82, 0.58), wind);
	hand.rotation.y -= wind * 1.43;
	hand.rotation.z += wind * (clash ? 0.67 : -0.49);
	// Solve the grip backwards from the shared tip, in defender-local coordinates.
	const gap = Math.abs(beat.target[0] - beat.to[1 - beat.attacker]);
	const pitch = clash ? 0.21 : -0.46;
	const contact = new T.Vector3(
		gap - length * Math.cos(pitch),
		beat.target[1] - beat.height - length * Math.sin(pitch),
		0,
	);
	m.wrist
		.lerp(contact, bind)
		.lerp(new T.Vector3(0.27, 1.72, clash ? 0.56 : -0.43), release);
	hand.rotation.y =
		lerp(hand.rotation.y, 0, bind) + release * (clash ? -1 : 1.45);
	hand.rotation.z = lerp(hand.rotation.z, pitch, bind) + release * 0.81;
	m.support.lerp(new T.Vector3(-0.29, 1.21, -0.43), bind);
}
