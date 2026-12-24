import { dragonLoop, patina, weathered } from "./bell-of-ages-dragon";
import {
	bosses,
	chase,
	cord,
	frame,
	girth,
	on,
	ranges,
	seam,
	sky,
	stand,
	trigrams,
} from "./bell-of-ages-relief";
import { Sculpt } from "./sculpt";
import { type Brush, type Ring, ramp, surface } from "./sculpt-brush";
import { grain, rune, v } from "./six-realms-wheel-parts";

const { abs, cos, exp, max, sin, PI } = Math;
const tau = 2 * PI;

/** Bones of the pieces into which the bell can come apart. */
export const pieces = {
	crown: 0,
	shoulder: 1,
	waist: 2,
	lip: 3,
	lower: 4,
	upper: 12,
	clapper: 20,
} as const;
export const panels = 8;
export const boneCount = 21;
/** Thickness of the metal. */
const wall = 0.055;

interface Piece {
	from: number;
	to: number;
	/** Angles of the sides. A piece without them runs all the way round. */
	sides?: readonly [number, number];
	rows: number;
	columns: number;
	relief?: (a: number, y: number) => number;
	/** Shape of the lower edge. */
	hem?: (a: number) => number;
}

/** A piece of the wall with its outside, its dark inside and its broken edges. */
function cast(s: Sculpt, piece: Piece) {
	const { from, to, sides, rows, columns, relief = () => 0, hem } = piece;
	const [a0, a1] = sides ?? [0, tau];
	const closed = !sides;
	const angle = (w: number) => a0 + (a1 - a0) * w;
	const height = (u: number, a: number) =>
		from + (to - from) * u + (hem ? hem(a) * (1 - u) ** 2 : 0);
	const outside: Brush = {
		color: (u, w) => {
			const a = angle(w),
				y = height(u, a);
			// Rain has washed green streaks down the wall. Raised parts are rubbed bright.
			const streak = grain(a * 9, y * 1.6, 4);
			const stain = grain(a * 3, y * 5, 9);
			return patina(
				0.55 +
					14 * relief(a, y) -
					0.62 * max(0, streak - 0.46) -
					0.5 * max(0, stain - 0.5),
			);
		},
		pattern: surface.metal,
		gloss: 0.5,
	};
	s.patch(
		rows,
		columns,
		(u, w, out) => {
			const a = angle(w),
				y = height(u, a);
			const r = girth(max(0, y)) + relief(a, y);
			out.set(r * cos(a), y, r * sin(a));
		},
		outside,
		closed,
	);
	const soot: Brush = {
		color: (u, w) => inner(0.3 + 0.5 * u + 0.5 * (grain(u * 7, w * 9) - 0.5)),
		pattern: surface.metal,
		gloss: 0.35,
		glow: 0.05,
	};
	s.patch(
		max(2, rows >> 2),
		closed ? 48 : max(3, columns >> 2),
		(u, w, out) => {
			const a = angle(w),
				y = height(1 - u, a);
			const r = girth(max(0, y)) - wall;
			out.set(r * cos(a), y, r * sin(a));
		},
		soot,
		closed,
	);
	const broken: Brush = { ...weathered(1, 2, 0.8), glow: 0.12 };
	for (const top of [0, 1])
		s.patch(
			1,
			closed ? 96 : max(6, columns >> 1),
			(u, w, out) => {
				const a = angle(w),
					y = height(top, a);
				const r = girth(max(0, y)) - wall * (top ? u : 1 - u);
				out.set(r * cos(a), y, r * sin(a));
			},
			broken,
			closed,
		);
	if (sides)
		for (const end of [0, 1])
			s.patch(
				8,
				1,
				(u, w, out) => {
					const a = angle(end),
						y = height(u, a);
					const r = girth(y) - wall * (end ? w : 1 - w);
					out.set(r * cos(a), y, r * sin(a));
				},
				broken,
			);
}
const inner = ramp(0x14110d, 0x3c2c1a, 0x6f5430);

