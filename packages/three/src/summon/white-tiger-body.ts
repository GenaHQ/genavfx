import { Color, Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { rig } from "./figure";
import { fang } from "./imperial-dragon-head";
import { type Flank, type Muscle, muscleMesh } from "./muscle-field";
import { type Hide, pair, Sculpt } from "./sculpt";
import { type Binding, ramp, spike, surface } from "./sculpt-brush";
import { tigerHead } from "./white-tiger-head";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
type At = readonly [number, number, number];
const left = ([x, y, z]: At) => [x, y, -z] as const;

const fore = {
	shoulder: [0.64, 1.06, 0.24],
	elbow: [0.46, 0.7, 0.29],
	wrist: [0.62, 0.25, 0.3],
	paw: [0.68, 0.1, 0.3],
} as const;
const hind = {
	hip: [-0.74, 1.08, 0.18],
	knee: [-0.5, 0.64, 0.29],
	hock: [-0.94, 0.38, 0.27],
	foot: [-0.84, 0.09, 0.27],
} as const;

/** The tiger stands along +X with its paws on the ground, 1.5 units high at the shoulder. */
export const tigerRig = () =>
	rig({
		hips: { at: [-0.7, 1.12, 0] },
		loin: { parent: "hips", at: [-0.3, 1.12, 0] },
		chest: { parent: "loin", at: [0.18, 1.12, 0] },
		neck: { parent: "chest", at: [0.78, 1.26, 0] },
		head: { parent: "neck", at: [1.14, 1.48, 0] },
		jaw: { parent: "head", at: [1.26, 1.4, 0] },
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
		tail0: { parent: "hips", at: [-1.02, 1.2, 0] },
		tail1: { parent: "tail0", at: [-1.32, 1.02, 0] },
		tail2: { parent: "tail1", at: [-1.6, 0.8, 0] },
		tail3: { parent: "tail2", at: [-1.9, 0.68, 0] },
		tail4: { parent: "tail3", at: [-2.2, 0.72, 0] },
	});
export type TigerBones = ReturnType<typeof tigerRig>["index"];

const frost = ramp(0x6fb6ff, 0xc4e8ff, 0xffffff);
const mix = (a: number, b: number, u: number): Binding => [
	a,
	b,
	Math.max(0, Math.min(1, u)),
];
/** Bars across the trunk are 0.2 units apart. */
const trunkLane = (p: Vector3) => 40 + p.x * 5;

function trunk(b: TigerBones): Muscle[] {
	const spine = ({ x }: Vector3): Binding => {
		if (x < -0.3) return mix(b.hips, b.loin, (x + 0.72) / 0.44);
		if (x < 0.5) return mix(b.loin, b.chest, (x + 0.1) / 0.5);
		return mix(b.chest, b.neck, (x - 0.66) / 0.36);
	};
	const nape = ({ x }: Vector3) => mix(b.neck, b.head, (x - 1.0) / 0.24);
	const lane = trunkLane;
	const trunk = {
		bone: spine,
		lane,
		comb: [-1, -0.35, 0],
		fur: 0.052,
	} as const;
	const belly = { ...trunk, fur: 0.085 };
	const ruff = { ...trunk, comb: [-1, -0.7, 0], fur: 0.11 } as const;
	return [
		{ ...trunk, at: [0.36, 1.08, 0], radii: [0.6, 0.42, 0.345], pitch: 0.06 },
		{ ...belly, at: [0.66, 1.0, 0], radii: [0.28, 0.35, 0.25], blend: 0.2 },
		// Two muscles of the chest with a furrow between them.
		...[1, -1].map(
			(s): Muscle => ({
				...belly,
				comb: [0.1, -1, 0],
				from: [0.86, 1.12, 0.1 * s, 0.13],
				to: [0.74, 0.86, 0.13 * s, 0.14],
				blend: 0.07,
			}),
		),
		{
			...belly,
			from: [0.1, 1.06, 0, 0.37],
			to: [-0.62, 1.1, 0, 0.31],
			wide: 0.86,
			blend: 0.2,
		},
		{ ...trunk, at: [-0.74, 1.13, 0], radii: [0.37, 0.335, 0.3], blend: 0.16 },
		// The ridge of the back rises at the withers.
		{
			...trunk,
			from: [0.56, 1.45, 0, 0.09],
			to: [-0.1, 1.38, 0, 0.09],
			blend: 0.16,
		},
		{
			...trunk,
			from: [-0.1, 1.38, 0, 0.09],
			to: [-0.92, 1.36, 0, 0.09],
			blend: 0.14,
		},
		{
			...ruff,
			from: [0.6, 1.24, 0, 0.35],
			to: [1.06, 1.46, 0, 0.29],
			wide: 0.95,
			blend: 0.2,
		},
		{
			...ruff,
			bone: nape,
			from: [0.9, 1.4, 0, 0.29],
			to: [1.2, 1.52, 0, 0.23],
			blend: 0.1,
		},
		{
			...ruff,
			from: [0.78, 1.02, 0, 0.25],
			to: [1.16, 1.36, 0, 0.18],
			blend: 0.14,
		},
	];
}

/** The muscles of the legs of one side. */
function legs(side: 1 | -1, b: TigerBones): Muscle[] {
	const r = side > 0;
	const [a, e, w, p] = r
		? [b.shoulderR, b.elbowR, b.wristR, b.pawR]
		: [b.shoulderL, b.elbowL, b.wristL, b.pawL];
	const [h, k, o, f] = r
		? [b.hipR, b.kneeR, b.hockR, b.footR]
		: [b.hipL, b.kneeL, b.hockL, b.footL];
	const z = (x: number) => x * side;
	const upper = (q: Vector3) => mix(e, a, (q.y - 0.6) / 0.18);
	const lower = (q: Vector3) => mix(w, e, (q.y - 0.2) / 0.12);
	const thigh = (q: Vector3) =>
		mix(k, h, (q.y - 0.55 + 0.35 * (q.x + 0.55)) / 0.2);
	const shank = (q: Vector3) => mix(o, k, (q.x + 0.97) / 0.16);
	const foot = (q: Vector3) => mix(f, o, (q.y - 0.07) / 0.1);
	const comb = [-0.25, -1, 0] as const;
	// Bars run round a leg, so they follow its height.
	const fore = {
		comb,
		fur: 0.036,
		lane: (q: Vector3) => 40 + 0.62 * 5 + (1.2 - q.y) * 5.8,
	} as const;
	const rear = {
		comb,
		fur: 0.04,
		lane: (q: Vector3) => 40 - 0.72 * 5 - (1.2 - q.y) * 5.6,
	} as const;
	const toes = (x: number, y: number, bone: number, size: number) =>
		[-1.5, -0.5, 0.5, 1.5].map(
			(i): Muscle => ({
				...fore,
				bone,
				fur: 0.018,
				at: [x - 0.018 * Math.abs(i), y, z(0.3 + i * 0.071 * size)],
				radii: [0.082 * size, 0.068 * size, 0.044 * size],
				blend: 0.022,
			}),
		);
	return [
		// Shoulder blade, upper arm and the long muscle behind it.
		{
			...fore,
			bone: mix(b.chest, a, 0.6),
			fur: 0.05,
			at: [0.5, 1.26, z(0.2)],
			radii: [0.2, 0.25, 0.13],
			pitch: -0.35,
			blend: 0.12,
		},
		{
			...fore,
			bone: upper,
			from: [0.66, 1.04, z(0.24), 0.2],
			to: [0.5, 0.72, z(0.285), 0.145],
			blend: 0.12,
		},
		{
			...fore,
			bone: upper,
			from: [0.4, 1.0, z(0.24), 0.15],
			to: [0.4, 0.74, z(0.285), 0.1],
			blend: 0.1,
		},
		{
			...fore,
			bone: lower,
			from: [0.47, 0.72, z(0.29), 0.138],
			to: [0.55, 0.52, z(0.3), 0.13],
			blend: 0.07,
		},
		{
			...fore,
			bone: lower,
			from: [0.55, 0.52, z(0.3), 0.13],
			to: [0.63, 0.24, z(0.3), 0.1],
			blend: 0.06,
		},
		{
			...fore,
			bone: p,
			fur: 0.026,
			at: [0.71, 0.115, z(0.3)],
			radii: [0.19, 0.115, 0.158],
			blend: 0.06,
		},
		...toes(0.865, 0.082, p, 1.12),
		// Haunch, hamstring, shank and the long foot.
		{
			...rear,
			bone: thigh,
			fur: 0.05,
			at: [-0.72, 1.0, z(0.19)],
			radii: [0.29, 0.34, 0.165],
			pitch: 0.2,
			blend: 0.13,
		},
		{
			...rear,
			bone: thigh,
			from: [-0.68, 0.96, z(0.23), 0.19],
			to: [-0.53, 0.67, z(0.285), 0.145],
			blend: 0.1,
		},
		{
			...rear,
			bone: thigh,
			from: [-0.94, 0.98, z(0.19), 0.13],
			to: [-0.72, 0.64, z(0.27), 0.09],
			blend: 0.1,
		},
		{
			...rear,
			bone: shank,
			from: [-0.53, 0.64, z(0.29), 0.14],
			to: [-0.76, 0.48, z(0.28), 0.1],
			blend: 0.07,
		},
		{
			...rear,
			bone: shank,
			from: [-0.76, 0.48, z(0.28), 0.1],
			to: [-0.95, 0.38, z(0.27), 0.066],
			blend: 0.05,
		},
		{
			...rear,
			bone: foot,
			from: [-0.95, 0.38, z(0.27), 0.076],
			to: [-0.86, 0.13, z(0.275), 0.085],
			blend: 0.05,
		},
		{
			...rear,
			bone: f,
			fur: 0.026,
			at: [-0.79, 0.1, z(0.28)],
			radii: [0.175, 0.098, 0.138],
			blend: 0.05,
		},
		...toes(-0.655, 0.076, f, 0.98).map((toe) => ({ ...toe, lane: rear.lane })),
	];
}

function tail(b: TigerBones): Muscle[] {
	const chain = [b.hips, b.tail0, b.tail1, b.tail2, b.tail3, b.tail4];
	const path = [
		[-0.92, 1.24, 0.11],
		[-1.02, 1.2, 0.1],
		[-1.32, 1.02, 0.078],
		[-1.6, 0.8, 0.072],
		[-1.9, 0.68, 0.07],
		[-2.2, 0.72, 0.068],
		[-2.46, 0.88, 0.05],
	];
	return path.slice(1).map(([x, y, radius], i) => {
		const [px, py, wider] = path[i];
		return {
			from: [px, py, 0, wider],
			to: [x, y, 0, radius],
			blend: i ? 0.03 : 0.1,
			bone: (p: Vector3) =>
				mix(chain[Math.max(0, i - 1)], chain[i], (px + 0.05 - p.x) / 0.1),
			lane: ({ x }: Vector3) => 40 + x * 5.6,
			comb: [x - px, y - py, 0],
			fur: 0.045 + 0.007 * i,
		};
	});
}

const snow = new Color(0xffffff),
	shade = new Color(0xc3d0e6),
	coat = new Color();
/** White fur, a little blue along the back. The bars are drawn by the shader. */
function hide({ position: p, normal: n, fur }: Flank): Hide {
	const back = Math.max(0, n.y) ** 1.5;
	coat.copy(snow).lerp(shade, 0.5 * back);
	const inner = p.y < 0.9 ? Math.max(0, -n.z * Math.sign(p.z)) : 0;
	const paw = p.y < 0.16 && Math.abs(p.z) > 0.1;
	const throat = p.x > 0.72 ? 0.8 * Math.max(0, n.x - 0.4 * n.y - 0.1) : 0;
	return {
		color: coat,
		pattern: surface.stripes,
		side: paw
			? 1
			: Math.min(1, 0.55 - 0.5 * n.y + throat + 0.5 * inner) *
				(p.x < -1.05 ? 0.4 : 1),
		fur,
	};
}

function claws(s: Sculpt, side: 1 | -1, b: TigerBones) {
	const r = side > 0;
	for (const [x, y, z, bone, size] of [
		[0.865, 0.082, 0.3, r ? b.pawR : b.pawL, 1.12],
		[-0.655, 0.076, 0.3, r ? b.footR : b.footL, 0.98],
	])
		s.bound(bone, () => {
			for (const i of [-1.5, -0.5, 0.5, 1.5]) {
				const root = v(x + 0.05 - 0.018 * Math.abs(i), y, z + i * 0.071 * size);
				// Claws of light, longer than any real tiger's.
				fang(
					s,
					root,
					root.clone().add(v(0.17 * size, -0.082, 0.01 * i)),
					0.024 * size,
					v(0.028, 0.045),
					frost,
					0.9,
				);
			}
		});
}

/** White fire along the nape and the spine, and behind the elbows and hocks. */
function flames(s: Sculpt, b: TigerBones) {
	const spine = (x: number): Binding => {
		if (x > 0.62) return mix(b.chest, b.neck, (x - 0.66) / 0.36);
		if (x > -0.2) return mix(b.loin, b.chest, (x + 0.1) / 0.5);
		return mix(b.hips, b.loin, (x + 0.72) / 0.44);
	};
	const wisp = (along: number, seed: number, bone: Binding) => ({
		color: frost,
		pattern: surface.hair,
		glow: (w: number) => 0.1 + 0.8 * w * w,
		sway: (w: number) => along * w * w,
		bone,
		seed,
	});
	for (let i = 0; i < 150; i++) {
		const h = hash(i);
		const x = 1.02 - 1.95 * ((i + h) / 150);
		const lean = 2 * hash(i + 40) - 1;
		const y = x > 0.55 ? 1.53 + 0.42 * (x - 0.55) : 1.53 - 0.06 * (0.55 - x);
		s.leaf(
			{
				base: v(x, y - 0.05 * Math.abs(lean), 0.07 * lean),
				along: v(-1, 0.5 + 0.35 * hash(i + 7), 0.4 * lean),
				face: v(0.2, 0.1, 1),
				length: (0.1 + 0.2 * hash(i + 3) ** 2) * (x > 0.5 ? 1.4 : 1),
				width: 0.0095,
				curl: 0.45 * hash(i + 9),
				rows: 7,
			},
			wisp(0.035, h, spine(x)),
		);
	}
	pair(s, (side) => {
		const r = side > 0;
		for (let i = 0; i < 56; i++) {
			const front = i % 2 === 0;
			const h = hash(i + 4);
			s.leaf(
				{
					base: front
						? v(0.36 + 0.1 * (1 - h), 0.8 - 0.4 * h, 0.3)
						: v(-0.99 + 0.05 * h, 0.42 - 0.26 * h, 0.27),
					along: v(-1, 0.55, 0.3 * (hash(i) - 0.5)),
					face: v(0.2, 0.1, 1),
					length: 0.08 + 0.17 * hash(i + 11) ** 2,
					width: 0.009,
					curl: 0.45 * hash(i + 15),
					outline: i % 3 ? undefined : spike,
					rows: 7,
				},
				wisp(
					0.03,
					h,
					front ? (r ? b.elbowR : b.elbowL) : r ? b.hockR : b.hockL,
				),
			);
		}
	});
	for (let i = 0; i < 70; i++) {
		const a = i * 2.4;
		s.leaf(
			{
				base: v(-2.36 - 0.1 * hash(i), 0.82 + 0.05 * hash(i + 2), 0),
				along: v(-1, 0.6 + 0.4 * Math.cos(a), 0.4 * Math.sin(a)),
				face: v(0, Math.sin(a), Math.cos(a)),
				length: 0.12 + 0.22 * hash(i + 5),
				width: 0.012,
				rows: 7,
			},
			wisp(0.05, hash(i), b.tail4),
		);
	}
}

export function tigerShape() {
	const s = new Sculpt();
	const { index } = tigerRig();
	s.cover(
		muscleMesh(
			[...trunk(index), ...legs(1, index), ...legs(-1, index), ...tail(index)],
			0.025,
		),
		hide,
	);
	pair(s, (side) => claws(s, side, index));
	tigerHead(s, index);
	flames(s, index);
	return s.build();
}
