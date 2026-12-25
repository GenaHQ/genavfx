import { Matrix4, Vector3 } from "three";
import { hash } from "../ultimate-palette";
import type { Sculpt } from "./sculpt";
import { type Brush, type Ring, ramp, surface } from "./sculpt-brush";

export const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
const { abs, cos, min, sin, PI } = Math;
/** Sharp crests where the noise crosses its middle. */
const ridge = (n: number) => 1 - abs(2 * n - 1);
export type Ramp = ReturnType<typeof ramp>;

/** Smooth noise from 0 to 1, for terrain and weathering. */
export function grain(x: number, y: number, z = 0) {
	const i = Math.floor(x),
		j = Math.floor(y),
		k = Math.floor(z);
	const soft = (f: number) => f * f * (3 - 2 * f);
	const a = soft(x - i),
		b = soft(y - j),
		c = soft(z - k);
	const at = (p: number, q: number, r: number) =>
		hash((i + p) * 7.13 + (j + q) * 31.7 + (k + r) * 113.9);
	const mix = (p: number, q: number, f: number) => p + (q - p) * f;
	const face = (r: number) =>
		mix(mix(at(0, 0, r), at(1, 0, r), a), mix(at(0, 1, r), at(1, 1, r), a), b);
	return c === 0 ? face(0) : mix(face(0), face(1), c);
}

/** A block with sharp edges. The top may be narrower than the foot. */
export function box(
	s: Sculpt,
	at: Vector3,
	half: Vector3,
	brush: Brush,
	taper = 1,
) {
	const span = (n: number) => 2 * n - 1;
	const faces = [
		(a: number, b: number) => [1, a, b],
		(a: number, b: number) => [-1, b, a],
		(a: number, b: number) => [b, 1, a],
		(a: number, b: number) => [a, -1, b],
		(a: number, b: number) => [a, b, 1],
		(a: number, b: number) => [b, a, -1],
	];
	for (const face of faces)
		s.patch(
			1,
			1,
			(u, w, out) => {
				const [x, y, z] = face(span(u), span(w));
				const k = y > 0 ? taper : 1;
				out.set(
					at.x + x * half.x * k,
					at.y + y * half.y,
					at.z + z * half.z * k,
				);
			},
			brush,
		);
}

/** A hipped roof with a hollow slope and corners that turn up. */
function roof(
	s: Sculpt,
	at: Vector3,
	[wide, deep]: readonly [number, number],
	high: number,
	brush: Brush,
	soffit: Brush,
) {
	const edge = (w: number) => {
		const q = (w * 4 + 0.5) % 4;
		const side = Math.floor(q),
			f = 2 * (q - side) - 1;
		const [x, z] = [
			[1, f],
			[-f, 1],
			[-1, -f],
			[f, -1],
		][side];
		return { x, z, tip: Math.abs(f) ** 7 };
	};
	const slope = (u: number, w: number, out: Vector3) => {
		const { x, z, tip } = edge(w);
		const reach = 1 - u * 0.94 + 0.1 * tip * (1 - u) ** 3;
		out.set(
			at.x + x * wide * reach,
			at.y + high * u ** 1.55 + high * 0.55 * tip * (1 - u) ** 4,
			at.z + z * deep * reach,
		);
	};
	s.patch(7, 32, slope, { ...brush, cells: [7, 28] }, true);
	// The underside and the edge of the eaves in one strip.
	s.patch(
		2,
		32,
		(u, w, out) => {
			slope(u < 0.4 ? 0.42 : 0, w, out);
			if (u < 0.9) out.y = at.y - high * 0.14;
		},
		soffit,
		true,
	);
	s.limb(
		[
			[at.x, at.y + high * 0.86, at.z, wide * 0.05],
			[at.x, at.y + high * 1.04, at.z, wide * 0.09],
			[at.x, at.y + high * 1.2, at.z, wide * 0.035],
			[at.x, at.y + high * 1.6, at.z, wide * 0.004],
		],
		soffit,
		{ rows: 8, sides: 7, up: v(1, 0) },
	);
}

export interface House {
	roof: Ramp;
	wall: number;
	trim: number;
	/** Light in the windows. */
	lamp: number;
}

