import { hash } from "../ultimate-palette";
import { torso } from "./mirrored-selves-armour";
import {
	around,
	bell,
	gilt,
	light,
	mix,
	type Studio,
	silk,
	v,
	warriorRig,
} from "./mirrored-selves-form";
import { head } from "./mirrored-selves-head";
import { arms, legs } from "./mirrored-selves-limbs";
import { Sculpt } from "./sculpt";
import { type Ring, surface } from "./sculpt-brush";

const { PI, sin, cos, abs } = Math;

/** Four free panels of the robe and the lining under them. */
function robe({ s, b, fine, n }: Studio) {
	const panels = [
		{ middle: 0, wide: 0.62, long: 0.62, bone: b.skirtF, out: 0 },
		{ middle: PI, wide: 0.86, long: 0.72, bone: b.skirtB, out: 0 },
		{ middle: 1.32, wide: 0.62, long: 0.56, bone: b.skirtR, out: 0.03 },
		{ middle: -1.32, wide: 0.62, long: 0.56, bone: b.skirtL, out: 0.03 },
	];
	for (const { middle, wide, long, bone, out: push } of panels) {
		const side = push > 0;
		const at = (u: number, q: number, out = v(0, 0)) => {
			const a = middle + (q - 0.5) * 2 * wide * (1 - 0.12 * u);
			const y = 0.99 - long * u - (side ? 0 : 0.05 * bell(q - 0.5, 0.22) * u);
			const flare = 1.1 + push * 2 + 1.05 * u ** 1.1;
			around(0.96, a, flare, out);
			const fold =
				0.017 * u * sin((q - 0.5) * 21 + middle) +
				0.007 * u * sin(q * 43 + u * 3);
			out.x += fold * cos(a);
			out.z += fold * sin(a);
			out.y = y;
			return out;
		};
		s.patch(n(26), n(40), (q, u, out) => at(u, q, out), {
			color: (_, u) => silk(0.04 + 0.9 * u ** 1.5),
			pattern: surface.cloth,
			cells: [side ? 2 : 3, 1],
			gloss: 0.32,
			glow: (_, u) => 0.02 + 0.16 * bell(u - 1, 0.05),
			sway: (_, u) => 0.018 * u * u,
			bone: (_, u) => mix(b.hips, bone, u * 2.6),
		});
		if (!fine) continue;
		// Weighted hem.
		s.limb(
			Array.from({ length: 21 }, (_, i): Ring => {
				const p = at(1, i / 20);
				return [p.x, p.y, p.z, 0.0055];
			}),
			{ ...gilt, bone, sway: 0.018 },
			{ rows: 40, sides: 5, caps: [0, 0] },
		);
		// A knot of light on a cord closes the front and the back.
		if (side) continue;
		for (let k = 0; k < 4; k++) {
			const p = at(0.45 + 0.14 * k, 0.5);
			p.x += 0.006 * cos(middle);
			s.leaf(
				{
					base: p,
					along: v(0, -1, 0),
					face: v(cos(middle), 0, 0.001),
					length: 0.07,
					width: 0.019,
					fold: 0.3,
					rows: 5,
				},
				{ ...light, glow: 0.8, bone },
			);
		}
	}
}

/** A long cloak in three lengths, torn along the hem, below a folded scarf. */
function cloak({ s, b, fine, n }: Studio) {
	const chain = (u: number) => {
		const x = u * 2.75;
		return x < 0.12
			? b.chest
			: x < 1.15
				? mix(b.cape0, b.cape1, (x - 0.7) / 0.45)
				: mix(b.cape1, b.cape2, (x - 1.65) / 0.5);
	};
	const torn = (w: number) =>
		0.07 * hash(Math.floor(w * 17)) * abs(sin(w * 17 * PI)) ** 0.6 +
		0.05 * abs(sin(w * 7 + 1));
	s.patch(
		n(38),
		n(46),
		// Across the back first, then down, so that the hem gets the border.
		(w, u, out) => {
			const q = 2 * w - 1;
			const half = 0.165 + 0.19 * u ** 0.8;
			const long = 1.1 + torn(w);
			const pleat =
				(0.012 + 0.026 * u) * sin(q * 11 + 0.8 * sin(u * 4)) +
				0.007 * u * sin(q * 31);
			out.set(
				-0.118 -
					0.03 * sin(PI * Math.min(1, u * 1.4)) -
					0.17 * u +
					pleat +
					0.075 * q * q * (1 - 0.55 * u),
				1.475 - 0.012 * q * q - long * u,
				-q * half,
			);
		},
		{
			color: (w, u) => silk(0.12 + 0.86 * u + 0.06 * sin(w * 40)),
			pattern: surface.cloth,
			cells: [3, 1],
			gloss: 0.3,
			glow: (_, u) => 0.02 + 0.3 * u ** 8,
			sway: (_, u) => 0.03 * u * u,
			bone: (_, u) => chain(u),
		},
	);
	// Clasps and a chain hold the cloak.
	s.bound(b.chest, () => {
		for (const z of [1, -1])
			s.blob(v(0.066, 1.44, 0.118 * z), v(0.012, 0.022, 0.022), gilt, 7, 12);
		if (fine)
			for (let i = 0; i < 15; i++) {
				const q = (i / 14) * 2 - 1;
				s.blob(
					v(0.1 + 0.024 * (1 - q * q), 1.4 + 0.034 * q * q, 0.106 * q),
					v(0.006, 0.006, 0.0075),
					i % 2 ? gilt : light,
					4,
					7,
				);
			}
		// The scarf lies round the neck in two rolls.
		for (const [y, r, thick] of [
			[1.515, 0.082, 0.026],
			[1.545, 0.068, 0.021],
		])
			s.limb(
				Array.from({ length: 17 }, (_, i): Ring => {
					const a = (i / 16) * PI * 2;
					return [
						-0.012 + r * cos(a),
						y - 0.026 * cos(a) + 0.006 * sin(a * 3),
						r * 1.12 * sin(a),
						thick * (1 + 0.16 * sin(a * 5)),
					];
				}),
				{
					color: (_, w) => silk(0.25 + 0.6 * w),
					pattern: surface.cloth,
					cells: [5, 1],
					gloss: 0.3,
				},
				{ rows: n(40), sides: n(12), caps: [0, 0] },
			);
	});
}

/** One of the selves. The plain version is for afterimages, which are only seen in motion. */
export function warriorShape(fine: boolean) {
	const s = new Sculpt();
	const detail = fine ? 0.72 : 0.34;
	const studio: Studio = {
		s,
		b: warriorRig().index,
		fine,
		n: (count) => Math.max(2, Math.round(count * detail)),
	};
	torso(studio);
	head(studio);
	arms(studio);
	legs(studio);
	robe(studio);
	cloak(studio);
	return s.build();
}
export const selfShape = () => warriorShape(true);
export const echoShape = () => warriorShape(false);
