import { Matrix4 } from "three";
import { hash } from "../ultimate-palette";
import { aim, type Sculpt } from "./sculpt";
import { type Brush, type Ring, ramp, surface } from "./sculpt-brush";
import {
	blaze,
	box,
	grain,
	island,
	pine,
	thorn,
	tree,
	v,
} from "./six-realms-wheel-parts";

const { abs, cos, sin, PI, max } = Math;
const flip = new Matrix4().makeScale(-1, 1, 1);
/** Build a part that faces +Z on the right, and again on the left. */
function twice(s: Sculpt, build: (side: 1 | -1) => void) {
	build(1);
	s.placed(flip, () => build(-1));
}

const ivory: Brush = {
	color: ramp(0x8a734c, 0xe9d8ae, 0xfff8e2)(0.6).getHex(),
	pattern: surface.fur,
	gloss: 0.45,
};
const old = ramp(0x6b5432, 0xd9c495, 0xfff4d6);

/** The skull of a horned beast. It faces +Z and is about 0.6 long. */
function skull(s: Sculpt) {
	const bone = (from: number, to: number): Brush => ({
		...ivory,
		color: (u, w) =>
			old(from + (to - from) * u + 0.3 * (grain(u * 9, w * 11, from) - 0.5)),
	});
	// The dome narrows behind the eyes and swells over them.
	s.blob(
		v(0, 0.23, -0.1),
		v(0.165, 0.145, 0.2),
		bone(0.8, 0.45),
		18,
		28,
		(d) =>
			1 -
			0.2 * Math.exp(-((d.z - 0.1) ** 2) * 18) * Math.abs(d.x) ** 2 +
			0.13 * Math.exp(-((d.z - 0.62) ** 2) * 14) * max(0, d.y) +
			0.05 * Math.exp(-(d.x ** 2) * 60) * max(0, d.y),
	);
	s.limb(
		[
			[0, 0.2, 0, 0.115, 0.125],
			[0, 0.17, 0.12, 0.09, 0.088],
			[0, 0.13, 0.27, 0.066, 0.075],
			[0, 0.1, 0.4, 0.05, 0.068],
		],
		bone(0.5, 0.8),
		{
			rows: 18,
			sides: 20,
			profile: (u, a) => 1 + 0.1 * cos(a * 2) * u + 0.05 * sin(u * 26),
		},
	);
	// Hollows of the nose and of both eyes. A light still burns in the eyes.
	const dark: Brush = { color: 0x0c0805, gloss: 0.1 };
	s.blob(v(0, 0.135, 0.38), v(0.034, 0.03, 0.05), dark, 8, 10);
	twice(s, (side) => {
		s.blob(v(0.095, 0.215, 0.055), v(0.05, 0.044, 0.05), dark, 9, 12);
		s.blob(
			v(0.105, 0.213, 0.088),
			v(0.017, 0.017, 0.017),
			{ color: 0xc8ff5a, glow: 2.2 },
			6,
			8,
		);
		// The arch of the cheek.
		s.limb(
			[
				[0.13, 0.17, 0.12, 0.018],
				[0.175, 0.15, 0.03, 0.022],
				[0.17, 0.17, -0.08, 0.02],
				[0.12, 0.2, -0.16, 0.016],
			],
			bone(0.6, 0.4),
			{ rows: 12, sides: 8 },
		);
		for (let i = 0; i < 7; i++) {
			const u = i / 6;
			const long = i === 1 ? 0.17 : 0.05 + 0.02 * hash(i);
			const [x, z] = [0.056 + 0.03 * (1 - u), 0.4 - 0.27 * u];
			thorn(
				s,
				[
					v(x, 0.085, z),
					v(x + 0.012, 0.085 - long * 0.5, z + 0.012),
					v(x + 0.004, 0.085 - long, z - 0.02),
				],
				i === 1 ? 0.022 : 0.014,
				{ color: old(0.95).getHex(), gloss: 0.8 },
				6,
				7,
			);
		}
		// Horns sweep out, forward and up, and frame what floats above the skull.
		s.limb(
			[
				[0.12, 0.3, -0.08, 0.072],
				[0.3, 0.33, -0.12, 0.068],
				[0.5, 0.42, -0.06, 0.058],
				[0.61, 0.62, 0.02, 0.043],
				[0.57, 0.84, 0.07, 0.026],
				[0.44, 0.98, 0.1, 0.003],
			],
			{
				color: (u) => horn(1 - u),
				pattern: surface.horn,
				gloss: 0.6,
				glow: (u) => 0.25 * u ** 4,
				seed: side,
			},
			{
				rows: 40,
				sides: 12,
				caps: [0, 0.03],
				profile: (u) => 1 + 0.09 * sin(u * 82) * (1 - u),
			},
		);
		thorn(
			s,
			[v(0.11, 0.33, -0.02), v(0.17, 0.44, 0.02), v(0.16, 0.56, 0.1)],
			0.034,
			{ color: (u) => horn(0.9 - u), pattern: surface.horn, gloss: 0.6 },
			10,
			8,
		);
		// The lower jaw has dropped open.
		s.limb(
			[
				[0.13, 0.12, -0.09, 0.03],
				[0.115, 0.025, 0.02, 0.034],
				[0.075, 0, 0.24, 0.026],
				[0, 0.005, 0.37, 0.028],
			],
			bone(0.4, 0.7),
			{ rows: 14, sides: 9 },
		);
		for (let i = 0; i < 5; i++)
			thorn(
				s,
				[
					v(0.05 + 0.013 * i, 0.02, 0.32 - 0.05 * i),
					v(0.054 + 0.013 * i, 0.085 - 0.007 * i, 0.32 - 0.05 * i),
				],
				0.012,
				{ color: old(0.95).getHex(), gloss: 0.8 },
				4,
				6,
			);
	});
}
const horn = ramp(0xd8c08a, 0x6d5233, 0x2a1c12);