/** A hall of several floors on a terrace, each smaller than the one below. */
export function hall(
	s: Sculpt,
	at: Vector3,
	size: number,
	floors: number,
	{ roof: tiles, wall, trim, lamp }: House,
	columns = 3,
) {
	const wood: Brush = { color: trim, gloss: 0.5 };
	const plaster: Brush = { color: wall, pattern: surface.fur };
	let y = at.y;
	box(
		s,
		v(at.x, y + size * 0.05, at.z),
		v(size * 0.62, size * 0.05, size * 0.5),
		plaster,
		0.94,
	);
	y += size * 0.1;
	for (let k = 0; k < floors; k++) {
		const w = size * 0.46 * 0.76 ** k,
			d = size * 0.36 * 0.76 ** k,
			h = size * 0.3 * 0.86 ** k;
		box(s, v(at.x, y + h / 2, at.z), v(w * 0.8, h / 2, d * 0.78), plaster);
		// Lit doors and windows stand a little proud of the walls.
		for (const side of [1, -1])
			for (let i = 0; i < columns - 1; i++) {
				const x = ((i + 0.5) / (columns - 1) - 0.5) * 1.5 * w;
				box(
					s,
					v(at.x + x, y + h * 0.46, at.z + side * d * 0.79),
					v(w * 0.17, h * 0.3, d * 0.02),
					{ color: lamp, glow: 0.9 },
				);
			}
		for (let i = 0; i < columns; i++)
			for (const side of [1, -1]) {
				const x = at.x + (i / (columns - 1) - 0.5) * 1.84 * w;
				const z = at.z + side * d * 0.92;
				s.limb(
					[
						[x, y, z, w * 0.045],
						[x, y + h, z, w * 0.04],
					],
					wood,
					{ rows: 2, sides: 6, caps: [0, 0], up: v(1, 0) },
				);
			}
		const last = k === floors - 1;
		roof(
			s,
			v(at.x, y + h * 0.96, at.z),
			[w * 1.34, d * 1.4],
			h * (last ? 0.95 : 0.62),
			{
				color: (u) => tiles(0.85 - 0.6 * u),
				pattern: surface.scales,
				gloss: 0.7,
			},
			wood,
		);
		y += h * 1.36;
	}
}

export interface Land {
	/** Colours from the lowest to the highest ground, and of the rock below. */
	ground: Ramp;
	rock: Ramp;
	/** Height of the ground at a place on the island, which has a radius of 1. */
	height: (x: number, z: number) => number;
	top?: Partial<Brush>;
	below?: Partial<Brush>;
	seed: number;
}

/** A piece of a world torn out of the ground, with its roots of rock hanging below. */
export function island(s: Sculpt, land: Land) {
	const { ground, rock, height, seed } = land;
	const shore = (a: number) =>
		0.9 +
		0.2 * (grain(3 * cos(a) + seed, 3 * sin(a) + 9) - 0.5) +
		0.1 * (grain(9 * cos(a) + seed, 9 * sin(a) + 3) - 0.5);
	const floor = (x: number, z: number) => -0.16 + height(x, z);
	const place = (u: number, w: number) => {
		const a = w * 2 * PI,
			r = shore(a) * (1 - u) ** 0.8;
		return [r * cos(a), r * sin(a)] as const;
	};
	s.patch(
		26,
		64,
		(u, w, out) => {
			const [x, z] = place(u, w);
			out.set(x, floor(x, z) - 0.04 * (1 - u) ** 12, z);
		},
		{
			color: (u, w) => {
				const [x, z] = place(u, w);
				return ground(
					0.16 + 1.25 * height(x, z) + 0.34 * (grain(x * 8, z * 8, seed) - 0.4),
				);
			},
			pattern: surface.fur,
			cells: [3, 3],
			gloss: 0.15,
			seed: hash(seed),
			...land.top,
		},
		true,
	);
	// The underside narrows in steps. Ridges run down it.
	s.patch(
		22,
		64,
		(u, w, out) => {
			const a = w * 2 * PI;
			const cliff = grain(4 * cos(a) + seed, 4 * sin(a), u * 3);
			const crag = grain(11 * cos(a), 11 * sin(a) + seed, u * 7);
			const r =
				shore(a) *
				u ** 0.55 *
				(1 - min(1, 2.2 * (1 - u)) * (0.4 * cliff + 0.34 * ridge(crag)));
			const x = r * cos(a),
				z = r * sin(a);
			const y = -0.2 - 0.9 * (1 - u) ** 1.2 * (0.66 + 0.6 * cliff);
			out.set(x, u > 0.999 ? floor(x, z) - 0.04 : y, z);
		},
		{
			color: (u, w) =>
				rock(0.8 * u + 0.4 * (grain(w * 40, u * 14, seed) - 0.4)),
			pattern: surface.fur,
			cells: [2, 4],
			gloss: 0.25,
			seed: hash(seed + 1),
			...land.below,
		},
		true,
	);
	for (let i = 0; i < 7; i++) {
		const a = i * 2.4 + seed,
			r = 0.2 + 0.5 * hash(i + seed);
		const [x, z] = [r * cos(a), r * sin(a)];
		s.limb(
			[
				[x, -0.32, z, 0.13],
				[x * 0.96, -0.6, z * 0.96, 0.075],
				[x * 0.9, -0.78 - 0.3 * hash(i + 3 + seed), z * 0.9, 0.004],
			],
			{
				color: (u) => rock(0.7 - 0.6 * u),
				pattern: surface.fur,
				...land.below,
			},
			{
				rows: 6,
				sides: 7,
				up: v(1, 0),
				profile: (u, b) => 1 + 0.2 * sin(3 * b + 9 * u),
			},
		);
	}
	return floor;
}