/** The bell stands on its mouth at the origin, about 1.7 high. */
export function bellShape() {
	const s = new Sculpt();
	const wide = tau / panels;
	s.bound(pieces.lip, () => {
		cast(s, {
			from: 0,
			to: seam.lip,
			rows: 14,
			columns: 224,
			// The mouth has eight lobes, and strokes and years have worn it.
			hem: (a) => 0.034 * (0.5 - 0.5 * cos(8 * a)) + 0.012 * grain(a * 14, 2),
			relief: (a, y) =>
				0.012 * exp(-(((y - 0.025) / 0.018) ** 2)) +
				0.006 * exp(-(((y - 0.045) / 0.01) ** 2)) * (0.5 + 0.5 * sin(a * 64)),
		});
		trigrams(s);
		cord(s, seam.lip, 0.016, 1, 60);
	});
	s.bound(pieces.waist, () => {
		cast(s, {
			from: seam.low,
			to: seam.high,
			rows: 10,
			columns: 160,
			relief: (a, y) => 0.003 * sin(a * 40 + 6 * sin(y * 60)),
		});
		cord(s, seam.low, 0.014, 2);
		cord(s, seam.high, 0.014, 3);
		chase(s);
	});
	s.bound(pieces.shoulder, () => {
		cast(s, { from: seam.shoulder, to: seam.crown, rows: 8, columns: 120 });
		cord(s, seam.shoulder, 0.015, 4, 60);
		// Petals lie on the shoulder like tiles.
		for (let i = 0; i < 32; i++) {
			const a = (i / 32) * tau;
			for (const outer of [1, 0]) {
				const b = a + (outer ? 0 : PI / 32);
				s.leaf(
					{
						base: on(b, seam.crown + 0.012 * outer, 0.004 + 0.008 * outer),
						along: on(b, seam.shoulder + 0.02, 0.012).sub(
							on(b, seam.crown, 0.006),
						),
						face: v(cos(b), 0.35, sin(b)),
						length: outer ? 0.112 : 0.1,
						width: 0.043,
						bend: 0.08,
						fold: -0.5,
						rows: 6,
						columns: 4,
					},
					weathered(outer ? 0.92 : 0.6, i % 7, 0.7),
				);
			}
		}
	});
	for (let i = 0; i < panels; i++) {
		const a = (i + 0.5) * wide;
		const sides = [a - wide / 2, a + wide / 2] as const;
		s.bound(pieces.lower + i, () => {
			cast(s, {
				from: seam.lip,
				to: seam.low,
				sides,
				rows: i % 2 ? 42 : 20,
				columns: i % 2 ? 46 : 22,
				relief: (b, y) =>
					i % 2
						? ranges((b - a) / wide, (y - seam.lip) / (seam.low - seam.lip), i)
						: 0.004 * (grain(b * 30, y * 34) - 0.5),
			});
			frame(s, a, wide, seam.lip, seam.low);
			if (i % 2) sky(s, a, i);
			// Columns of an inscription.
			else
				for (let c = 0; c < 4; c++)
					for (let r = 0; r < 5; r++)
						s.placed(
							stand(a + (1.5 - c) * wide * 0.2, 0.385 - r * 0.05, 0.043, 0.001),
							() =>
								rune(
									s,
									i * 31 + c * 7 + r,
									{
										color: 0xe9b75c,
										pattern: surface.metal,
										gloss: 0.7,
										glow: 0.3,
									},
									0.14,
								),
						);
		});
		s.bound(pieces.upper + i, () => {
			cast(s, {
				from: seam.high,
				to: seam.shoulder,
				sides,
				rows: 20,
				columns: 22,
				relief: (b, y) => 0.005 * (grain(b * 26, y * 30, 5) - 0.5),
			});
			frame(s, a, wide, seam.high, seam.shoulder);
			bosses(s, a, wide);
		});
	}
	s.bound(pieces.crown, () => {
		cast(s, {
			from: seam.crown,
			to: 1.225,
			rows: 14,
			columns: 120,
			relief: (a, y) =>
				0.008 * max(0, cos(16 * a)) * exp(-(((y - 1.13) / 0.04) ** 2)),
		});
		cord(s, seam.crown, 0.017, 5);
		cord(s, 1.17, 0.012, 6);
		dragonLoop(s, 1.17, 0.44);
	});
	// The clapper hangs from a ring inside the crown.
	s.bound(pieces.clapper, () => {
		s.limb(
			[
				[0, 1.12, 0, 0.03],
				[0, 0.8, 0, 0.024],
				[0, 0.42, 0, 0.034],
				[0, 0.3, 0, 0.05],
			],
			weathered(0.7, 8),
			{ rows: 16, sides: 12, up: v(1, 0) },
		);
		s.blob(
			v(0, 0.2, 0),
			v(0.15, 0.17, 0.15),
			weathered(0.85, 9, 0.75),
			16,
			24,
			(d) => 1 + 0.07 * cos(8 * Math.atan2(d.z, d.x)) * (1 - abs(d.y)),
		);
		s.limb(
			[
				[0, 0.06, 0, 0.05],
				[0, 0, 0, 0.03],
				[0, -0.08, 0, 0.004],
			],
			weathered(0.95, 3, 0.8),
			{ rows: 8, sides: 12, up: v(1, 0) },
		);
		s.limb(
			Array.from({ length: 13 }, (_, i): Ring => {
				const a = (i / 12) * tau;
				return [0.155 * cos(a), 0.2, 0.155 * sin(a), 0.018];
			}),
			weathered(1, 1, 0.8),
			{ rows: 28, sides: 7, caps: [0, 0], up: v(0, 1) },
		);
	});
	return s.build();
}
