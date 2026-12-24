import { Vector3 } from "three";
import { type Joint, rig } from "./figure";
import type { Sculpt } from "./sculpt";
import {
	type Binding,
	type Brush,
	type Ring,
	ramp,
	sampleRings,
	surface,
} from "./sculpt-brush";

export const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
export type Side = 1 | -1;
type At = readonly [number, number, number];

/** Resting joints of the right side, in metres. The warrior faces +X. */
export const arm = {
	shoulder: [0, 1.44, 0.2],
	elbow: [0, 1.17, 0.3],
	wrist: [0, 0.93, 0.389],
} as const;
export const leg = {
	thigh: [0, 0.93, 0.095],
	knee: [0.012, 0.5, 0.108],
	ankle: [-0.012, 0.09, 0.115],
} as const;
/** Angle of a resting arm away from the body. */
export const spread = Math.atan2(0.1, 0.27);

type Limb = "shoulder" | "elbow" | "wrist" | "thigh" | "knee" | "ankle";
type Name =
	| "base"
	| "hips"
	| "chest"
	| "neck"
	| "plume"
	| "cape0"
	| "cape1"
	| "cape2"
	| "skirtF"
	| "skirtB"
	| `${Limb | "skirt"}${"R" | "L"}`;

export const warriorRig = () => {
	const joints: Record<string, Joint> = {
		base: { at: [0, 0, 0] },
		hips: { parent: "base", at: [0, 0.97, 0] },
		chest: { parent: "hips", at: [0, 1.13, 0] },
		neck: { parent: "chest", at: [-0.005, 1.53, 0] },
		plume: { parent: "neck", at: [-0.05, 1.83, 0] },
		cape0: { parent: "chest", at: [-0.12, 1.45, 0] },
		cape1: { parent: "cape0", at: [-0.18, 1.08, 0] },
		cape2: { parent: "cape1", at: [-0.24, 0.7, 0] },
		skirtF: { parent: "hips", at: [0.1, 0.96, 0] },
		skirtB: { parent: "hips", at: [-0.1, 0.96, 0] },
	};
	for (const [side, z] of [
		["R", 1],
		["L", -1],
	] as const) {
		const at = ([x, y, d]: At): At => [x, y, d * z];
		joints[`shoulder${side}`] = { parent: "chest", at: at(arm.shoulder) };
		joints[`elbow${side}`] = { parent: `shoulder${side}`, at: at(arm.elbow) };
		joints[`wrist${side}`] = { parent: `elbow${side}`, at: at(arm.wrist) };
		joints[`thigh${side}`] = { parent: "hips", at: at(leg.thigh) };
		joints[`knee${side}`] = { parent: `thigh${side}`, at: at(leg.knee) };
		joints[`ankle${side}`] = { parent: `knee${side}`, at: at(leg.ankle) };
		joints[`skirt${side}`] = { parent: "hips", at: [0, 0.96, 0.14 * z] };
	}
	return rig(joints as Record<Name, Joint>);
};
export type WarriorRig = ReturnType<typeof warriorRig>;
export type Bones = WarriorRig["index"];

export const mix = (a: number, b: number, u: number): Binding => [
	a,
	b,
	Math.max(0, Math.min(1, u)),
];
export const bell = (x: number, w: number) => Math.exp(-((x / w) ** 2));

/** What every part of the warrior needs to know. */
export interface Studio {
	s: Sculpt;
	b: Bones;
	/** Small ornaments are left out of the shape that afterimages use. */
	fine: boolean;
	/** Rows or columns for this level of detail. */
	n: (count: number) => number;
}

const trunk: readonly Ring[] = [
	[0, 0.88, 0, 0.11, 0.152],
	[0, 0.99, 0, 0.102, 0.144],
	[0.004, 1.08, 0, 0.09, 0.124],
	[0.008, 1.18, 0, 0.102, 0.142],
	[0.012, 1.29, 0, 0.12, 0.168],
	[0.006, 1.39, 0, 0.114, 0.182],
	[-0.004, 1.465, 0, 0.082, 0.15],
	[-0.01, 1.515, 0, 0.055, 0.068],
	[0, 1.6, 0, 0.048, 0.052],
];
const profile = Array.from({ length: 81 }, (_, i) =>
	sampleRings(trunk, i / 80),
);
export const trunkRings = trunk;
/** Offset, depth and width of the trunk at a height. */
export function girth(y: number) {
	let k = 0;
	while (k < profile.length - 2 && profile[k + 1][1] < y) k++;
	const [a, b] = [profile[k], profile[k + 1]];
	const u = Math.max(0, Math.min(1, (y - a[1]) / (b[1] - a[1])));
	return [0, 3, 4].map((i) => a[i] + (b[i] - a[i]) * u);
}
/** A point round the trunk. The angle starts ahead and turns to the right side. */
export function around(y: number, a: number, out = 1, target = v(0, 0)) {
	const [x, deep, wide] = girth(y);
	return target.set(x + deep * out * Math.cos(a), y, wide * out * Math.sin(a));
}

/** Paint stays pale and even, so that every self can be dyed in the colour of its time. */
const silver = ramp(0x5f7d9b, 0xb4cbe0, 0xf6fbff);
const gold = ramp(0x9b6a26, 0xf0ca74, 0xfff3c8);
export const plate: Brush = {
	color: (u, w) => silver(0.42 + 0.3 * u + 0.2 * Math.sin(w * Math.PI)),
	pattern: surface.metal,
	cells: [2, 2],
	gloss: 0.86,
	glow: 0.03,
};
export const gilt: Brush = {
	color: gold,
	pattern: surface.metal,
	gloss: 0.9,
	glow: 0.08,
};
export const light: Brush = { color: 0xe6f7ff, glow: 1.7, gloss: 1 };
export const silk = ramp(0xf6fbff, 0xc2d9f0, 0x6f9acb);
export const night = ramp(0x2b4a70, 0x1a2f4d);
