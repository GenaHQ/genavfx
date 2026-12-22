import type { Vector3 } from "three";
import {
	cos,
	hash,
	offset,
	orbit,
	type Palette,
	PI,
	sin,
	step,
} from "../../../packages/three/src/ultimate-palette";

export function strike(
	fx: Palette,
	attack: number,
	t: number,
	tip: Vector3,
	goal: Vector3,
	flight: number,
	color: number,
	evolved: boolean,
) {
	const power = step(t, 0.36, 0.44) * (1 - step(t, 0.68, 0.8));
	const head = tip.clone().lerp(goal, flight);
	const { segment, glow } = fx;
	const arc = sin(flight * PI);
	if (attack === 0 || attack === 6 || attack === 7 || attack === 9) {
		// Cleave, rising cut, whirlwind, and ankle-height sweep.
		const rising = attack === 6,
			spin = attack === 7;
		const radius = spin ? 4.15 : 3.9;
		const turns = spin ? 2 : 1;
		for (let j = 0; j < turns; j++) {
			function edge(u: number) {
				const a =
					(u - 1) * (spin ? PI * 1.46 : 2.31) +
					(flight - 1) * (spin ? PI * 2 : 1.82) +
					j * PI;
				const y = rising
					? radius * sin(a)
					: spin
						? 0.36 * sin(a * 1.41) + 0.26 * j
						: attack === 9
							? 0
							: -0.39 * sin(a);
				return offset(
					goal,
					radius * cos(a) - goal.x,
					y,
					rising ? 0.34 * sin(a) : radius * sin(a),
				);
			}
			let last = edge(0);
			for (let i = 1; i <= 38; i++) {
				const u = i / 38;
				const p = edge(u);
				const w = power * u;
				glow(last, p, 0.44 * w, color, 1.1);
				glow(last, p, 0.089 * w, 0xfffce8, 0.87);
				if (evolved || spin)
					glow(offset(last, 0, 0.16), offset(p, 0, 0.16), 0.11 * w, color);
				last = p;
			}
			glow(tip, last, 0.14 * power, color, 0.71);
		}
		return;
	}
	if (attack === 1 || attack === 3) {
		const ice = attack === 3;
		const axis = goal.clone().sub(tip).normalize();
		const tail = head.clone().addScaledVector(axis, ice ? -0.94 : -1.44);
		segment(
			head,
			tail,
			power * (ice ? 0.147 : 0.088),
			ice ? 0x8addff : 0xdfffff,
		);
		glow(head, tail, 0.37 * power, color);
		for (let i = 0; i < 5; i++) {
			const a = i * PI * 0.4 + t * 13;
			const p = offset(tail, 0, cos(a) * 0.27, sin(a) * 0.27);
			if (ice) segment(p, head, 0.061 * power, color);
			else glow(p, head, 0.096 * power, color);
		}
		return;
	}
	if (attack === 2 || attack === 5 || attack === 8) {
		const vault = attack === 8;
		head.y += arc * (vault ? 1.66 : attack === 5 ? 1.13 : 0.59);
		fx.aura(head, (vault ? 1.39 : 1) * power, 1.12);
		for (let i = 0; i < 17; i++) {
			const p = orbit(
				head,
				i * 2.4 + t * 9,
				0.23 * power,
				(hash(i) - 0.5) * 0.61,
			);
			const q = offset(
				p,
				-0.52 * flight,
				(0.36 + hash(i)) * (vault ? 1.63 : 0.73),
			);
			if (attack === 5) glow(p, q, 0.174 * power, color, 0.73);
			else segment(p, head, 0.11 * power, i % 2 ? color : 0xffbf51);
			if (vault) glow(p, q, 0.113 * power, color);
		}
		if (attack === 2) glow(tip, head, 0.29 * power, color);
		return;
	}
	if (attack === 10) {
		const spread = evolved ? 3 : 2;
		for (let i = -spread; i <= spread; i++) {
			const p = offset(
				head,
				0,
				arc * (0.77 - 0.11 * Math.abs(i)),
				i * arc * 0.49,
			);
			const q = offset(p, -0.68 * flight, 0.12, i * 0.096);
			glow(p, q, 0.22 * power, color, 1.65);
			segment(p, p.clone().lerp(q, 0.44), 0.094 * power, 0xffce59);
		}
		return;
	}
	// Static Fang branches through the air. Storm Lance holds a straight central beam.
	const storm = attack === 11;
	const branches = storm ? 2 : 4;
	if (storm) {
		glow(tip, head, 0.44 * power, color, 1.19);
		segment(tip, head, 0.055 * power, 0xcdefff);
	}
	for (let j = 0; j < branches; j++) {
		let last = tip;
		for (let i = 1; i <= 19; i++) {
			const u = i / 19;
			const a = t * 38 + j * PI + u * 14;
			const w = sin(u * PI) * flight;
			const p = tip.clone().lerp(head, u);
			p.y += w * (storm ? 0.24 * cos(a) : 0.75 * (hash(i + j * 19) - 0.5));
			p.z += w * (storm ? 0.24 * sin(a) : 0.64 * sin(a + i * 13));
			glow(last, p, 0.14 * power, color, 1.16);
			glow(last, p, 0.038 * power, 0xdfffff, 0.89);
			last = p;
		}
	}
}
