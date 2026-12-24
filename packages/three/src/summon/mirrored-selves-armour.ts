import { Matrix4 } from "three";
import { hash } from "../ultimate-palette";
import {
	around,
	bell,
	gilt,
	light,
	mix,
	night,
	plate,
	type Studio,
	silk,
	trunkRings,
	v,
} from "./mirrored-selves-form";
import { pair } from "./sculpt";
import { type Brush, type Ring, ramp, surface } from "./sculpt-brush";

const { PI, sin, cos, abs } = Math;

/** A rim that follows a line round the trunk. */
function rim(
	{ s, n }: Studio,
	line: (u: number) => readonly [y: number, a: number, out: number],
	thick: number,
	brush: Brush = gilt,
	rows = 40,
) {
	const points = n(rows / 2) + 1;
	s.limb(
		Array.from({ length: points }, (_, i): Ring => {
			const p = around(...line(i / (points - 1)));
			return [p.x, p.y, p.z, thick];
		}),
		brush,
		{ rows: n(rows), sides: n(6) + 1, caps: [0, 0] },
	);
}

/** Round mirror over the heart, in a frame of petals. */
function heartMirror({ s, fine, n }: Studio, size: number) {
	const ring = (r: number, thick: number, brush: Brush) =>
		s.limb(
			Array.from({ length: 13 }, (_, i): Ring => {
				const a = (i / 12) * PI * 2;
				return [0.012, r * cos(a), r * sin(a), thick];
			}),
			brush,
			{ rows: n(40), sides: n(6) + 1, caps: [0, 0], up: v(1, 0, 0) },
		);
	s.patch(
		n(8),
		n(32),
		(u, w, out) => {
			const a = w * PI * 2;
			const r = size * u;
			out.set(0.012 + 0.014 * (1 - u * u), -r * cos(a), r * sin(a));
		},
		{
			color: (u) => ramp(0xffffff, 0xcfeaff, 0x86b8e6)(u),
			gloss: 1,
			glow: (u) => 0.55 - 0.3 * u,
		},
		true,
	);
	ring(size, 0.008, gilt);
	if (!fine) return;
	ring(size * 0.72, 0.0022, light);
	for (let i = 0; i < 16; i++) {
		const a = (i / 16) * PI * 2;
		s.leaf(
			{
				base: v(0.008, size * cos(a), size * sin(a)),
				along: v(0.05, cos(a), sin(a)),
				face: v(1, 0, 0),
				length: size * 0.42,
				width: size * 0.17,
				fold: 0.5,
				rows: 5,
				columns: 2,
			},
			gilt,
		);
	}
}

export function torso(studio: Studio) {
	const { s, b, fine, n } = studio;
	s.limb(
		trunkRings,
		{
			color: (u) => night(u),
			pattern: surface.cloth,
			cells: [5, 0.85],
			gloss: 0.25,
			bone: (u) => (u < 0.5 ? mix(b.hips, b.chest, (u - 0.2) / 0.2) : b.chest),
		},
		{ rows: n(22), sides: n(26), caps: [0, 0], up: v(1, 0, 0) },
	);
	s.bound(b.chest, () => {
		// Cuirass: a keel, two chest plates and three folds over the belly.
		s.patch(
			n(44),
			n(46),
			(u, w, out) => {
				const a = w * PI * 2;
				const y = 1.075 + 0.375 * u;
				const front = Math.min(abs(a), abs(a - PI * 2));
				const back = abs(a - PI);
				let r = 1.13 + 0.03 * bell(u - 1, 0.1);
				r += 0.1 * bell(y - 1.325, 0.06) * bell(front - 0.5, 0.36);
				r -= 0.035 * bell(y - 1.265, 0.016) * bell(front, 0.8);
				r += 0.045 * bell(front, 0.05) * bell(y - 1.22, 0.16);
				r += 0.06 * bell(y - 1.36, 0.08) * bell(back - 0.45, 0.3);
				if (y < 1.25)
					r += 0.045 * abs(sin(((y - 1.075) / 0.175) * PI * 3)) ** 0.6;
				out.copy(around(y, a, r));
				// The neckline dips in front.
				out.y -= 0.035 * u ** 6 * bell(front, 0.6);
			},
			plate,
			true,
		);
		rim(studio, (u) => [1.078, u * PI * 2, 1.17], 0.0085);
		for (const y of [1.137, 1.195])
			rim(studio, (u) => [y, u * PI * 2, 1.142], 0.0032);
		// Scrolls of gold run over each side of the chest.
		if (fine)
			pair(s, () => {
				for (const [y, a, turn] of [
					[1.36, 0.62, 1],
					[1.31, 0.98, -1],
					[1.36, 2.5, 1],
				])
					s.limb(
						Array.from({ length: 11 }, (_, k): Ring => {
							const u = k / 10;
							const t = turn * u * 5.4;
							const r = 0.042 * (1 - 0.72 * u);
							const p = around(
								y + r * sin(t),
								a + (r * cos(t)) / 0.15,
								1.205 + 0.03 * bell(a - 0.6, 0.3),
							);
							return [p.x, p.y, p.z, 0.0042 * (1.1 - 0.6 * u)];
						}),
						gilt,
						{ rows: 26, sides: 5, caps: [0.05, 0.05] },
					);
			});
		s.placed(new Matrix4().makeTranslation(0.142, 1.27, 0), () =>
			heartMirror(studio, 0.052),
		);
		s.placed(new Matrix4().makeRotationY(PI).setPosition(-0.128, 1.3, 0), () =>
			heartMirror(studio, 0.068),
		);
		// Gorget of three plates.
		for (let k = 0; k < 3; k++) {
			const low = 1.432 + 0.03 * k;
			s.patch(
				n(5),
				n(36),
				(u, w, out) => {
					const a = w * PI * 2;
					const wide = 0.135 - 0.028 * k - 0.024 * u ** 0.7;
					out.set(
						-0.006 + wide * 0.76 * cos(a) + 0.012 * cos(a) * (1 - u),
						low + 0.05 * u - 0.03 * bell(cos(a) - 1, 0.7) * (1 - 0.3 * k),
						wide * sin(a),
					);
				},
				plate,
				true,
			);
			s.limb(
				Array.from({ length: 17 }, (_, i): Ring => {
					const a = (i / 16) * PI * 2;
					const wide = 0.136 - 0.028 * k;
					return [
						-0.006 + wide * 0.85 * cos(a),
						low - 0.03 * bell(cos(a) - 1, 0.7) * (1 - 0.3 * k),
						wide * sin(a),
						0.0036,
					];
				}),
				gilt,
				{ rows: n(36), sides: 5, caps: [0, 0] },
			);
		}
	});
	belt(studio);
	tassets(studio);
}

