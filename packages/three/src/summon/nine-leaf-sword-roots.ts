import { Matrix4, Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { jade } from "./nine-leaf-sword-blades";
import type { Sculpt } from "./sculpt";
import { type Ring, ramp, surface } from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);

/** Roots of light run out of the crack between raised slabs, under a tuft of young grass. */
export function roots(s: Sculpt) {
	const runner = (
		angle: number,
		start: number,
		reach: number,
		thick: number,
		seed: number,
	) => {
		const line = Array.from({ length: 9 }, (_, k): Ring => {
			const u = k / 8;
			const a =
				angle + 0.55 * Math.sin(u * 4.1 + seed * 9) * u + 0.5 * (seed - 0.5);
			const r = start + (reach - start) * u;
			return [
				r * Math.cos(a),
				0.025 + 0.03 * (1 - u) ** 3 + 0.045 * Math.abs(Math.sin(u * 9 + seed)),
				r * Math.sin(a),
				thick * (1 - 0.86 * u),
			];
		});
		s.limb(
			line,
			{
				color: (u) => ramp(0x9dffc8, 0x35e08a, 0xc9ffe4)(u),
				glow: (u) => 0.55 + 0.55 * u,
				gloss: 0.7,
				seed,
			},
			{ rows: 26, sides: 6, caps: [0, 0.05] },
		);
		return line;
	};
	for (let i = 0; i < 13; i++) {
		const a = (i / 13) * Math.PI * 2;
		const h = hash(i + 61);
		const line = runner(a, 0.12, 0.95 + 0.75 * h, 0.036, h);
		for (const k of [3, 5]) {
			const [x, , z] = line[k];
			const from = Math.hypot(x, z);
			runner(
				Math.atan2(z, x) + 0.2 * (k - 4),
				from,
				from + 0.34 + 0.3 * hash(i + k),
				0.022,
				hash(i * 3 + k),
			);
		}
	}
	for (let i = 0; i < 17; i++) {
		const a = (i / 17) * Math.PI * 2 + 0.2 * hash(i);
		const r = 0.36 + 0.24 * hash(i + 2);
		const size = 0.13 + 0.12 * hash(i + 5);
		const lean = new Matrix4()
			.makeTranslation(r * Math.cos(a), 0.02, r * Math.sin(a))
			.multiply(new Matrix4().makeRotationY(-a))
			.multiply(new Matrix4().makeRotationZ(-0.5 - 0.5 * hash(i + 8)));
		s.placed(lean, () =>
			s.blob(
				v(0, 0, 0),
				v(size * 0.42, size * 1.3, size * 0.9),
				{ color: 0x55705f, pattern: surface.vein, glow: 0.25, gloss: 0.3 },
				7,
				9,
				(d) =>
					0.76 +
					0.3 * Math.sign(d.x) * Math.abs(d.x) ** 3 +
					0.36 * hash(Math.round(d.y * 3) + Math.round(d.z * 3) * 5 + i),
			),
		);
	}
	for (let i = 0; i < 84; i++) {
		const a = i * 2.4;
		const r = 0.1 + 0.62 * Math.sqrt(hash(i + 90));
		const h = hash(i + 33);
		s.leaf(
			{
				base: v(r * Math.cos(a), 0, r * Math.sin(a)),
				along: v(0.4 * Math.cos(a), 1, 0.4 * Math.sin(a)),
				face: v(-Math.cos(a + h), 0.35, -Math.sin(a + h)),
				length: 0.32 + 0.6 * h * (1.2 - r),
				width: 0.017,
				bend: -0.38,
				fold: 0.6,
				outline: (u) => (1 - u) ** 0.7,
				rows: 7,
			},
			{
				color: (u) => jade(0.12 + 0.62 * u),
				pattern: surface.hair,
				gloss: 0.5,
				glow: (u) => 0.05 + 0.3 * u * u,
				sway: (u) => 0.035 * u * u,
				seed: h,
			},
		);
	}
}
