import { Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { beastEye } from "./beast-eye";
import { pair, type Sculpt } from "./sculpt";
import { ramp, spike, surface } from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
const jade = ramp(0x8c1408, 0xd8400f, 0xf0a02a);
const gold = ramp(0xc9780f, 0xffd25a, 0xfff2b0);
const mane = ramp(0x5e0505, 0xd0230a, 0xff8a1c, 0xffe27a);
const bone = ramp(0xb98a4a, 0xf6e2b0, 0xfffbe8);

/** A curved cone from `a` to `b`: a tooth, a claw or a spike. */
export function fang(
	s: Sculpt,
	a: Vector3,
	b: Vector3,
	radius: number,
	hook = v(0, 0),
	color = bone,
	glow = 0,
	pattern: number = color === bone ? surface.smooth : surface.horn,
) {
	const at = (u: number) =>
		a
			.clone()
			.lerp(b, u)
			.addScaledVector(hook, 4 * u * (1 - u));
	const [p, q, r] = [at(0), at(0.5), at(1)];
	s.limb(
		[
			[p.x, p.y, p.z, radius],
			[q.x, q.y, q.z, radius * 0.66],
			[r.x, r.y, r.z, radius * 0.04],
		],
		{ color, pattern, gloss: 0.9, glow },
		{ rows: 7, sides: 7, caps: [0, 0.04] },
	);
}

function antler(s: Sculpt) {
	const horn = {
		color: ramp(0x5a2c0c, 0xc98a35, 0xffe9a8),
		pattern: surface.horn,
		gloss: 0.75,
		glow: (u: number) => 0.22 * u * u,
	};
	const options = { rows: 20, sides: 9, caps: [0, 0.03] as const };
	// The main beam sweeps back and up in an S, with tines towards the brow and the back.
	s.limb(
		[
			[0.1, 0.36, 0.13, 0.062],
			[-0.06, 0.56, 0.21, 0.054],
			[-0.32, 0.72, 0.31, 0.047],
			[-0.6, 0.79, 0.36, 0.039],
			[-0.83, 0.96, 0.33, 0.029],
			[-0.95, 1.22, 0.27, 0.006],
		],
		horn,
		options,
	);
	const tines: [number, number, number, number, number, number, number][] = [
		[-0.02, 0.53, 0.19, 0.17, 0.85, 0.24, 0.036],
		[-0.33, 0.72, 0.31, -0.2, 1.08, 0.42, 0.034],
		[-0.6, 0.79, 0.36, -0.93, 0.72, 0.52, 0.029],
		[-0.76, 0.89, 0.34, -0.63, 1.2, 0.31, 0.024],
	];
	for (const [x, y, z, a, b, c, r] of tines)
		s.limb(
			[
				[x, y, z, r],
				[(x + a) / 2 + 0.035, (y + b) / 2 - 0.02, (z + c) / 2 + 0.02, r * 0.78],
				[a, b, c, r * 0.1],
			],
			horn,
			{ ...options, rows: 10, sides: 7 },
		);
	for (let i = 0; i < 9; i++) {
		// Burr at the root.
		const a = (i / 9) * Math.PI * 2;
		s.blob(
			v(0.1 + 0.055 * Math.cos(a), 0.355, 0.13 + 0.055 * Math.sin(a)),
			v(0.025, 0.028, 0.025),
			{ color: gold, pattern: surface.metal, gloss: 0.7 },
			4,
			6,
		);
	}
}

function hair(s: Sculpt, neck: number, head: number) {
	// Rings of locks frame the face, from the cheeks over the crown and down the throat.
	for (let ring = 0; ring < 6; ring++)
		for (let i = 0; i < 27; i++) {
			const k = ring * 27 + i;
			const a = ((i + 0.5 * (ring % 2)) / 27) * Math.PI * 2 + 0.2 * hash(k);
			const back = -0.03 - ring * 0.105;
			const [y, z] = [Math.cos(a), Math.sin(a)];
			const out = 0.31 + 0.05 * hash(k + 9);
			const long = (0.52 + 0.55 * hash(k + 31)) * (y > 0 ? 1.2 : 0.92);
			s.leaf(
				{
					base: v(back, 0.05 + y * out, z * out),
					along: v(-1.05 - 0.12 * ring, 0.62 * y + 0.1, 0.62 * z),
					face: v(0.35, y, z),
					length: long,
					width: 0.05 + 0.035 * hash(k + 3),
					bend: 0.3 * (hash(k + 5) - 0.72),
					curl: 0.55 * (hash(k + 6) - 0.5),
					fold: 0.45,
					rows: 9,
				},
				{
					color: (u) => mane(u * 0.86 + 0.14 * hash(k)),
					pattern: surface.hair,
					glow: (u) => 0.1 + 0.55 * u * u,
					sway: (u) => 0.1 * u * u,
					bone: ring < 3 ? head : neck,
					seed: hash(k + 2),
				},
			);
		}
}

function face(s: Sculpt) {
	const hide = { pattern: surface.scales, gloss: 0.55 };
	// Skull and snout. The lower side is flat: the palate.
	s.limb(
		[
			[-0.3, 0.02, 0, 0.27, 0.27],
			[-0.05, 0.1, 0, 0.31, 0.32],
			[0.2, 0.15, 0, 0.25, 0.29],
			[0.46, 0.1, 0, 0.17, 0.2],
			[0.72, 0.085, 0, 0.145, 0.165],
			[0.93, 0.1, 0, 0.15, 0.185],
			[1.08, 0.06, 0, 0.09, 0.13],
		],
		{
			...hide,
			color: (u, a) =>
				jade(0.25 + 0.5 * u + 0.35 * Math.cos(a * Math.PI * 2) ** 4),
			cells: [22, 17],
		},
		{
			rows: 44,
			sides: 30,
			caps: [0.1, 0.09],
			profile: (u, a) => {
				const low = Math.max(0, Math.cos(a));
				const ridge = Math.max(0, -Math.cos(a)) ** 14 * 0.16;
				return (1 - 0.62 * low ** 2) * (1 + ridge * (u < 0.75 ? 1 : 0));
			},
		},
	);
	// A ribbed bridge over the nose.
	for (let i = 0; i < 9; i++) {
		const x = 0.42 + i * 0.058;
		s.blob(
			v(x, 0.245 - 0.006 * i, 0),
			v(0.034, 0.03, 0.085 - 0.003 * i),
			{ color: gold, pattern: surface.metal, gloss: 0.7 },
			6,
			10,
		);
	}
	pair(s, () => {
		// Nostril with a rolled rim.
		s.blob(v(0.99, 0.17, 0.105), v(0.085, 0.068, 0.062), {
			...hide,
			color: 0xe2560f,
			cells: [4, 7],
		});
		s.blob(
			v(1.052, 0.185, 0.122),
			v(0.032, 0.028, 0.026),
			{ color: 0x2a0202, gloss: 0.9, glow: 0.5 },
			6,
			8,
		);
		s.limb(
			[
				[0.93, 0.235, 0.09, 0.012],
				[1.03, 0.25, 0.14, 0.024],
				[1.1, 0.19, 0.17, 0.022],
				[1.07, 0.13, 0.19, 0.015],
				[1.0, 0.14, 0.19, 0.008],
			],
			{ color: gold, gloss: 0.75, pattern: surface.metal },
			{ rows: 14, sides: 7 },
		);
		// Heavy brow over a burning eye.
		s.limb(
			[
				[0.4, 0.27, 0.12, 0.03],
				[0.27, 0.34, 0.2, 0.062],
				[0.1, 0.36, 0.265, 0.058],
				[-0.1, 0.4, 0.33, 0.034],
				[-0.26, 0.5, 0.38, 0.005],
			],
			{ ...hide, color: ramp(0xb7220a, 0xffa62a, 0xffe58a), cells: [11, 8] },
			{ rows: 20, sides: 10 },
		);
		for (let i = 0; i < 6; i++)
			s.leaf(
				{
					base: v(0.3 - i * 0.075, 0.37 + 0.008 * i, 0.2 + 0.022 * i),
					along: v(-0.75, 0.8, 0.34),
					face: v(0.6, 0.55, 0.2),
					length: 0.17 + 0.03 * i,
					width: 0.034,
					bend: -0.25,
					outline: spike,
					rows: 6,
				},
				{ color: mane, pattern: surface.hair, glow: 0.3, seed: i / 6 },
			);
		s.blob(
			v(0.235, 0.238, 0.196),
			v(0.088, 0.066, 0.058),
			{ color: 0x2a0503, gloss: 0.6 },
			10,
			14,
		);
		beastEye(s, {
			at: v(0.232, 0.24, 0.206),
			look: v(0.4, 0.04, 0.92),
			up: v(-0.12, 1, 0),
			radius: 0.068,
			color: 0xffb400,
			glow: 1.5,
			lid: { ...hide, color: 0xc7360c, cells: [3, 6] },
			slant: 0.28,
		});
		// Cheek plates and a fan of fins.
		s.blob(v(0.02, 0.0, 0.25), v(0.21, 0.19, 0.11), {
			...hide,
			color: 0xc7360c,
			cells: [7, 11],
		});
		for (let i = 0; i < 7; i++) {
			const a = -0.95 + i * 0.34;
			s.leaf(
				{
					base: v(-0.06, 0.03 + 0.1 * Math.sin(a), 0.3),
					along: v(-Math.cos(a), Math.sin(a) * 1.05, 0.6),
					face: v(0.5, 0.15, 1),
					length: 0.4 + 0.13 * Math.cos(a * 1.4),
					width: 0.062,
					bend: -0.22,
					fold: 0.7,
					outline: spike,
					rows: 8,
				},
				{
					color: ramp(0xa01708, 0xff7a18, 0xffe690),
					glow: (u) => 0.1 + 0.5 * u,
					gloss: 0.5,
					sway: (u) => 0.02 * u,
					seed: i / 7,
				},
			);
		}
		// Ears.
		s.leaf(
			{
				base: v(-0.13, 0.3, 0.27),
				along: v(-0.7, 0.42, 0.72),
				face: v(0.85, 0.2, 0.5),
				length: 0.42,
				width: 0.1,
				fold: -0.75,
				columns: 4,
				rows: 10,
			},
			{ color: ramp(0xb0280b, 0xffb552), pattern: surface.fur, gloss: 0.2 },
		);
		// Lip and upper teeth.
		s.limb(
			[
				[0.02, -0.03, 0.262, 0.022],
				[0.28, 0.015, 0.236, 0.024],
				[0.55, 0.005, 0.182, 0.021],
				[0.82, 0.0, 0.168, 0.023],
				[1.03, 0.005, 0.12, 0.024],
				[1.1, 0.01, 0.0, 0.024],
			],
			{ color: gold, gloss: 0.7, pattern: surface.metal },
			{ rows: 26, sides: 8, caps: [0.05, 0] },
		);
		for (let i = 0; i < 11; i++) {
			const x = 0.24 + i * 0.076;
			const big = i === 9 ? 2.5 : i === 5 ? 1.55 : 1;
			const z = i > 8 ? 0.15 - (i - 8) * 0.022 : 0.222 - 0.0085 * i;
			fang(
				s,
				v(x, 0.01, z),
				v(x + 0.012, -0.075 * big, z - 0.012),
				0.019 * Math.sqrt(big),
				v(0.008, 0),
			);
		}
	});
}

function jaw(s: Sculpt) {
	s.limb(
		[
			[-0.08, -0.06, 0, 0.12, 0.24],
			[0.15, -0.14, 0, 0.1, 0.22],
			[0.45, -0.15, 0, 0.075, 0.165],
			[0.75, -0.12, 0, 0.07, 0.145],
			[0.95, -0.085, 0, 0.055, 0.09],
		],
		{
			color: (u, a) =>
				jade(0.3 + 0.4 * u + 0.4 * Math.max(0, Math.cos(a * 6.283))),
			pattern: surface.scales,
			gloss: 0.5,
			cells: [14, 18],
		},
		{
			rows: 26,
			sides: 22,
			caps: [0.1, 0.12],
			// Hollow above for the tongue.
			profile: (_, a) => 1 - 0.8 * Math.max(0, -Math.cos(a)) ** 2,
		},
	);
	s.limb(
		[
			[0.0, -0.085, 0, 0.035, 0.08],
			[0.3, -0.07, 0, 0.032, 0.085],
			[0.6, -0.015, 0, 0.026, 0.07],
			[0.86, -0.03, 0, 0.018, 0.055],
			[1.02, 0.02, 0, 0.01, 0.03],
		],
		{
			color: ramp(0x6b0710, 0xe0322c, 0xff7a5c),
			pattern: surface.flesh,
			gloss: 0.9,
			glow: 0.12,
		},
		{ rows: 20, sides: 12 },
	);
	pair(s, () => {
		for (let i = 0; i < 9; i++) {
			const x = 0.28 + i * 0.076;
			const big = i === 7 ? 2.1 : 1;
			const z = i > 6 ? 0.112 - (i - 6) * 0.018 : 0.172 - 0.009 * i;
			fang(
				s,
				v(x, -0.1 + 0.004 * i, z),
				v(x + 0.014, -0.03 + 0.055 * (big - 1), z - 0.008),
				0.017 * Math.sqrt(big),
				v(0.01, 0),
			);
		}
		// Beard along the jaw.
		for (let i = 0; i < 17; i++)
			s.leaf(
				{
					base: v(0.02 + i * 0.054, -0.2 + 0.006 * i, 0.15 - 0.006 * i),
					along: v(-0.62 - 0.3 * hash(i), -0.9, 0.3 * hash(i + 4)),
					face: v(0.8, -0.5, 0.6),
					length: 0.26 + 0.2 * hash(i + 11) + (i > 13 ? 0.2 : 0),
					width: 0.036,
					bend: -0.35,
					curl: 0.4 * (hash(i + 8) - 0.5),
					fold: 0.5,
					rows: 8,
				},
				{
					color: mane,
					pattern: surface.hair,
					glow: (u) => 0.1 + 0.5 * u * u,
					sway: (u) => 0.06 * u * u,
					seed: hash(i),
				},
			);
	});
}

/** Head of the dragon with its origin where the skull meets the neck. It looks along +X. */
export function dragonHead(
	s: Sculpt,
	bones: { neck: number; head: number; jaw: number },
) {
	s.bound(bones.head, () => {
		face(s);
		pair(s, (side) => {
			antler(s);
			// A long whisker trails from each side of the snout.
			s.limb(
				[
					[0.93, 0.1, 0.14, 0.02],
					[1.16, 0.06, 0.4, 0.017],
					[1.08, -0.1, 0.78, 0.014],
					[0.6, -0.16, 1.08, 0.012],
					[0.0, -0.02, 1.1, 0.009],
					[-0.6, 0.12, 0.95, 0.007],
					[-1.2, 0.35, 1.0, 0.002],
				],
				{
					color: ramp(0xff9b24, 0xffd766, 0xfff6c4),
					glow: (u) => 0.4 + 0.7 * u,
					gloss: 0.5,
					sway: (u) => 0.2 * u * u,
					seed: side * 0.2 + 0.4,
				},
				{ rows: 46, sides: 6, caps: [0.01, 0.02] },
			);
		});
	});
	s.bound(bones.jaw, () => jaw(s));
	hair(s, bones.neck, bones.head);
}
