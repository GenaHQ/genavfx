import type { Vector3 } from "three";
import { PI, sin } from "../ultimate-palette";
import { rig } from "../summon/figure";
import type { Muscle } from "../summon/muscle-field";
import type { Binding } from "../summon/sculpt-brush";

type At = readonly [number, number, number];
const left = ([x, y, z]: At) => [x, y, -z] as const;

const fore = {
	shoulder: [0.58, 1.04, 0.24],
	elbow: [0.46, 0.72, 0.29],
	knee: [0.55, 0.4, 0.29],
	hoof: [0.55, 0.13, 0.29],
} as const;
const hind = {
	hip: [-0.78, 1.06, 0.2],
	stifle: [-0.58, 0.7, 0.29],
	hock: [-0.94, 0.46, 0.27],
	hoof: [-0.86, 0.13, 0.27],
} as const;

/** A heavy animal on hooves along +X, 1.5 units high at the withers. The ox and the ram share it. */
export const hoofedRig = () =>
	rig({
		hips: { at: [-0.72, 1.12, 0] },
		loin: { parent: "hips", at: [-0.28, 1.12, 0] },
		chest: { parent: "loin", at: [0.2, 1.12, 0] },
		neck: { parent: "chest", at: [0.74, 1.26, 0] },
		head: { parent: "neck", at: [1.14, 1.34, 0] },
		shoulderR: { parent: "chest", at: fore.shoulder },
		elbowR: { parent: "shoulderR", at: fore.elbow },
		kneeR: { parent: "elbowR", at: fore.knee },
		hoofR: { parent: "kneeR", at: fore.hoof },
		shoulderL: { parent: "chest", at: left(fore.shoulder) },
		elbowL: { parent: "shoulderL", at: left(fore.elbow) },
		kneeL: { parent: "elbowL", at: left(fore.knee) },
		hoofL: { parent: "kneeL", at: left(fore.hoof) },
		hipR: { parent: "hips", at: hind.hip },
		stifleR: { parent: "hipR", at: hind.stifle },
		hockR: { parent: "stifleR", at: hind.hock },
		footR: { parent: "hockR", at: hind.hoof },
		hipL: { parent: "hips", at: left(hind.hip) },
		stifleL: { parent: "hipL", at: left(hind.stifle) },
		hockL: { parent: "stifleL", at: left(hind.hock) },
		footL: { parent: "hockL", at: left(hind.hoof) },
		tail0: { parent: "hips", at: [-1.08, 1.24, 0] },
		tail1: { parent: "tail0", at: [-1.26, 0.96, 0] },
		tail2: { parent: "tail1", at: [-1.36, 0.66, 0] },
	});
export type Hoofed = ReturnType<typeof hoofedRig>;
export type HoofedBones = Hoofed["index"];

export const mix = (a: number, b: number, u: number): Binding => [
	a,
	b,
	Math.max(0, Math.min(1, u)),
];
export const spine =
	(b: HoofedBones) =>
	({ x }: Vector3): Binding => {
		if (x < -0.28) return mix(b.hips, b.loin, (x + 0.72) / 0.44);
		if (x < 0.5) return mix(b.loin, b.chest, (x + 0.1) / 0.5);
		return mix(b.chest, b.neck, (x - 0.62) / 0.3);
	};

