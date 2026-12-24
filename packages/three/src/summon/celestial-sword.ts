import { Vector3 } from "three";
import { hash } from "../ultimate-palette";
import type { Sculpt } from "./sculpt";
import { type Brush, ramp, spike, surface } from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
const steel = ramp(0x5f8fc6, 0xb7d6f4, 0xffffff);
const gold = ramp(0x8a5312, 0xffc850, 0xfff0b4);

export interface SwordOptions {
	/** Engraving, wrapped grip, wings on the guard and a tassel. */
	fine: boolean;
	/** Colour of the light in the fuller. */
	light?: number;
}

/** A straight sword along +X, one unit from pommel to tip. The guard is at the origin. */
export function celestialSword(
	s: Sculpt,
	{ fine, light = 0x7fd4ff }: SwordOptions,
) {
	const long = 0.76;
	const width = (u: number) =>
		0.031 * (1 - 0.22 * u) * Math.min(1, (1 - u) / 0.12) ** 0.8;
	const metal: Brush = {
		color: (_, w) => steel(0.1 + 0.75 * w ** 3),
		pattern: surface.steel,
		cells: [1, 1],
		gloss: 0.95,
		glow: (_, w) => (fine ? 0.04 : 0.02) + 0.35 * w ** 6,
	};
	// Four ground faces keep the ridge and the edges sharp.
	for (const [y, z] of [
		[1, 1],
		[1, -1],
		[-1, 1],
		[-1, -1],
	]) {
		const [rows, columns] = fine ? [26, 5] : [5, 1];
		s.patch(
			rows,
			columns,
			(u, w, out) => {
				const wide = width(u);
				const fuller = fine && u < 0.8 ? 0.0035 * (1 - w) ** 6 : 0;
				out.set(
					long * u,
					y * (0.0105 * (1 - 0.35 * u) * (1 - w) * (wide / 0.031) - fuller),
					z * wide * w,
				);
			},
			metal,
		);
	}
	if (fine) {
		// Seven seals glow in the fuller of either face.
		for (const face of [1, -1])
			for (let i = 0; i < 7; i++) {
				const x = 0.1 + i * 0.075;
				for (let k = 0; k < 5; k++) {
					const a = Math.floor(hash(i * 7 + k) * 4) * (Math.PI / 4);
					const [c, d] = [Math.cos(a), Math.sin(a)];
					const [cx, cz] = [
						x + 0.021 * (hash(i * 3 + k) - 0.5),
						0.016 * (hash(i * 5 + k + 2) - 0.5),
					];
					s.limb(
						[-1, 1].map((e) => [
							cx + e * 0.009 * c,
							face * 0.0115,
							cz + e * 0.007 * d,
							0.0015,
						]),
						{ color: light, glow: 2 },
						{ rows: 2, sides: 4, caps: [0, 0] },
					);
				}
			}
	}
	// Guard.
	const gilt = {
		color: gold,
		pattern: surface.metal,
		gloss: 0.8,
		glow: 0.05,
	} as const;
	if (fine) {
		s.limb(
			[
				[-0.03, 0, 0, 0.02, 0.026],
				[0, 0, 0, 0.026, 0.042],
				[0.035, 0, 0, 0.015, 0.03],
			],
			gilt,
			{ rows: 12, sides: 18 },
		);
		for (const side of [1, -1])
			for (let k = 0; k < 5; k++)
				s.leaf(
					{
						base: v(-0.012 + 0.004 * k, 0, side * 0.026),
						along: v(0.18 + 0.32 * k, 0, side * (1 - 0.13 * k)),
						face: v(0, 1, 0),
						length: 0.108 - 0.014 * k,
						width: 0.0125,
						curl: side * (0.16 + 0.06 * k),
						outline: spike,
						rows: 7,
						columns: 3,
					},
					gilt,
				);
		for (const face of [1, -1])
			s.blob(
				v(0.002, face * 0.024, 0),
				v(0.012, 0.008, 0.012),
				{ color: light, glow: 1.6, gloss: 1 },
				8,
				12,
			);
	} else
		s.limb(
			[
				[0.02, 0, -0.085, 0.004, 0.006],
				[0, 0, 0, 0.013, 0.02],
				[0.02, 0, 0.085, 0.004, 0.006],
			],
			gilt,
			{ rows: 4, sides: 5, caps: [0, 0], up: v(0, 1, 0) },
		);
	// Grip and pommel.
	s.limb(
		[
			[-0.02, 0, 0, 0.0115, 0.0135],
			[-0.1, 0, 0, 0.0135, 0.0155],
			[-0.19, 0, 0, 0.0115, 0.0135],
		],
		{ color: fine ? 0x9c2030 : 0x6d2430, pattern: surface.hair, gloss: 0.4 },
		{
			rows: fine ? 50 : 2,
			sides: fine ? 16 : 5,
			caps: [0, 0],
			profile: fine
				? (u, a) => 1 + 0.1 * Math.abs(Math.sin(u * 32 + a)) ** 0.5
				: undefined,
		},
	);
	s.blob(
		v(-0.21, 0, 0),
		v(0.026, 0.017, 0.022),
		gilt,
		fine ? 10 : 4,
		fine ? 14 : 5,
	);
	if (!fine) return;
	s.blob(
		v(-0.236, 0, 0),
		v(0.009, 0.009, 0.009),
		{ color: light, glow: 1.4 },
		6,
		8,
	);
	for (let i = 0; i < 16; i++) {
		const a = i * 2.4;
		s.leaf(
			{
				base: v(-0.24, 0, 0),
				along: v(-1, 0.16 * Math.cos(a), 0.16 * Math.sin(a)),
				face: v(0, Math.sin(a), Math.cos(a)),
				length: 0.17 + 0.05 * hash(i),
				width: 0.006,
				bend: 0.12,
				rows: 7,
			},
			{
				color: ramp(0xb01c30, 0xff6a5a),
				pattern: surface.hair,
				sway: (u) => 0.02 * u * u,
				seed: hash(i),
			},
		);
	}
}
