import { Color, Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { rig } from "./figure";
import { fang } from "./imperial-dragon-head";
import { type Flank, type Muscle, muscleMesh } from "./muscle-field";
import { type Hide, pair, Sculpt } from "./sculpt";
import { type Binding, ramp, surface } from "./sculpt-brush";
import { suanniHead } from "./thunder-suanni-head";
import { suanniMane } from "./thunder-suanni-mane";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
type At = readonly [number, number, number];
const left = ([x, y, z]: At) => [x, y, -z] as const;

/** Joints of the right legs and of the back at rest. */
export const fore = {
	shoulder: [0.6, 1.02, 0.3],
	elbow: [0.42, 0.68, 0.36],
	wrist: [0.58, 0.27, 0.38],
	paw: [0.63, 0.12, 0.38],
} as const;
export const hind = {
	hip: [-0.8, 1.02, 0.22],
	knee: [-0.55, 0.62, 0.33],
	hock: [-0.99, 0.38, 0.31],
	foot: [-0.89, 0.1, 0.31],
} as const;
export const spine = {
	hips: [-0.74, 1.08, 0],
	loin: [-0.32, 1.08, 0],
	chest: [0.16, 1.1, 0],
} as const;

/** The beast stands along +X with its paws on the ground, about 2.2 units high at the mane. */
export const suanniRig = () =>
	rig({
		hips: { at: spine.hips },
		loin: { parent: "hips", at: spine.loin },
		chest: { parent: "loin", at: spine.chest },
		neck: { parent: "chest", at: [0.74, 1.3, 0] },
		head: { parent: "neck", at: [1.12, 1.54, 0] },
		jaw: { parent: "head", at: [1.32, 1.44, 0] },
		shoulderR: { parent: "chest", at: fore.shoulder },
		elbowR: { parent: "shoulderR", at: fore.elbow },
		wristR: { parent: "elbowR", at: fore.wrist },
		pawR: { parent: "wristR", at: fore.paw },
		shoulderL: { parent: "chest", at: left(fore.shoulder) },
		elbowL: { parent: "shoulderL", at: left(fore.elbow) },
		wristL: { parent: "elbowL", at: left(fore.wrist) },
		pawL: { parent: "wristL", at: left(fore.paw) },
		hipR: { parent: "hips", at: hind.hip },
		kneeR: { parent: "hipR", at: hind.knee },
		hockR: { parent: "kneeR", at: hind.hock },
		footR: { parent: "hockR", at: hind.foot },
		hipL: { parent: "hips", at: left(hind.hip) },
		kneeL: { parent: "hipL", at: left(hind.knee) },
		hockL: { parent: "kneeL", at: left(hind.hock) },
		footL: { parent: "hockL", at: left(hind.foot) },
		tail0: { parent: "hips", at: [-1.08, 1.2, 0] },
		tail1: { parent: "tail0", at: [-1.34, 1.36, 0] },
		tail2: { parent: "tail1", at: [-1.5, 1.62, 0] },
		tail3: { parent: "tail2", at: [-1.56, 1.92, 0] },
	});
export type SuanniRig = ReturnType<typeof suanniRig>;
export type SuanniBones = SuanniRig["index"];

export const mix = (a: number, b: number, u: number): Binding => [
	a,
	b,
	Math.max(0, Math.min(1, u)),
];
/** The joints of the back at a place along it. */
export const spineBone = (b: SuanniBones, x: number): Binding => {
	if (x < -0.3) return mix(b.hips, b.loin, (x + 0.76) / 0.44);
	if (x < 0.46) return mix(b.loin, b.chest, (x + 0.12) / 0.5);
	return mix(b.chest, b.neck, (x - 0.6) / 0.4);
};

/** Hair longer than this belongs to the mane. */
const shaggy = 0.066;

function trunk(b: SuanniBones): Muscle[] {
	const spine = ({ x }: Vector3) => spineBone(b, x);
	const nape = ({ x }: Vector3) => mix(b.neck, b.head, (x - 0.96) / 0.26);
	const lane = (p: Vector3) => p.x * 3;
	const coat = {
		bone: spine,
		lane,
		comb: [-1, -0.35, 0],
		fur: 0.034,
	} as const;
	const belly = { ...coat, fur: 0.05 } as const;
	const ruff = { ...coat, comb: [-1, -0.6, 0], fur: 0.07 } as const;
	return [
		// A deep barrel of a chest before a narrow waist: a lion, not a hound.
		{ ...coat, at: [0.34, 1.04, 0], radii: [0.6, 0.47, 0.41], pitch: 0.08 },
		{ ...belly, at: [0.66, 0.98, 0], radii: [0.32, 0.4, 0.33], blend: 0.2 },
		{
			...belly,
			from: [0.02, 1.03, 0, 0.37],
			to: [-0.66, 1.07, 0, 0.28],
			wide: 0.88,
			blend: 0.18,
		},
		{ ...coat, at: [-0.8, 1.08, 0], radii: [0.37, 0.35, 0.32], blend: 0.16 },
		{
			...coat,
			from: [0.5, 1.47, 0, 0.1],
			to: [-0.12, 1.34, 0, 0.09],
			blend: 0.16,
		},
		{
			...coat,
			from: [-0.12, 1.34, 0, 0.09],
			to: [-1.0, 1.34, 0, 0.1],
			blend: 0.14,
		},
		// The mass under the mane, from the shoulders to the skull and down the breast.
		{
			...ruff,
			from: [0.56, 1.26, 0, 0.42],
			to: [1.02, 1.5, 0, 0.42],
			wide: 0.98,
			blend: 0.14,
		},
		{
			...ruff,
			bone: nape,
			from: [0.98, 1.5, 0, 0.42],
			to: [1.24, 1.61, 0, 0.35],
			wide: 1.04,
			blend: 0.08,
		},
		{
			...ruff,
			comb: [0.1, -1, 0],
			from: [0.72, 1.0, 0, 0.32],
			to: [1.08, 1.3, 0, 0.25],
			wide: 1.05,
			blend: 0.12,
		},
	];
}

/** The muscles of the legs of one side. */
function legs(side: 1 | -1, b: SuanniBones): Muscle[] {
	const r = side > 0;
	const [a, e, w, p] = r
		? [b.shoulderR, b.elbowR, b.wristR, b.pawR]
		: [b.shoulderL, b.elbowL, b.wristL, b.pawL];
	const [h, k, o, f] = r
		? [b.hipR, b.kneeR, b.hockR, b.footR]
		: [b.hipL, b.kneeL, b.hockL, b.footL];
	const z = (x: number) => x * side;
	const upper = (q: Vector3) => mix(e, a, (q.y - 0.58) / 0.2);
	const lower = (q: Vector3) => mix(w, e, (q.y - 0.21) / 0.13);
	const thigh = (q: Vector3) =>
		mix(k, h, (q.y - 0.53 + 0.35 * (q.x + 0.6)) / 0.2);
	const shank = (q: Vector3) => mix(o, k, (q.x + 1.02) / 0.16);
	const foot = (q: Vector3) => mix(f, o, (q.y - 0.08) / 0.1);
	const hair = {
		comb: [-0.25, -1, 0],
		fur: 0.026,
		lane: (q: Vector3) => q.y * 3,
	} as const;
	const toes = (
		x: number,
		y: number,
		mid: number,
		bone: number,
		size: number,
	) =>
		[-1.5, -0.5, 0.5, 1.5].map(
			(i): Muscle => ({
				...hair,
				bone,
				fur: 0.012,
				at: [x - 0.022 * Math.abs(i), y, z(mid + i * 0.083 * size)],
				radii: [0.1 * size, 0.082 * size, 0.052 * size],
				blend: 0.02,
			}),
		);
	return [
		// Shoulder blade, upper arm, the long muscle behind it and a thick forearm.
		{
			...hair,
			bone: mix(b.chest, a, 0.6),
			at: [0.46, 1.2, z(0.27)],
			radii: [0.22, 0.27, 0.15],
			pitch: -0.35,
			blend: 0.1,
		},
		{
			...hair,
			bone: upper,
			from: [0.62, 1.0, z(0.3), 0.225],
			to: [0.46, 0.7, z(0.35), 0.17],
			blend: 0.1,
		},
		{
			...hair,
			bone: upper,
			from: [0.36, 0.98, z(0.3), 0.16],
			to: [0.35, 0.72, z(0.35), 0.115],
			blend: 0.08,
		},
		{
			...hair,
			bone: lower,
			from: [0.43, 0.7, z(0.36), 0.165],
			to: [0.51, 0.51, z(0.375), 0.158],
			blend: 0.06,
		},
		{
			...hair,
			bone: lower,
			from: [0.51, 0.51, z(0.375), 0.155],
			to: [0.585, 0.25, z(0.38), 0.12],
			blend: 0.05,
		},
		{
			...hair,
			bone: p,
			fur: 0.018,
			at: [0.67, 0.13, z(0.38)],
			radii: [0.215, 0.13, 0.185],
			blend: 0.05,
		},
		...toes(0.84, 0.095, 0.38, p, 1.14),
		// Haunch, hamstring, shank and the long foot.
		{
			...hair,
			bone: thigh,
			at: [-0.77, 0.95, z(0.22)],
			radii: [0.31, 0.36, 0.195],
			pitch: 0.2,
			blend: 0.11,
		},
		{
			...hair,
			bone: thigh,
			from: [-0.74, 0.9, z(0.27), 0.21],
			to: [-0.58, 0.64, z(0.325), 0.165],
			blend: 0.08,
		},
		{
			...hair,
			bone: thigh,
			from: [-1.0, 0.94, z(0.22), 0.14],
			to: [-0.78, 0.62, z(0.31), 0.1],
			blend: 0.09,
		},
		{
			...hair,
			bone: shank,
			from: [-0.58, 0.62, z(0.33), 0.16],
			to: [-0.81, 0.48, z(0.32), 0.115],
			blend: 0.06,
		},
		{
			...hair,
			bone: shank,
			from: [-0.81, 0.48, z(0.32), 0.115],
			to: [-1.0, 0.38, z(0.31), 0.08],
			blend: 0.05,
		},
		{
			...hair,
			bone: foot,
			from: [-1.0, 0.38, z(0.31), 0.092],
			to: [-0.91, 0.14, z(0.315), 0.1],
			blend: 0.05,
		},
		{
			...hair,
			bone: f,
			fur: 0.018,
			at: [-0.83, 0.115, z(0.32)],
			radii: [0.195, 0.112, 0.16],
			blend: 0.05,
		},
		...toes(-0.675, 0.088, 0.32, f, 1),
	];
}

function tail(b: SuanniBones): Muscle[] {
	const chain = [b.hips, b.tail0, b.tail1, b.tail2, b.tail3];
	const path = [
		[-0.96, 1.2, 0.13],
		[-1.08, 1.2, 0.12],
		[-1.34, 1.36, 0.1],
		[-1.5, 1.62, 0.09],
		[-1.56, 1.92, 0.08],
		[-1.54, 2.1, 0.05],
	];
	return path.slice(1).map(([x, y, radius], i) => {
		const [px, py, wider] = path[i];
		return {
			from: [px, py, 0, wider],
			to: [x, y, 0, radius],
			blend: i ? 0.03 : 0.12,
			bone: mix(chain[Math.max(0, i - 1)], chain[i], 0.85),
			lane: ({ y: up }: Vector3) => up * 3,
			comb: [x - px, y - py, 0],
			fur: 0.045 + 0.02 * i,
		};
	});
}

const gold = new Color(0xd98a12),
	bronze = new Color(0x7e3804),
	cream = new Color(0xffe3a0),
	umber = new Color(0x6a2a05),
	coat = new Color();
/** Gold over the back, cream underneath, and dark amber where the mane grows. */
function hide({ position: p, normal: n, fur }: Flank): Hide {
	const under = Math.max(0, 0.25 - n.y) * (p.y < 1.15 ? 1 : 0.4);
	coat.copy(gold).lerp(bronze, 0.75 * Math.max(0, n.y) ** 2);
	coat.lerp(cream, Math.min(0.8, 0.75 * under * (p.x < 0.9 ? 1 : 0)));
	if (p.y < 0.2) coat.lerp(cream, 0.5);
	const mane = Math.max(0, Math.min(1, (fur - 0.052) / (shaggy - 0.052)));
	coat.lerp(umber, 0.85 * mane);
	return {
		color: coat,
		pattern: surface.fur,
		side: 0.5 - 0.5 * n.y,
		gloss: 0.5,
		glow: 0.03,
		fur,
	};
}

function claws(s: Sculpt, side: 1 | -1, b: SuanniBones) {
	const r = side > 0;
	const horn = ramp(0x4b2a10, 0xffe39a, 0xffffff);
	for (const [x, y, z, bone, size] of [
		[0.84, 0.095, 0.38, r ? b.pawR : b.pawL, 1.14],
		[-0.675, 0.088, 0.32, r ? b.footR : b.footL, 1],
	])
		s.bound(bone, () => {
			for (const i of [-1.5, -0.5, 0.5, 1.5]) {
				const root = v(
					x + 0.065 - 0.022 * Math.abs(i),
					y + 0.01,
					z + i * 0.083 * size,
				);
				fang(
					s,
					root,
					root.clone().add(v(0.165 * size, -0.092, 0.012 * i)),
					0.038 * size,
					v(0.035, 0.05),
					horn,
					0.5,
				);
			}
		});
}

/** Flames of hair at the elbows and the hocks, as temple lions wear them. */
function tufts(s: Sculpt, b: SuanniBones) {
	const flame = ramp(0x8a3a05, 0xf39a16, 0xfff0a8);
	pair(s, (side) => {
		const r = side > 0;
		for (let i = 0; i < 76; i++) {
			const front = i % 2 === 0;
			const h = hash(i + 4),
				w = hash(i + 31) - 0.5;
			s.leaf(
				{
					base: front
						? v(0.3 + 0.1 * (1 - h), 0.8 - 0.42 * h, 0.37 + 0.14 * w)
						: v(-1.04 + 0.06 * h, 0.5 - 0.3 * h, 0.31 + 0.12 * w),
					along: v(-1, 0.42 + 0.3 * h, 0.8 * w),
					face: v(0.2, 0.3, 1),
					length: 0.16 + 0.2 * hash(i + 11),
					width: 0.026,
					bend: 0.12,
					curl: 0.5 * hash(i + 15),
					rows: 7,
				},
				{
					color: flame,
					pattern: surface.hair,
					glow: (u) => 0.06 + 0.5 * u * u,
					sway: (u) => 0.03 * u * u,
					bone: front ? (r ? b.elbowR : b.elbowL) : r ? b.hockR : b.hockL,
					seed: h,
				},
			);
		}
	});
}

export function suanniShape() {
	const s = new Sculpt();
	const { index } = suanniRig();
	s.cover(
		muscleMesh(
			[...trunk(index), ...legs(1, index), ...legs(-1, index), ...tail(index)],
			0.033,
		),
		hide,
	);
	pair(s, (side) => claws(s, side, index));
	suanniHead(s, index);
	suanniMane(s, index);
	tufts(s, index);
	return s.build();
}
