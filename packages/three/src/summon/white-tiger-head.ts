import { Color, Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { fang } from "./imperial-dragon-head";
import { type Flank, type Muscle, muscleMesh } from "./muscle-field";
import { type Hide, pair, type Sculpt } from "./sculpt";
import { ramp, surface } from "./sculpt-brush";
import type { TigerBones } from "./white-tiger-body";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
/** The middle of the skull. Everything on the head is measured from here. */
const skull = v(1.31, 1.55);
type Point = readonly [number, number, number];
const on = ([x, y, z]: Point): Point => [x + skull.x, y + skull.y, z];
const near = (x: number, y: number, z = 0) => v(x + skull.x, y + skull.y, z);

const fluff = ramp(0x9fb0cf, 0xf2f7ff, 0xffffff);
const ivory = ramp(0xd9c49a, 0xfff6de, 0xffffff);

/** A smooth tooth. */
const tooth = (
	s: Sculpt,
	from: Vector3,
	to: Vector3,
	radius: number,
	hook = v(0, 0),
) => fang(s, from, to, radius, hook, ivory, 0, surface.smooth);

/** Two muscles, one on each side. */
const both = (build: (side: 1 | -1) => Muscle): Muscle[] => [
	build(1),
	build(-1),
];

function upper(bone: number): Muscle[] {
	const fur = { bone, comb: [-1, 0.25, 0], fur: 0.032 } as const;
	const cheek = { ...fur, comb: [-1, -0.5, 0], fur: 0.075 } as const;
	const soft = { ...fur, comb: [-0.6, -0.5, 0], fur: 0.014 } as const;
	return [
		{ ...fur, at: on([-0.04, 0.05, 0]), radii: [0.25, 0.215, 0.235] },
		// Broad cheekbones make the face round from the front.
		...both((s) => ({
			...cheek,
			at: on([0, -0.055, 0.155 * s]),
			radii: [0.17, 0.165, 0.115],
			blend: 0.1,
		})),
		...both((s) => ({
			...fur,
			fur: 0.022,
			at: on([0.135, 0.118, 0.1 * s]),
			radii: [0.085, 0.05, 0.075],
			pitch: -0.35,
			blend: 0.07,
		})),
		// A wide, short bridge with a clear step below the forehead.
		{
			...soft,
			from: [...on([0.11, 0.075, 0]), 0.1] as const,
			to: [...on([0.34, 0.0, 0]), 0.072] as const,
			wide: 1.2,
			blend: 0.07,
		},
		{
			...soft,
			at: on([0.24, -0.055, 0]),
			radii: [0.16, 0.105, 0.145],
			blend: 0.07,
		},
		...both((s) => ({
			...soft,
			at: on([0.335, -0.082, 0.066 * s]),
			radii: [0.093, 0.077, 0.079],
			blend: 0.028,
		})),
		// Cups of the ears.
		...both((s) => ({
			...fur,
			comb: [-0.2, 1, 0.3 * s],
			fur: 0.03,
			at: on([-0.1, 0.236, 0.178 * s]),
			radii: [0.05, 0.088, 0.08],
			pitch: 0.25,
			blend: 0.045,
		})),
		...both((s) => ({
			...fur,
			comb: [0.3, 1, 0],
			fur: 0.03,
			carve: true,
			at: on([-0.052, 0.26, 0.187 * s]),
			radii: [0.048, 0.064, 0.054],
			pitch: 0.25,
			blend: 0.014,
		})),
		// Eye sockets, nostril groove and the roof of the mouth.
		...both((s) => ({
			...soft,
			carve: true,
			at: on([0.226, 0.055, 0.118 * s]),
			radii: [0.05, 0.034, 0.045],
			pitch: 0.2,
			blend: 0.03,
		})),
		// Heavy lids. The upper one falls towards the nose, which makes the stare fierce.
		...both((s) => ({
			...soft,
			fur: 0.006,
			from: [...on([0.247, 0.066, 0.078 * s]), 0.017] as const,
			to: [...on([0.165, 0.099, 0.158 * s]), 0.02] as const,
			blend: 0.02,
		})),
		...both((s) => ({
			...soft,
			fur: 0.006,
			from: [...on([0.246, 0.03, 0.083 * s]), 0.013] as const,
			to: [...on([0.168, 0.045, 0.156 * s]), 0.015] as const,
			blend: 0.016,
		})),
		{
			...soft,
			carve: true,
			from: [...on([0.45, -0.05, 0]), 0.012] as const,
			to: [...on([0.42, -0.17, 0]), 0.012] as const,
			blend: 0.012,
		},
		{
			...soft,
			carve: true,
			at: on([0.19, -0.2, 0]),
			radii: [0.225, 0.075, 0.105],
			blend: 0.02,
		},
	];
}

function lower(bone: number): Muscle[] {
	const fur = { bone, comb: [-1, -0.5, 0], fur: 0.03 } as const;
	return [
		...both((s) => ({
			...fur,
			from: [...on([-0.06, -0.14, 0.12 * s]), 0.056] as const,
			to: [...on([0.26, -0.196, 0.042 * s]), 0.04] as const,
			blend: 0.06,
		})),
		{ ...fur, at: on([0.13, -0.22, 0]), radii: [0.17, 0.034, 0.075] },
		// The chin is square and stands well forward.
		{
			...fur,
			fur: 0.03,
			at: on([0.312, -0.2, 0]),
			radii: [0.056, 0.045, 0.06],
			blend: 0.05,
		},
		{
			...fur,
			carve: true,
			at: on([0.17, -0.148, 0]),
			radii: [0.2, 0.036, 0.07],
			blend: 0.02,
		},
	];
}

const white = new Color(0xffffff),
	grey = new Color(0xccd8ea),
	black = new Color(0x05060c),
	flesh = new Color(0x7d1f2f),
	petal = new Color(0xe9b7bd),
	blaze = new Color(0x7fd4ff),
	paint = new Color();
const smooth = (a: number, b: number, x: number) => {
	const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
/** 1 on a line of the given half-width, 0 beside it. */
const line = (distance: number, width: number) =>
	1 - smooth(width * 0.7, width * 1.3, Math.abs(distance));

/** The sign for "king", three bars and a stem, seen from the front and above. */
function crown(along: number, z: number) {
	let mark = 0;
	for (const [at, reach] of [
		[0.0, 0.062],
		[0.052, 0.05],
		[0.104, 0.074],
	])
		mark = Math.max(
			mark,
			line(along - at - 1.2 * z * z, 0.0105) *
				(1 - smooth(reach * 0.9, reach, Math.abs(z))),
		);
	return Math.max(
		mark,
		line(z, 0.0095) *
			smooth(-0.01, 0, along) *
			(1 - smooth(0.104, 0.114, along)),
	);
}

/** Black bars of a tiger's face, on white fur. */
function markings(x: number, y: number, z: number) {
	const side = Math.abs(z);
	let bars = 0;
	const bar = (value: number) => {
		bars = Math.max(bars, value);
	};
	// Lids, and the dark corner that runs to the nose.
	const eye = Math.hypot((x - 0.226) * 0.9, (y - 0.056) * 1.5, side - 0.118);
	bar(1 - smooth(0.054, 0.068, eye));
	// Lips.
	if (x > 0.02 && side < 0.16) bar(1 - smooth(0.005, 0.014, y + 0.142));
	bar(
		line(side - 0.075 + 0.35 * (0.05 - y), 0.012) *
			smooth(-0.025, 0.0, y) *
			(1 - smooth(0.045, 0.06, y)) *
			smooth(0.17, 0.2, x),
	);
	// Arches above the brows.
	const arch = Math.hypot(y - 0.03, (side - 0.12) * 1.15);
	const above = smooth(0.1, 0.13, y) * smooth(0.055, 0.085, side);
	for (const [r, w] of [
		[0.146, 0.015],
		[0.2, 0.014],
	])
		bar(line(arch - r, w) * above * (1 - smooth(0.2, 0.24, side)));
	// Curved bars across the cheeks, behind the white of the muzzle.
	const back = Math.hypot(x - 0.24, (y - 0.03) * 0.8);
	const low = 1 - smooth(0.02, 0.07, y);
	for (const [r, w] of [
		[0.172, 0.017],
		[0.24, 0.022],
		[0.315, 0.026],
	])
		bar(
			line(back - r + 0.02 * Math.sin(y * 40), w) *
				low *
				smooth(0.12, 0.17, side) *
				smooth(-0.24, -0.17, y),
		);
	// Backs of the ears, with a white spot.
	if (y > 0.2 && side > 0.09 && x < -0.075)
		bar(1 - line(Math.hypot(y - 0.262, side - 0.186), 0.024));
	// Rows of whisker spots.
	if (x > 0.27 && side > 0.05)
		for (const row of [-0.062, -0.085, -0.108])
			bar(
				0.75 *
					line(y - row, 0.005) *
					line(((x * 28 + row * 60) % 1) - 0.5, 0.2) *
					smooth(0.27, 0.3, x),
			);
	return bars;
}

function face({ position, normal, fur, hollow }: Flank): Hide {
	const [x, y, z] = [position.x - skull.x, position.y - skull.y, position.z];
	const side = Math.abs(z);
	paint.copy(white).lerp(grey, 0.6 * smooth(0.1, 0.25, y));
	let glow = 0;
	const mouth = hollow && y < -0.1;
	const lid = Math.hypot(x - 0.215, y - 0.06, side - 0.118) < 0.068;
	const ear = hollow && y > 0.18;
	const mark = x > -0.12 ? crown(0.235 - x - 0.25 * (y - 0.2), z) : 0;
	const forehead = y > 0.14 && normal.y + normal.x > 0.7 && side < 0.09;
	if (mouth) paint.copy(flesh);
	else if (ear) paint.copy(petal);
	else paint.lerp(black, markings(x, y, z));
	if (forehead) {
		paint.lerp(blaze, mark);
		glow = 1.5 * mark;
	}
	return {
		color: paint,
		pattern: surface.fur,
		side: 0.5,
		glow,
		gloss: mouth ? 0.8 : 0.2,
		fur: mouth || lid ? 0 : ear ? 0.04 : forehead ? 0.016 : fur,
	};
}

function chin({ position, hollow, fur }: Flank): Hide {
	const y = position.y - skull.y;
	const mouth = hollow || y > -0.158;
	paint.copy(mouth ? flesh : white);
	return {
		color: paint,
		pattern: surface.fur,
		side: 0.5,
		gloss: mouth ? 0.8 : 0.2,
		fur: mouth ? 0 : fur,
	};
}

function features(s: Sculpt, bone: number) {
	s.bound(bone, () => {
		// A broad nose with nostrils.
		s.patch(
			12,
			18,
			(u, w, out) => {
				const [a, b] = [2 * w - 1, u];
				const half = 0.05 * (1 - 0.62 * b ** 1.6);
				const dome = Math.sqrt(Math.max(0, 1 - a * a));
				out.copy(
					near(
						0.415 + 0.02 * dome - 0.016 * b,
						-0.002 - 0.058 * b + 0.012 * dome * (1 - b),
						half * a,
					),
				);
			},
			{ color: 0xd9657a, pattern: surface.flesh, gloss: 0.75 },
		);
		pair(s, () => {
			s.blob(
				near(0.424, -0.022, 0.025),
				v(0.01, 0.008, 0.013),
				{ color: 0x16060a, gloss: 0.6 },
				8,
				10,
			);
			// The eye looks forward from under the brow.
			const eye = near(0.188, 0.056, 0.11);
			const gaze = v(0.88, 0.04, 0.46).normalize();
			const across = new Vector3().crossVectors(v(0, 1, 0), gaze).normalize();
			const up = new Vector3().crossVectors(gaze, across);
			s.blob(
				eye,
				v(0.041, 0.041, 0.041),
				{ color: 0x0a0c14, gloss: 1 },
				14,
				18,
			);
			s.patch(
				14,
				20,
				(u, w, out) => {
					const [r, a] = [u * 0.82, w * Math.PI * 2];
					const rise = Math.sqrt(1 - r * r);
					out
						.copy(eye)
						.addScaledVector(across, 0.0425 * r * Math.cos(a))
						.addScaledVector(up, 0.0425 * r * Math.sin(a))
						.addScaledVector(gaze, 0.0425 * rise);
				},
				{ color: 0x58c8ff, pattern: surface.iris, glow: 1.1, gloss: 1 },
			);
			// Long white hair of the cheeks and black tips behind it.
			for (let i = 0; i < 120; i++) {
				const h = hash(i);
				const a = 0.35 + 2.35 * hash(i + 60);
				const [c, d] = [Math.cos(a), Math.sin(a)];
				s.leaf(
					{
						base: near(
							-0.06 - 0.1 * hash(i + 3),
							-0.05 + 0.19 * c,
							0.1 + 0.14 * d,
						),
						along: v(-0.72, 0.55 * c - 0.42, 0.72 * d),
						face: v(0.5, 0.4 * c, d),
						length: 0.13 + 0.15 * h,
						width: 0.013,
						bend: -0.16,
						curl: 0.2 * (hash(i + 8) - 0.5),
						rows: 6,
					},
					{
						color: i % 6 === 0 ? 0x10141f : fluff,
						pattern: surface.hair,
						sway: (u) => 0.018 * u * u,
						seed: h,
					},
				);
			}
			for (let i = 0; i < 14; i++) {
				const row = i % 3;
				const reach = 0.2 + 0.16 * hash(i + 2);
				const [x, y] = [0.37 - 0.018 * (i / 3), -0.062 - 0.023 * row];
				s.limb(
					[
						[...near(x, y, 0.125).toArray(), 0.0024] as const,
						[
							...near(x - 0.05, y + 0.02, 0.125 + reach * 0.55).toArray(),
							0.0018,
						] as const,
						[
							...near(x - 0.17, y - 0.05 + 0.02 * row, 0.125 + reach).toArray(),
							0.0004,
						] as const,
					],
					{ color: 0xffffff, sway: (u) => 0.012 * u, seed: i / 14 },
					{ rows: 10, sides: 4 },
				);
			}
			tooth(
				s,
				near(0.345, -0.13, 0.054),
				near(0.35, -0.272, 0.046),
				0.0205,
				v(0.02, 0),
			);
			for (let i = 0; i < 4; i++)
				tooth(
					s,
					near(0.285 - i * 0.05, -0.125, 0.078 + 0.006 * i),
					near(0.284 - i * 0.05, -0.178 + 0.006 * i, 0.074 + 0.006 * i),
					0.0165,
				);
			for (let i = 0; i < 3; i++)
				tooth(
					s,
					near(0.382 - 0.004 * i, -0.14, 0.008 + 0.0145 * i),
					near(0.386 - 0.004 * i, -0.17, 0.008 + 0.0145 * i),
					0.0075,
				);
		});
	});
}

function jaw(s: Sculpt, bone: number) {
	s.bound(bone, () => {
		// The tongue curls up at the tip.
		s.limb(
			[
				[...near(-0.02, -0.172).toArray(), 0.016, 0.05] as const,
				[...near(0.12, -0.166).toArray(), 0.017, 0.052] as const,
				[...near(0.24, -0.158).toArray(), 0.014, 0.043] as const,
				[...near(0.315, -0.142).toArray(), 0.007, 0.026] as const,
			],
			{ color: 0xf0788c, pattern: surface.flesh, gloss: 0.9 },
			{
				rows: 22,
				sides: 16,
				profile: (_, a) => 1 - 0.35 * Math.max(0, -Math.cos(a)) ** 12,
			},
		);
		pair(s, () => {
			tooth(
				s,
				near(0.322, -0.17, 0.045),
				near(0.342, -0.062, 0.047),
				0.018,
				v(0.012, 0),
			);
			for (let i = 0; i < 4; i++)
				tooth(
					s,
					near(0.255 - i * 0.048, -0.165, 0.056 + 0.008 * i),
					near(0.255 - i * 0.048, -0.122, 0.056 + 0.008 * i),
					0.0145,
				);
			for (let i = 0; i < 3; i++)
				tooth(
					s,
					near(0.362, -0.168, 0.007 + 0.0115 * i),
					near(0.368, -0.143, 0.007 + 0.0115 * i),
					0.0062,
				);
		});
		for (let i = 0; i < 46; i++) {
			const z = 0.13 * (hash(i) - 0.5);
			s.leaf(
				{
					base: near(0.33 - 0.34 * hash(i + 7), -0.245, z),
					along: v(-0.7, -0.75, 3 * z),
					face: v(0.7, -0.7, 0),
					length: 0.07 + 0.07 * hash(i + 4),
					width: 0.0115,
					bend: -0.2,
					rows: 5,
				},
				{ color: fluff, pattern: surface.hair, seed: hash(i) },
			);
		}
	});
}

export function tigerHead(s: Sculpt, { head, jaw: hinge }: TigerBones) {
	s.cover(muscleMesh(upper(head), 0.0125), face);
	s.cover(muscleMesh(lower(hinge), 0.0125), chin);
	features(s, head);
	jaw(s, hinge);
}