/** A jungle grows over the bones of giants. */
export function beasts(s: Sculpt) {
	const floor = island(s, {
		ground: ramp(0x24401a, 0x4f7f2a, 0x9aa94a),
		rock: ramp(0x231a10, 0x5a4326, 0x7b8a3c),
		height: (x, z) =>
			0.24 * max(0, -z - 0.1) + 0.09 * grain(x * 4 + 5, z * 4) - 0.02,
		seed: 31,
	});
	s.placed(new Matrix4().makeTranslation(0, floor(0, 0.38) + 0.02, 0.34), () =>
		skull(s),
	);
	for (let i = 0; i < 40; i++) {
		const a = PI + (i / 39) * PI * 1.24 - 0.12 * PI;
		const r = 0.5 + 0.4 * hash(i + 2);
		const x = r * cos(a),
			z = r * sin(a);
		pine(s, v(x, floor(x, z), z), 0.24 + 0.24 * hash(i + 5), i);
	}
	const bark: Brush = { color: 0x4a3420, pattern: surface.horn, gloss: 0.2 };
	for (const [i, [x, z, long]] of [
		[-0.52, -0.42, 0.36],
		[0.46, -0.5, 0.4],
		[-0.02, -0.72, 0.34],
	].entries()) {
		const ends = tree(
			s,
			v(x, floor(x, z) - 0.03, z),
			v(-0.1 * x, 1, 0.1),
			long,
			0.05,
			1,
			bark,
			i + 3,
		);
		// Crowns of leaves in round masses.
		for (const [k, p] of ends.entries())
			s.blob(
				p,
				v(0.17, 0.12, 0.17).multiplyScalar(0.8 + 0.5 * hash(k + i)),
				{
					color: (u) => leaf(1 - u),
					pattern: surface.fur,
					cells: [3, 2],
					gloss: 0.12,
					sway: 0.006,
					seed: hash(k),
				},
				14,
				20,
				(d) => 0.8 + 0.42 * grain(d.x * 4 + k, d.y * 4, d.z * 4 + 9),
			);
	}
	// Ribs as tall as trees stand on the left, tusks on the right.
	for (let i = 0; i < 5; i++) {
		const z = 0.3 - 0.17 * i;
		const tall = 0.5 + 0.1 * sin(i * 0.8);
		twice(s, () =>
			thorn(
				s,
				[
					v(-0.8, floor(-0.8, z) - 0.05, z),
					v(-0.92, floor(-0.8, z) + tall * 0.5, z - 0.03),
					v(-0.8, floor(-0.8, z) + tall * 0.9, z - 0.04),
					v(-0.64, floor(-0.8, z) + tall, z - 0.04),
				],
				0.03,
				{ ...ivory, color: (u) => old(0.4 + 0.5 * u) },
				14,
				8,
			),
		);
	}
}
const leaf = ramp(0x16361a, 0x3f7d2a, 0xa6d15a);

