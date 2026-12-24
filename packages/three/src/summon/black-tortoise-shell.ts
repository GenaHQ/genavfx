import { Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { fang } from "./imperial-dragon-head";
import type { Sculpt } from "./sculpt";
import { plume, ramp, surface } from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
/** Half-length, half-width, height and base of the dome. */
const [long, wide, tall, base] = [1.2, 1.0, 0.74, 0.84];

/** Height of the dome above a point of the ground plane. */
export function dome(x: number, z: number) {
	const r = (x / long) ** 2 + (z / wide) ** 2;
	return base + tall * Math.max(0, 1 - r) ** 0.6;
}

const plate = ramp(0x0a2420, 0x10453c, 0x1d7a63, 0x3fbf92);
const gold = ramp(0x8a5a14, 0xe0a93c, 0xffe6a0);

/** Raised hexagonal plates over a dome that glows through the seams. */
export function tortoiseShell(s: Sculpt, bone: number) {
	s.bound(bone, () => {
		s.patch(
			22,
			48,
			(u, w, out) => {
				const a = w * Math.PI * 2;
				const r = Math.sin((u * Math.PI) / 2);
				const [x, z] = [-long * r * Math.cos(a), wide * r * Math.sin(a)];
				out.set(x, dome(x, z), z);
			},
			{ color: 0x1fae86, pattern: surface.vein, glow: 0.4, gloss: 0.4 },
			true,
		);
		const size = 0.262;
		for (let q = -6; q <= 6; q++)
			for (let r = -6; r <= 6; r++) {
				const cx = size * 1.5 * q;
				const cz = size * Math.sqrt(3) * (r + q / 2);
				if ((cx / long) ** 2 + (cz / wide) ** 2 > 0.93) continue;
				const h = hash(q * 17 + r * 5 + 40);
				const spine = Math.abs(cz) < 0.14;
				s.patch(
					9,
					36,
					(u, w, out) => {
						const a = w * Math.PI * 2;
						const side = Math.PI / 3;
						const local = ((a + side / 2) % side) - side / 2;
						// Corners of the plate point along the length of the shell.
						const reach =
							(size * 0.985 * Math.cos(side / 2)) /
							Math.cos(Math.abs(local) - side / 2);
						let x = cx - u * reach * Math.cos(a);
						let z = cz + u * reach * Math.sin(a);
						const edge = Math.sqrt((x / long) ** 2 + (z / wide) ** 2);
						if (edge > 0.985) {
							x *= 0.985 / edge;
							z *= 0.985 / edge;
						}
						const rise =
							0.075 * (1 - u ** 5) +
							(spine ? 0.16 : 0.07) * Math.max(0, 1 - u * 1.25) ** 1.6;
						const r2 = Math.min(1, edge * edge);
						out.set(
							x * (1 + rise * r2 * 0.75),
							dome(x, z) + rise * (1.1 - 0.6 * r2) - (u > 0.98 ? 0.03 : 0),
							z * (1 + rise * r2 * 0.75),
						);
					},
					{
						color: (u) => plate(0.08 + 0.72 * u ** 2.4 + 0.16 * h),
						pattern: surface.scute,
						cells: [1, 1],
						gloss: 0.62,
						glow: (u) => 0.02 + 0.16 * u ** 10,
						seed: h,
					},
					true,
				);
				// A gold boss crowns every plate on the spine.
				if (spine)
					fang(
						s,
						v(cx, dome(cx, cz) + 0.17, cz),
						v(cx - 0.13, dome(cx, cz) + 0.42 + 0.1 * h, cz),
						0.052,
						v(0.04, 0),
						gold,
						0.12,
					);
			}
		// Marginal plates flare out round the rim.
		const rim = 28;
		for (let i = 0; i < rim; i++) {
			const a = ((i + 0.5) / rim) * Math.PI * 2;
			const [c, d] = [Math.cos(a), Math.sin(a)];
			const out = v(c * wide, 0, d * long).normalize();
			const along = v(-d, 0, c);
			s.patch(
				7,
				8,
				(u, w, p) => {
					const x = 2 * w - 1;
					const flare = 0.9 + 0.38 * u;
					p.set(
						long * flare * c,
						base + 0.045 - 0.06 * u - 0.07 * u * u + 0.045 * (1 - x * x),
						wide * flare * d,
					)
						.addScaledVector(along, 0.124 * x * (1 + 0.12 * u))
						.addScaledVector(out, 0.07 * (1 - x * x) * u);
				},
				{
					color: (u, w) =>
						u > 0.8 ? gold(0.3 + 0.5 * w) : plate(0.25 + 0.6 * u),
					pattern: surface.metal,
					gloss: 0.6,
					glow: 0.06,
					seed: hash(i),
				},
			);
		}
		// A second, darker row of plates below the first, held by gold studs.
		for (let i = 0; i < rim; i++) {
			const a = (i / rim) * Math.PI * 2;
			const [c, d] = [Math.cos(a), Math.sin(a)];
			const along = v(-d, 0, c);
			s.patch(
				6,
				6,
				(u, w, p) => {
					const x = 2 * w - 1;
					const flare = 0.86 + 0.34 * u;
					p.set(
						long * flare * c,
						base - 0.03 - 0.1 * u - 0.05 * u * u + 0.03 * (1 - x * x),
						wide * flare * d,
					).addScaledVector(along, 0.12 * x * (1 - 0.55 * u ** 4));
				},
				{
					color: (u) => (u > 0.8 ? gold(0.2) : plate(0.1 + 0.4 * u)),
					pattern: surface.metal,
					gloss: 0.55,
					seed: hash(i + 60),
				},
			);
			const b = ((i + 0.5) / rim) * Math.PI * 2;
			s.blob(
				v(long * 1.0 * Math.cos(b), base + 0.075, wide * 1.0 * Math.sin(b)),
				v(0.026, 0.022, 0.026),
				{ color: gold(0.7), pattern: surface.metal, gloss: 0.85 },
				6,
				9,
			);
		}
		// Long weed trails from the back of an ancient shell.
		for (let i = 0; i < 130; i++) {
			const h = hash(i + 70);
			const a = Math.PI + (hash(i + 71) - 0.5) * 3.5;
			const r = i % 3 ? 1.02 + 0.16 * h : 0.55 + 0.4 * h;
			const [x, z] = [long * r * Math.cos(a), wide * r * Math.sin(a)];
			const out = v(x, 0, z).normalize();
			s.leaf(
				{
					base: v(x, r < 1 ? dome(x, z) + 0.05 : base - 0.04, z),
					along: v(out.x - 0.25, r < 1 ? 0.12 : -0.55 - 0.5 * h, out.z),
					face: v(out.x * 0.4, 1, out.z * 0.4),
					length: 0.26 + 0.34 * hash(i + 72),
					width: 0.026,
					bend: -0.34,
					curl: 0.5 * (hash(i + 73) - 0.5),
					fold: 0.4,
					outline: i % 5 ? undefined : plume,
					rows: 8,
				},
				{
					color: ramp(0x08251e, 0x176b54, 0x59d3a4),
					pattern: surface.hair,
					glow: (u) => 0.02 + 0.25 * u * u,
					sway: (u) => 0.06 * u * u,
					seed: h,
				},
			);
		}
		// Belly.
		s.blob(
			v(0, base - 0.03, 0),
			v(long * 1.02, 0.24, wide * 0.95),
			{
				color: ramp(0x3a4f42, 0xb39a5b),
				pattern: surface.plates,
				cells: [7, 1],
				gloss: 0.4,
			},
			14,
			32,
		);
		// Crystals of jade have grown out of the old shell.
		for (let i = 0; i < 26; i++) {
			const a = i * 2.4;
			const r = 0.34 + 0.55 * hash(i + 3);
			const [x, z] = [
				-0.35 + long * r * Math.cos(a) * 0.6,
				wide * r * Math.sin(a),
			];
			const y = dome(x, z) + 0.03;
			const lean = v(x * 0.4 - 0.12, 0.42, z * 0.5).normalize();
			const high = 0.12 + 0.24 * hash(i + 9);
			s.limb(
				[
					[x, y, z, 0.034 + 0.02 * hash(i)],
					[
						x + lean.x * high * 0.72,
						y + lean.y * high * 0.72,
						z + lean.z * high * 0.72,
						0.03 + 0.016 * hash(i),
					],
					[x + lean.x * high, y + lean.y * high, z + lean.z * high, 0.001],
				],
				{
					color: ramp(0x0f7d63, 0x5dffd0, 0xe8fff6),
					glow: (u) => 0.25 + 0.75 * u,
					gloss: 1,
					seed: hash(i),
				},
				{ rows: 5, sides: 5, caps: [0, 0] },
			);
		}
	});
}