/** The muscles of the legs of one side. `stout` widens them. */
export function hoofedLegs(side: 1 | -1, b: HoofedBones, stout = 1): Muscle[] {
	const r = side > 0,
		z = (x: number) => x * side,
		w = (x: number) => x * stout;
	const [s, e, k, h] = r
		? [b.shoulderR, b.elbowR, b.kneeR, b.hoofR]
		: [b.shoulderL, b.elbowL, b.kneeL, b.hoofL];
	const [p, q, o, f] = r
		? [b.hipR, b.stifleR, b.hockR, b.footR]
		: [b.hipL, b.stifleL, b.hockL, b.footL];
	const upper = (a: Vector3) => mix(e, s, (a.y - 0.62) / 0.2),
		lower = (a: Vector3) => mix(k, e, (a.y - 0.36) / 0.1),
		shin = (a: Vector3) => mix(h, k, (a.y - 0.12) / 0.08);
	const thigh = (a: Vector3) =>
			mix(q, p, (a.y - 0.6 + 0.3 * (a.x + 0.6)) / 0.2),
		shank = (a: Vector3) => mix(o, q, (a.x + 0.96) / 0.16),
		cannon = (a: Vector3) => mix(f, o, (a.y - 0.12) / 0.1);
	return [
		{
			bone: mix(b.chest, s, 0.6),
			at: [0.48, 1.18, z(0.23)],
			radii: [0.22, 0.32, 0.17],
			pitch: -0.3,
			blend: 0.14,
		},
		{
			bone: upper,
			from: [0.6, 1.02, z(0.26), w(0.21)],
			to: [0.48, 0.74, z(0.29), w(0.15)],
			blend: 0.12,
		},
		{
			bone: lower,
			from: [0.47, 0.74, z(0.29), w(0.14)],
			to: [0.55, 0.42, z(0.29), w(0.095)],
			blend: 0.07,
		},
		{
			bone: k,
			at: [0.56, 0.4, z(0.29)],
			radii: [w(0.1), 0.1, w(0.095)],
			blend: 0.05,
		},
		{
			bone: shin,
			from: [0.55, 0.38, z(0.29), w(0.078)],
			to: [0.55, 0.16, z(0.29), w(0.085)],
			blend: 0.04,
		},
		{
			bone: thigh,
			at: [-0.76, 1.02, z(0.2)],
			radii: [0.33, 0.38, 0.2],
			pitch: 0.2,
			blend: 0.14,
		},
		{
			bone: thigh,
			from: [-0.7, 0.98, z(0.24), w(0.22)],
			to: [-0.6, 0.72, z(0.29), w(0.15)],
			blend: 0.1,
		},
		{
			bone: shank,
			from: [-0.6, 0.7, z(0.29), w(0.145)],
			to: [-0.93, 0.46, z(0.27), w(0.08)],
			blend: 0.07,
		},
		{
			bone: cannon,
			from: [-0.94, 0.45, z(0.27), w(0.085)],
			to: [-0.86, 0.16, z(0.27), w(0.085)],
			blend: 0.05,
		},
	];
}
/** Places of the four hooves: the bone, its middle and which side it is on. */
export const hooves = (b: HoofedBones) =>
	[
		[b.hoofR, 0.57, 0.29],
		[b.hoofL, 0.57, -0.29],
		[b.footR, -0.84, 0.27],
		[b.footL, -0.84, -0.27],
	] as const;

/**
 * A gallop: the hind hooves push together, the back stretches, the fore hooves land one after the other.
 * `beat` counts strides and `reach` is 1 at full speed. Returns how high the body is lifted, in units.
 */
export function gallop(body: Hoofed, beat: number, reach: number) {
	const w = beat * 2 * PI;
	const swing = (shift: number) => sin(w + shift),
		fold = (shift: number) => Math.max(0, sin(w + shift + PI / 2)) ** 1.4;
	const stretch = 0.15 * reach * swing(0.4);
	body.turn("hips", 0.13 * reach * swing(-0.6));
	body.turn("loin", stretch);
	body.turn("chest", stretch * 0.7 - 0.05 * reach);
	body.turn("neck", -0.16 * reach * swing(0.1));
	body.turn("head", -0.08 * reach * swing(-0.4));
	for (const [n, s] of [
		["R", 0],
		["L", 0.75],
	] as const) {
		const a = s * 0.9;
		body.turn(`shoulder${n}`, reach * (0.18 + 0.78 * swing(a)));
		body.turn(`elbow${n}`, reach * -0.85 * fold(a));
		body.turn(`knee${n}`, reach * -1.05 * fold(a));
		body.turn(`hoof${n}`, reach * -0.5 * fold(a));
		const c = PI * 0.92 + s * 0.45;
		body.turn(`hip${n}`, reach * (-0.08 + 0.74 * swing(c)));
		body.turn(`stifle${n}`, reach * -0.75 * fold(c));
		body.turn(`hock${n}`, reach * 0.95 * fold(c));
		body.turn(`foot${n}`, reach * -0.4 * fold(c));
	}
	body.turn("tail0", -0.9 * reach + 0.2 * swing(0.8), 0.15 * swing(0.3));
	body.turn("tail1", -0.35 * reach + 0.25 * swing(0.1), 0.2 * swing(-0.4));
	body.turn("tail2", 0.3 * swing(-0.6), 0.2 * swing(-1));
	return reach * 0.13 * (0.5 + 0.5 * sin(w + 1.1));
}