/** A starved hand that grasps, with nothing but skin over its bones. It is about 1 long in +X. */
function claw(s: Sculpt, seed: number) {
	const sinew = (from: number): Brush => ({
		color: (u, w) =>
			skin(from + 0.45 * u + 0.4 * (grain(u * 7, w * 6, seed) - 0.5)),
		pattern: surface.flesh,
		gloss: 0.2,
	});
	s.blob(v(0.2, 0, 0), v(0.27, 0.05, 0.16), sinew(0.25), 9, 14);
	for (let f = 0; f < 5; f++) {
		const thumb = f === 4;
		const z = thumb ? 0.13 : (f - 1.5) * 0.1;
		const long = thumb ? 0.72 : [0.88, 1, 0.96, 0.78][f];
		const grip = 0.75 + 0.6 * hash(seed * 5 + f);
		const at = (x: number, y: number, out: number) =>
			v(long * x, y * grip, z * out + (thumb ? 0.16 * x : 0));
		const joints = [
			at(0, 0, 0.45),
			at(0.46, -0.07, 1.2),
			at(0.78, 0.05, 1.7),
			at(0.88, 0.25, 1.95),
			at(0.72, 0.42, 1.9),
		];
		const thick = [0.045, 0.056, 0.045, 0.037, 0.004];
		s.limb(
			joints.map((q, n): Ring => [q.x, q.y, q.z, thick[n]]),
			{
				...sinew(0.35),
				// Long nails, black at the root.
				color: (u, w) =>
					u > 0.86
						? old(0.2 + 5 * (u - 0.86))
						: skin(
								0.35 + 0.5 * u + 0.4 * (grain(u * 9, w * 5, seed + f) - 0.5),
							),
			},
			{
				rows: 24,
				sides: 8,
				caps: [0, 0.02],
				up: v(0, 0.1, 1),
				// Knuckles stand out where the flesh has gone.
				profile: (u) => 0.6 + 0.48 * abs(cos(u * 4 * PI)) ** 3,
			},
		);
	}
	for (const side of [1, -1])
		s.limb(
			[
				[-0.74, 0, 0.05 * side, 0.05],
				[-0.4, 0.015, 0.045 * side, 0.034],
				[-0.08, 0, 0.05 * side, 0.052],
				[0.06, 0, 0.05 * side, 0.03],
			],
			sinew(0.2),
			{ rows: 10, sides: 8, caps: [0, 0] },
		);
}