/** A trunk that forks again and again. Returns the ends of the thinnest twigs. */
export function tree(
	s: Sculpt,
	at: Vector3,
	along: Vector3,
	long: number,
	thick: number,
	forks: number,
	bark: Brush,
	seed: number,
	ends: Vector3[] = [],
): Vector3[] {
	const bend = v(hash(seed) - 0.5, 0.15, hash(seed + 1) - 0.5).multiplyScalar(
		long * 0.55,
	);
	const tip = at.clone().addScaledVector(along, long);
	const middle = at.clone().lerp(tip, 0.5).add(bend);
	const girth = forks ? [1, 0.78, 0.62] : [1, 0.6, 0.08];
	s.limb(
		[at, middle, tip].map(
			({ x, y, z }, i): Ring => [x, y, z, thick * girth[i]],
		),
		bark,
		{ rows: 5, sides: forks > 1 ? 8 : 5, caps: [0, 0], up: v(0.2, 0.1, 1) },
	);
	if (!forks) ends.push(tip);
	else
		for (let i = 0; i < 3; i++) {
			const a = seed * 5 + i * 2.1;
			const next = along
				.clone()
				.add(v(0.85 * cos(a), 0.25 * hash(seed + i), 0.85 * sin(a)))
				.normalize();
			tree(
				s,
				i ? middle.clone().lerp(tip, 0.4 * i) : tip,
				next,
				long * (0.62 + 0.2 * hash(seed + i * 3)),
				thick * 0.56,
				forks - 1,
				bark,
				seed * 1.7 + i + 1,
				ends,
			);
		}
	return ends;
}

/** A bent spike of rock, horn or bone. */
export function thorn(
	s: Sculpt,
	line: readonly Vector3[],
	thick: number,
	brush: Brush,
	rows = 14,
	sides = 9,
) {
	s.limb(
		line.map(
			({ x, y, z }, i): Ring => [
				x,
				y,
				z,
				thick * Math.max(0.04, (1 - i / (line.length - 1)) ** 0.8),
			],
		),
		brush,
		{ rows, sides, caps: [0, 0.03], up: v(0.13, 0.2, 1) },
	);
}

/** A conifer of stacked skirts. */
export function pine(s: Sculpt, at: Vector3, size: number, seed: number) {
	for (let k = 0; k < 3; k++) {
		const y = at.y + size * (0.12 + 0.34 * k);
		const r = size * (0.36 - 0.09 * k);
		s.patch(
			2,
			9,
			(u, w, out) => {
				const a = w * 2 * PI;
				const rag = 1 + 0.2 * cos(a * 4.5 + seed + k);
				out.set(
					at.x + r * (1 - u) * rag * cos(a),
					y + size * 0.52 * u - size * 0.05 * (1 - u) * rag,
					at.z + r * (1 - u) * rag * sin(a),
				);
			},
			{
				color: (u) => needles(0.2 + 0.6 * (1 - u) + 0.2 * hash(seed)),
				pattern: surface.hair,
				cells: [1, 3],
				gloss: 0.08,
				seed: hash(seed + k),
			},
			true,
		);
	}
}
const needles = ramp(0x0c2b18, 0x2c6b34, 0x7cb45a);

/** Flames that stand on the ground. */
export function blaze(
	s: Sculpt,
	at: Vector3,
	size: number,
	count: number,
	color: Ramp,
	seed: number,
) {
	for (let i = 0; i < count; i++) {
		const a = i * 2.4 + seed;
		s.leaf(
			{
				base: at.clone().add(v(size * 0.22 * cos(a), 0, size * 0.22 * sin(a))),
				along: v(0.35 * cos(a), 1, 0.35 * sin(a)),
				face: v(sin(a), 0, cos(a)),
				length: size * (0.6 + 0.6 * hash(i + seed)),
				width: size * 0.24,
				bend: 0.2,
				rows: 8,
				columns: 4,
			},
			{
				color,
				pattern: surface.flame,
				glow: 0.7,
				sway: (u) => 0.05 * u * u,
				seed: hash(i + seed),
			},
		);
	}
}

/** One sign of a script nobody reads any more, about 1 high in the plane across +Z. */
export function rune(s: Sculpt, seed: number, brush: Brush, depth = 0.1) {
	const bar = (x: number, y: number, long: number, lean: number) => {
		s.placed(new Matrix4().makeRotationZ(lean).setPosition(x, y, 0), () =>
			box(s, v(0, 0), v(long / 2, 0.055, depth), brush),
		);
	};
	const h = (k: number) => hash(seed * 13 + k);
	bar(0, 0.42 - 0.1 * h(1), 0.5 + 0.4 * h(2), 0.12 * (h(3) - 0.5));
	bar(0.24 * (h(4) - 0.5), 0, 0.8, PI / 2);
	bar(0, 0.05 - 0.2 * h(5), 0.42 + 0.4 * h(6), 0.1);
	bar(-0.24, -0.27, 0.42, h(7) > 0.5 ? 0.95 : PI / 2);
	bar(0.25, -0.26, 0.42, h(8) > 0.5 ? -0.95 : PI / 2);
	if (h(9) > 0.45) bar(0.02, -0.46, 0.7, 0);
	if (h(10) > 0.5) bar(-0.36, 0.22, 0.3, 1.1);
	if (h(11) > 0.6) bar(0.38, 0.2, 0.3, -1.1);
}
