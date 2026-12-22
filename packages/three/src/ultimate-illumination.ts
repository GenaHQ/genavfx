import * as T from "three";
import {
	cos,
	fract,
	hash,
	offset,
	orbit,
	type Palette,
	PI,
	sin,
	step,
} from "./ultimate-palette";

// Keep the light count stable while changing techniques to avoid shader recompiles.
export function illumination(scene: T.Scene, fx: Palette) {
	const lamp = new T.PointLight(0xffffff, 0, 5.6);
	scene.add(lamp);
	return (
		t: number,
		source: T.Vector3,
		center: T.Vector3,
		foot: T.Vector3,
		color: number,
		miss: boolean,
	) => {
		lamp.intensity = 0;
		if (t <= 0 || t >= 1) return;
		const charge = step(t, 0, 0.35);
		const launch = step(t, 0.42, 0.68);
		const build = charge * (1 - launch);
		const release = sin(launch * PI);
		const age = Math.max(0, (t - 0.68) / 0.32);
		const impact = miss ? 0 : Math.exp(-age * 7) * step(t, 0.66, 0.68);
		const hot = build + release * 0.6;
		lamp.color.setHex(color);
		lamp.position.lerpVectors(source, center, launch);
		lamp.position.z += 0.55;
		lamp.position.y += 0.33;
		lamp.intensity = hot * 2.8 + impact * 7.6;
		fx.aura(source, 0.48 + 0.75 * build, 0.77 * build);
		// Inward helix, ending at the hand as the attack takes over.
		if (build > 0.001) {
			for (let i = 0; i < 54; i++) {
				const u = fract(hash(i) + t * 1.83);
				const a = i * 2.4 + u * 3;
				const r = (1 - u) * (0.71 + 0.78 * hash(i + 7));
				const h = r * (hash(i + 22) - 0.5) * 1.7;
				const p = orbit(source, a, r, h);
				const q = orbit(source, a + 0.13, r * 0.9, h * 0.9);
				fx.glow(
					p,
					q,
					0.045,
					i % 5 ? color : 0xffefe3,
					sin(u * PI) * build * 1.5,
				);
			}
		}
		if (miss || t < 0.68) return;
		fx.smash(center, 2.8 + 0.54 * age, impact * 1.5);
		fx.halo(
			center,
			0.24 + 2.24 * Math.sqrt(age),
			0.61 * (1 - step(age, 0, 0.72)),
		);
		fx.ripple(
			foot,
			0.11 + 3.9 * Math.sqrt(age),
			1.08 * (1 - step(age, 0.05, 0.96)),
		);
		// Fragments separate from the initial radial flash and drop below ground.
		for (let i = 0; i < 77; i++) {
			const a = 2.4 * i;
			const r = age * (1.33 + hash(i + 17) * 2.3);
			const h = (2.2 + hash(i) * 6) * age - 9 * age * age;
			const p = orbit(center, a, r, h);
			const d = 0.024 + 0.16 * hash(i + 38);
			const q = offset(p, cos(a) * d, (0.65 - age * 2.5) * d, sin(a) * d);
			fx.segment(p, q, d * 0.24, i % 4 ? color : 0xffecb6);
		}
	};
}