/** Dead woods where the starving reach out of the ground. */
export function ghosts(s: Sculpt) {
	const floor = island(s, {
		ground: ramp(0x1b1524, 0x4a3c56, 0x8b7d92),
		rock: ramp(0x120e1a, 0x352a45, 0x5f4f74),
		height: (x, z) =>
			0.2 * max(0, -z) + 0.1 * grain(x * 3 + 8, z * 3 + 2) - 0.03,
		seed: 41,
	});
	const bark: Brush = {
		color: (u) => dead(0.3 + 0.5 * u),
		pattern: surface.horn,
		gloss: 0.15,
	};
	for (const [i, [x, z, long, thick]] of [
		[-0.56, -0.38, 0.42, 0.075],
		[0.6, -0.42, 0.38, 0.066],
		[0.06, -0.74, 0.4, 0.06],
	].entries()) {
		tree(
			s,
			v(x, floor(x, z) - 0.04, z),
			v(-0.25 * x, 1, 0.12),
			long,
			thick,
			3,
			bark,
			i + 1.3,
		);
		for (let k = 0; k < 6; k++) {
			const a = k * 1.05 + i;
			thorn(
				s,
				[
					v(x + 0.02 * cos(a), floor(x, z) + 0.1, z + 0.02 * sin(a)),
					v(x + 0.12 * cos(a), floor(x, z) + 0.02, z + 0.12 * sin(a)),
					v(x + 0.24 * cos(a), floor(x, z) - 0.05, z + 0.24 * sin(a)),
				],
				thick * 0.5,
				bark,
				7,
				6,
			);
		}
	}
	// Starved arms claw at the light.
	const arms = [
		[-0.36, 0.5, 0.5],
		[0.04, 0.72, 0.42],
		[0.42, 0.46, 0.54],
		[0.72, 0.12, 0.4],
		[-0.76, 0.14, 0.44],
		[-0.06, 0.3, 0.3],
	] as const;
	for (const [i, [x, z, size]] of arms.entries()) {
		const reach = v(-0.55 * x + 0.12, 1, -0.4 * z);
		s.placed(
			aim(v(x, floor(x, z) + size * 0.42, z), reach, v(-x, 0.2, 1), size),
			() => {
				claw(s, i);
				// Torn wrappings hang from the wrist.
				for (let k = 0; k < 5; k++)
					s.leaf(
						{
							base: v(-0.3, 0.03 * cos(k), 0.07 * sin(k * 1.4)),
							along: v(-0.8, 0.4 * cos(k * 1.7), 0.8 * sin(k * 1.4)),
							face: v(0.2, 1, 0),
							length: 0.34 + 0.2 * hash(k + i),
							width: 0.03,
							bend: -0.3,
							rows: 5,
						},
						{ color: 0x6f6480, pattern: surface.hair, sway: 0.02 },
					);
			},
		);
	}
	for (let i = 0; i < 9; i++) {
		const a = 0.35 + i * 0.7;
		const r = 0.56 + 0.3 * hash(i + 1);
		const [x, z] = [r * cos(a), r * sin(a)];
		s.placed(
			aim(
				v(x, floor(x, z) + 0.05, z),
				v(1, 0.2 * (hash(i) - 0.5), 0),
				v(0.35 * (hash(i + 3) - 0.5), 1, 0.3 * (hash(i + 4) - 0.5)),
			),
			() =>
				box(
					s,
					v(0, 0.02),
					v(0.045, 0.09, 0.016),
					{ color: 0x7e788c, pattern: surface.fur },
					0.82,
				),
		);
	}
	for (const [i, [x, z]] of [
		[-0.55, 0.16],
		[0.5, 0.02],
		[0.2, 0.62],
		[-0.3, -0.1],
		[0.78, -0.2],
	].entries())
		blaze(s, v(x, floor(x, z) + 0.1, z), 0.13, 6, spirit, i * 3);
}
const dead = ramp(0x1a141c, 0x5b4d58, 0xa4959c);
const skin = ramp(0x1c1716, 0x75685a, 0xcdbd9c);
const spirit = ramp(0x5a2cff, 0xb06bff, 0xf0d4ff);