function belt(studio: Studio) {
	const { s, b, fine, n } = studio;
	s.bound(b.hips, () => {
		rim(
			studio,
			(u) => [1.035, u * PI * 2, 1.12],
			0.026,
			{
				color: (_, w) => night(w),
				pattern: surface.cloth,
				cells: [10, 1],
				gloss: 0.3,
			},
			48,
		);
		rim(studio, (u) => [1.062, u * PI * 2, 1.2], 0.006);
		rim(studio, (u) => [1.008, u * PI * 2, 1.2], 0.006);
		s.blob(
			v(0.122, 1.035, 0),
			v(0.018, 0.04, 0.052),
			gilt,
			n(10),
			n(18),
			(d) => 0.9 + 0.12 * cos(Math.atan2(d.y, d.z) * 8),
		);
		s.blob(v(0.136, 1.035, 0), v(0.012, 0.019, 0.026), light, 8, 12);
		// Knotted sash with two long tails.
		for (const [z, long, lean] of [
			[0.075, 0.5, 0.05],
			[0.1, 0.4, 0.16],
		])
			s.patch(
				n(26),
				n(5),
				(u, w, out) => {
					const half = 0.012 + 0.024 * u ** 0.5;
					out.set(
						0.116 + 0.06 * u + 0.012 * sin(u * 8 + w * 2),
						1.03 - long * u,
						z + lean * u + (w - 0.5) * 2 * half + 0.01 * sin(u * 7),
					);
				},
				{
					color: (u) => silk(0.3 + 0.7 * u),
					pattern: surface.cloth,
					cells: [1, 1],
					gloss: 0.35,
					sway: (u) => 0.02 * u,
					bone: (u) => mix(b.hips, b.skirtF, u * 3),
				},
			);
		if (fine)
			for (let i = 0; i < 18; i++) {
				const a = 0.35 + (i / 17) * (PI * 2 - 0.7);
				s.blob(
					around(1.035, a, 1.33),
					v(0.0085, 0.0085, 0.0085),
					i % 3 ? gilt : light,
					5,
					8,
				);
			}
	});
}

/** Hanging plates over the thighs. Every row overlaps the next one. */
function tassets({ s, b, fine, n }: Studio) {
	pair(s, (side) => {
		const thigh = side > 0 ? b.thighR : b.thighL;
		for (const [from, to, rows] of [
			[0.2, 1.42, 5],
			[1.62, 2.72, 4],
		])
			for (let k = 0; k < rows; k++) {
				const cells = 6;
				const edge = (w: number) =>
					0.008 * abs(sin(w * cells * PI)) ** 0.45 - 0.004;
				const at = (u: number, w: number, out = v(0, 0)) => {
					const y = 1.0 - 0.062 * (k + 1.22 * u);
					const a = from + (to - from) * w;
					const flare = 1.2 + 0.085 * (k + 1.5 * u) + 0.03 * bell(w - 0.5, 0.4);
					around(Math.max(0.9, y), a, flare, out);
					out.y = y - 0.012 * u * bell(w - 0.5, 0.35);
					const push = edge(w) + 0.012 * u;
					out.x += push * cos(a);
					out.z += push * sin(a);
					return out;
				};
				const bone = mix(b.hips, thigh, 0.16 * k + 0.04);
				s.patch(
					n(28),
					n(4),
					// Along the row first, then down, which faces outwards.
					(w, u, out) => at(u, w, out),
					{
						...plate,
						color: (w, u) =>
							ramp(
								0x7f9cb8,
								0xc4d8ea,
								0xf7fbff,
							)(0.25 + 0.4 * u + 0.35 * hash(Math.floor(w * cells) + k * 9)),
						bone,
					},
				);
				s.limb(
					Array.from({ length: 13 }, (_, i): Ring => {
						const p = at(1, i / 12);
						return [p.x, p.y, p.z, 0.0042];
					}),
					{ ...gilt, bone },
					{ rows: n(28), sides: 5, caps: [0.02, 0.02] },
				);
				if (fine)
					for (let i = 0; i < cells; i++) {
						const p = at(0.62, (i + 0.5) / cells);
						s.blob(
							p,
							v(0.0055, 0.0055, 0.0055),
							{ ...(k % 2 ? gilt : light), bone },
							4,
							6,
						);
					}
			}
	});
}
