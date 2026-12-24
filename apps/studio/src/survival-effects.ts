import * as T from "three";
import {
	ultimateColors,
	ultimateEffects,
} from "../../../packages/three/src/ultimate-effects";
import {
	hash,
	offset,
	orbit,
	PI,
	palette,
	sin,
	step,
} from "../../../packages/three/src/ultimate-palette";
import { embers } from "./survival-effects-embers";
import { groundEffects } from "./survival-effects-ground";
import { strike } from "./survival-effects-strike";

// Combat technique presets in techniques() order, followed by the shared ultimates.
export const colors = [
	0xff7142, 0x6ffaff, 0xff4826, 0x57caff, 0xc6a5ff, 0xff8215, 0xffb526,
	0x79ffbe, 0xff3820, 0x45ffd4, 0xff6118, 0x568aff,
];

export function survivalEffects(scene: T.Scene) {
	const rig = new T.Scene();
	const normal = new T.Group();
	rig.add(normal);
	scene.add(rig);
	const ultimate = ultimateEffects(rig);
	const sparks = embers(rig);
	const ground = groundEffects(rig);
	const fx = palette(normal);
	const origin = new T.Vector3(),
		goal = new T.Vector3(),
		source = new T.Vector3();
	const inverse = new T.Quaternion();
	rig.visible = false;
	function draw(
		attack: number,
		phase: number,
		from: T.Vector3,
		to: T.Vector3,
		tip: T.Vector3,
		evolved: boolean,
	) {
		rig.visible = attack >= 0 && phase > 0 && phase < 1;
		if (!rig.visible) return;
		// Combat effects face +X. Invert the rig transform for both attachment points.
		const scale = evolved ? 1.55 : 1;
		rig.position.copy(from);
		rig.rotation.y = -Math.atan2(to.z - from.z, to.x - from.x);
		rig.scale.setScalar(scale);
		inverse.copy(rig.quaternion).invert();
		source.subVectors(tip, from).applyQuaternion(inverse).divideScalar(scale);
		goal.subVectors(to, from).applyQuaternion(inverse).divideScalar(scale);
		const floor = offset(goal, 0, 0.05);
		const low = attack === 2 || attack === 5 || attack === 8 || attack === 9;
		goal.y += (low ? 0.24 : 1.04) / scale;
		normal.visible = attack < colors.length;
		const color = colors[attack] ?? ultimateColors[attack - colors.length];
		sparks(phase, source, goal, color, attack >= 12);
		ground(attack, phase, goal.x, scale, color);
		ultimate(attack - colors.length, phase, source, goal, origin);
		if (!normal.visible) return;
		const charge = step(phase, 0, 0.38);
		const fly = step(phase, 0.42, 0.68);
		const fade = 1 - step(phase, 0.72, 1);
		const age = Math.max(0, (phase - 0.68) / 0.32);
		fx.reset(phase, fade, color);
		fx.aura(source, 0.39 + 0.32 * charge, charge * (1 - fly));
		if (evolved)
			fx.glyph(offset(origin, 0, 0.04), 1.44 * charge, charge * fade * 0.7);
		if (phase > 0.36 && phase < 0.8) {
			strike(fx, attack, phase, source, goal, fly, color, evolved);
		}
		if (phase < 0.68) return;
		const heavy = attack === 2 || attack === 5 || attack === 8;
		const radius = heavy ? 2.46 : 1.47;
		const expansion = Math.sqrt(age);
		fx.smash(goal, radius * 0.85, 1.36 * Math.exp(-6 * age));
		fx.ripple(floor, 0.17 + expansion * radius, fade);
		if (evolved || heavy)
			fx.halo(goal, 0.21 + expansion * radius * 0.76, fade * 0.69);
		const count = evolved ? 56 : 32;
		for (let i = 0; i < count; i++) {
			const length = radius * (0.29 + 0.72 * hash(i));
			const a = i * 2.4;
			const y = hash(i + 62) * (heavy ? 2.14 : 1.28) - (low ? 0 : 0.64);
			const p = orbit(
				goal,
				a,
				length * expansion,
				y * expansion - age * age * 0.64,
			);
			const q = orbit(p, a, length * 0.19 * (1 - age), y * 0.19);
			fx.glow(p, q, 0.078, i % 4 ? color : 0xfffcea, 1.49);
			if (heavy) fx.segment(p, q, 0.071 * sin(age * PI), color);
			if (attack === 3 && i % 3 === 0)
				fx.segment(floor, p, 0.09 * (1 - age), 0x99efff);
			if (heavy && i % 2 === 0) {
				const edge = orbit(floor, a, length * expansion, 0);
				fx.glow(floor, edge, 0.082, color, 0.91);
			}
		}
	}
	return Object.assign(draw, {
		/** Build the attack ahead of its first use. */
		prepare: (attack: number) => ultimate.prepare(attack - colors.length),
	});
}
