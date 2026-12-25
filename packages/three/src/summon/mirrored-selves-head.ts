import { hash } from "../ultimate-palette";
import {
	bell,
	gilt,
	light,
	night,
	plate,
	type Studio,
	silk,
	v,
} from "./mirrored-selves-form";
import { pair } from "./sculpt";
import { type Ring, ramp, spike, surface } from "./sculpt-brush";

const { PI, sin, cos, abs } = Math;
const mask = ramp(0x0d1a2c, 0x5f7c99, 0xd8e6f2);

/** Crowned helmet, a calm metal face and a long tail of hair. */
export function head(studio: Studio) {
	const { s, b, fine, n } = studio;
	const c = v(0.008, 1.705, 0);
	s.bound(b.neck, () => {
		// Bowl of the helmet, fluted from the brow to the nape.
		s.blob(
			c,
			v(0.115, 0.128, 0.096),
			{ ...plate, cells: [1, 6] },
			n(24),
			n(40),
			(d) =>
				1 +
				0.05 * bell(d.z, 0.09) * Math.max(0, d.y + 0.2) +
				0.014 * abs(sin(Math.atan2(d.z, d.y + 0.35) * 7)) * Math.max(0, d.y) -
				0.12 * bell(d.y + 0.75, 0.4) * Math.max(0, d.x),
		);
		// A calm face of polished metal.
		s.patch(
			n(22),
			n(22),
			(u, w, out) => {
				const a = (w - 0.5) * 2.05;
				const y = 1.592 + 0.145 * u;
				const jaw = 0.72 + 0.28 * Math.min(1, u / 0.42) ** 0.7;
				let r = 0.112 * jaw + 0.004;
				r += 0.02 * bell(a, 0.13) * bell(u - 0.5, 0.2);
				r -= 0.011 * bell(abs(a) - 0.36, 0.17) * bell(u - 0.72, 0.1);
				r += 0.005 * bell(a, 0.24) * bell(u - 0.24, 0.045);
				r -= 0.005 * bell(a, 0.3) * bell(u - 0.17, 0.02);
				out.set(0.008 + r * 1.03 * cos(a), y, r * 0.92 * sin(a));
			},
			{
				// Shadow lies round the eyes, so that their light shows.
				color: (u, w) => {
					const eye = abs(abs((w - 0.5) * 2.05) - 0.3);
					const socket = bell(u - 0.71, 0.13) * bell(eye, 0.3);
					return mask(0.85 - 0.85 * socket);
				},
				pattern: surface.metal,
				cells: [1, 1],
				gloss: 0.92,
				glow: 0.03,
			},
		);
		pair(s, () => {
			s.leaf(
				{
					base: v(0.124, 1.695, 0.018),
					along: v(-0.52, 0.26, 1),
					face: v(1, 0, 0.5),
					length: 0.044,
					width: 0.0078,
					bend: -0.12,
					rows: 6,
				},
				{ color: 0xc8f4ff, glow: 3 },
			);
			// Cheek guards.
			s.patch(
				n(12),
				n(6),
				(u, w, out) => {
					// They narrow to a point beside the chin.
					const a = 0.74 + (0.98 - 0.72 * u ** 1.6) * w;
					const y = 1.74 - (0.19 - 0.05 * w) * u;
					const r = 0.11 + 0.01 * sin(u * PI) - 0.006 * u + 0.005 * sin(w * PI);
					out.set(0.006 + r * cos(a), y, r * 0.9 * sin(a) + 0.004);
				},
				plate,
			);
			s.limb(
				[
					[0.088, 1.742, 0.069, 0.0045],
					[0.096, 1.65, 0.075, 0.005],
					[0.085, 1.55, 0.066, 0.0035],
				],
				gilt,
				{ rows: n(12), sides: 6 },
			);
			// Wings of metal sweep back from the brow.
			for (let k = 0; k < 3; k++)
				s.leaf(
					{
						base: v(0.075 - 0.018 * k, 1.765 - 0.012 * k, 0.074 + 0.005 * k),
						along: v(-1, 0.55 - 0.3 * k, 0.2),
						face: v(-0.2, 0, 1),
						length: 0.27 - 0.045 * k,
						width: 0.021,
						bend: 0.06,
						curl: 0.2,
						fold: 0.5,
						rows: n(9),
						columns: 4,
					},
					k % 2 ? plate : gilt,
				);
		});
		// Brow band with a jewel and a tall crest.
		s.limb(
			Array.from({ length: 13 }, (_, i): Ring => {
				const a = ((i / 12) * 2 - 1) * 1.45;
				return [
					0.01 + 0.118 * cos(a),
					1.748 + 0.026 * bell(a, 0.35),
					0.098 * sin(a),
					0.0125,
					0.006,
				];
			}),
			gilt,
			{ rows: n(30), sides: 8, caps: [0.02, 0.02] },
		);
		s.blob(v(0.134, 1.775, 0), v(0.01, 0.016, 0.0125), light, 8, 12);
		for (let k = 1; k < 6; k++) {
			const a = (k - 3) * 0.36;
			s.leaf(
				{
					base: v(0.122 - 0.012 * abs(k - 3), 1.782, 0.013 * (k - 3)),
					along: v(-0.12, cos(a), sin(a)),
					face: v(1, 0.1, 0),
					length: 0.2 - 0.055 * abs(k - 3),
					width: 0.0155,
					bend: -0.12,
					fold: 0.6,
					outline: spike,
					rows: n(8),
					columns: 2,
				},
				k % 2 ? plate : gilt,
			);
		}
		// Four plates guard the nape.
		for (let k = 0; k < 4; k++)
			s.patch(
				n(4),
				n(26),
				(u, w, out) => {
					// Each plate slopes outwards and tucks under the one above.
					const a = PI * 2 - 1.4 - (PI * 2 - 2.8) * w;
					const r = 0.1 + 0.012 * k + 0.022 * u;
					out.set(
						0.004 + r * cos(a),
						1.69 - 0.03 * k - 0.042 * u,
						r * 0.95 * sin(a),
					);
				},
				k % 2 ? { ...plate, color: (u) => night(1 - u) } : plate,
			);
	});
	// A long tail of hair streams from the crown.
	s.limb(
		[
			[-0.035, 1.8, 0, 0.022],
			[-0.055, 1.855, 0, 0.014],
			[-0.066, 1.885, 0, 0.019],
		],
		{ ...gilt, bone: b.neck },
		{ rows: n(12), sides: n(12), up: v(1, 0, 0) },
	);
	const strands = fine ? 40 : 14;
	for (let i = 0; i < strands; i++) {
		const a = i * 2.4;
		const h = hash(i + 7);
		const spray = 0.1 + 0.22 * h;
		s.leaf(
			{
				base: v(-0.066, 1.878, 0),
				along: v(-1, 0.55 + 0.5 * sin(a) * spray, 0.75 * cos(a) * spray),
				face: v(0.5, 1, 0),
				length: 0.42 + 0.2 * h,
				width: fine ? 0.012 : 0.022,
				bend: -0.62 - 0.2 * h,
				rows: n(10),
				columns: 2,
			},
			{
				color: (u) => silk(0.2 + 0.8 * u),
				pattern: surface.hair,
				gloss: 0.5,
				glow: (u) => 0.1 + 0.35 * u,
				sway: (u) => 0.045 * u * u,
				seed: h,
				bone: b.plume,
			},
		);
	}
}