/** Spires of black glass over seas of fire. */
export function hell(s: Sculpt) {
	const melt: Partial<Brush> = {
		color: 0x8a3a18,
		pattern: surface.vein,
		glow: 1.1,
		gloss: 0.5,
	};
	const floor = island(s, {
		ground: ramp(0x1a0806, 0x3c130a, 0x7a2a10),
		rock: ramp(0x100505, 0x30100a, 0x5a2010),
		height: (x, z) =>
			0.12 * max(0, -z) + 0.15 * grain(x * 4 + 1, z * 4 + 7) - 0.05,
		top: melt,
		below: melt,
		seed: 51,
	});
	const glass: Brush = {
		color: (u) => obsidian(0.1 + 0.55 * (1 - u)),
		pattern: surface.horn,
		gloss: 0.85,
		glow: (u) => 0.9 * (1 - u) ** 6,
	};
	for (let i = 0; i < 22; i++) {
		const a = PI + (i / 21) * PI * 1.44 - 0.22 * PI;
		const r = 0.54 + 0.36 * hash(i + 3);
		const x = r * cos(a),
			z = r * sin(a);
		const tall = (z < 0 ? 0.52 : 0.28) + 0.62 * hash(i + 6) * (z < 0 ? 1 : 0.4);
		const y = floor(x, z) - 0.05;
		const hook = 0.16 * (hash(i + 9) - 0.5);
		s.limb(
			[
				[x, y, z, 0.105],
				[x * 1.02 + hook * 0.2, y + tall * 0.32, z, 0.062],
				[x * 1.0 + hook, y + tall * 0.7, z, 0.034],
				[x * 0.86 + hook * 0.4, y + tall, z * 0.92, 0.002],
			],
			glass,
			{
				rows: 16,
				sides: 9,
				caps: [0, 0.03],
				up: v(1, 0, 0.1),
				// Broad facets, as glass breaks.
				profile: (u, b) => 1 + 0.2 * cos(5 * b + i) + 0.12 * sin(u * 23 + i),
			},
		);
		for (let k = 0; k < 3; k++) {
			const up = 0.25 + 0.2 * k;
			const b = a + (k - 1) * 1.7;
			thorn(
				s,
				[
					v(x + hook * up, y + tall * up, z),
					v(
						x + hook * up + 0.1 * cos(b),
						y + tall * up + 0.07,
						z + 0.1 * sin(b),
					),
					v(
						x + hook * up + 0.14 * cos(b),
						y + tall * up + 0.19,
						z + 0.14 * sin(b),
					),
				],
				0.022,
				glass,
				6,
				5,
			);
		}
	}
	// A cauldron boils over in front.
	const at = v(0.02, floor(0.02, 0.56) + 0.06, 0.56);
	const iron: Brush = { color: 0x3b3536, pattern: surface.metal, gloss: 0.5 };
	s.limb(
		[
			[at.x, at.y - 0.06, at.z, 0.07],
			[at.x, at.y + 0.02, at.z, 0.155],
			[at.x, at.y + 0.13, at.z, 0.15],
			[at.x, at.y + 0.17, at.z, 0.172],
			[at.x, at.y + 0.175, at.z, 0.14],
		],
		iron,
		{ rows: 14, sides: 24, caps: [0, 0], up: v(1, 0) },
	);
	s.blob(
		v(at.x, at.y + 0.155, at.z),
		v(0.145, 0.03, 0.145),
		{ color: 0xff8a1c, glow: 1.5, pattern: surface.flesh },
		6,
		16,
	);
	for (let i = 0; i < 3; i++) {
		const a = i * 2.1 + 0.5;
		thorn(
			s,
			[
				v(at.x + 0.12 * cos(a), at.y + 0.02, at.z + 0.12 * sin(a)),
				v(at.x + 0.2 * cos(a), at.y - 0.03, at.z + 0.2 * sin(a)),
				v(at.x + 0.18 * cos(a), at.y - 0.12, at.z + 0.18 * sin(a)),
			],
			0.028,
			iron,
			6,
			7,
		);
	}
	blaze(s, v(at.x, at.y - 0.04, at.z), 0.2, 9, fire, 2);
	for (let i = 0; i < 9; i++) {
		const a = i * 2.4;
		const r = 0.4 + 0.42 * hash(i);
		const [x, z] = [r * cos(a), r * sin(a)];
		blaze(s, v(x, floor(x, z), z), 0.17 + 0.13 * hash(i + 4), 6, fire, i * 7);
	}
}
const obsidian = ramp(0x07050a, 0x221a28, 0x5c4656);
const fire = ramp(0xff2404, 0xff7a14, 0xffd76a);
