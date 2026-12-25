import { Color, Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { beastEye } from "./beast-eye";
import { rig } from "./figure";
import { fang } from "./imperial-dragon-head";
import { plumageOf, rocWings, span } from "./kun-peng-wing";
import { pair, Sculpt } from "./sculpt";
import {
	type Binding,
	lock,
	plume,
	type Ring,
	ramp,
	sampleRings,
	surface,
} from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
type Point = readonly [number, number, number];
const left = ([x, y, z]: Point) => [x, y, -z] as const;
const leg = { hip: [-0.2, -0.26, 0.17], foot: [-0.34, -0.72, 0.19] } as const;

/** A roc that flies along +X with its wings spread along Z. */
export const birdRig = () =>
	rig({
		chest: { at: [0, 0, 0] },
		neck: { parent: "chest", at: [0.46, 0.13, 0] },
		head: { parent: "neck", at: [0.86, 0.38, 0] },
		beak: { parent: "head", at: [1.06, 0.4, 0] },
		shoulderR: { parent: "chest", at: span.shoulder },
		elbowR: { parent: "shoulderR", at: span.elbow },
		wristR: { parent: "elbowR", at: span.wrist },
		shoulderL: { parent: "chest", at: left(span.shoulder) },
		elbowL: { parent: "shoulderL", at: left(span.elbow) },
		wristL: { parent: "elbowL", at: left(span.wrist) },
		tail: { parent: "chest", at: [-0.78, 0.04, 0] },
		legR: { parent: "chest", at: leg.hip },
		footR: { parent: "legR", at: leg.foot },
		legL: { parent: "chest", at: left(leg.hip) },
		footL: { parent: "legL", at: left(leg.foot) },
	});
export type BirdRig = ReturnType<typeof birdRig>;
type Bones = BirdRig["index"];

const gold = ramp(0x8a560e, 0xf2b63a, 0xfff3c0);
const snow = ramp(0x6d86a4, 0xb9cddd, 0xf4f8fb);
const trunk: readonly Ring[] = [
	[-0.98, 0.05, 0, 0.1, 0.16],
	[-0.66, 0.02, 0, 0.25, 0.27],
	[-0.2, -0.03, 0, 0.38, 0.36],
	[0.22, 0.0, 0, 0.38, 0.35],
	[0.52, 0.13, 0, 0.29, 0.27],
	[0.74, 0.29, 0, 0.215, 0.205],
	[0.92, 0.41, 0, 0.19, 0.175],
];
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const trunkBone = (b: Bones, x: number): Binding =>
	x > 0.62
		? [b.neck, b.head, clamp((x - 0.66) / 0.2)]
		: [b.chest, b.neck, clamp((x - 0.28) / 0.26)];

const paint = new Color();
/** Both halves of the body take the colours of their own wing and meet along the spine. */
function dress(z: number, u: number, ring: "covert" | "lesser") {
	const share = clamp(0.5 + z * 3.2);
	paint.copy(plumageOf(-1)[ring](u));
	return paint.lerp(plumageOf(1)[ring](u), share * share * (3 - 2 * share));
}

function plumage(s: Sculpt, b: Bones) {
	const at = (u: number) => sampleRings(trunk, u);
	s.limb(
		trunk,
		{
			color: (_, a) => dress(Math.sin(a * Math.PI * 2) * 0.3, 0.2, "lesser"),
			pattern: surface.scales,
			cells: [18, 16],
			bone: (u) => trunkBone(b, at(u)[0]),
		},
		{ rows: 30, sides: 24 },
	);
	const rings = 27;
	for (let i = 0; i < rings; i++) {
		const u = 0.04 + (i / rings) * 0.94;
		const [x, y, , high, wide] = at(u);
		const [p, q] = [at(Math.min(1, u + 0.02)), at(Math.max(0, u - 0.02))];
		const back = v(q[0] - p[0], q[1] - p[1], 0).normalize();
		const up = v(back.y, -back.x, 0);
		// Where the body swells towards the tail, feathers have to lean out to stay in sight.
		const swell = Math.max(
			0,
			(q[3] - p[3]) / Math.hypot(q[0] - p[0], q[1] - p[1]),
		);
		const nape = clamp((u - 0.62) / 0.3);
		const count = Math.round(11 + 42 * wide);
		for (let j = 0; j < count; j++) {
			const h = hash(i * 29 + j);
			const angle = ((j + 0.5 * (i % 2)) / count) * Math.PI * 2;
			const [c, d] = [Math.cos(angle), Math.sin(angle)];
			const out = up
				.clone()
				.multiplyScalar(c)
				.add(v(0, 0, d));
			// The throat and breast turn white like foam.
			const foam = clamp(0.75 * nape + 0.75 * Math.max(0, -c - 0.1));
			s.leaf(
				{
					base: v(x, y, 0)
						.addScaledVector(up, c * high * 0.96)
						.add(v(0, 0, d * wide * 0.96)),
					along: back.clone().addScaledVector(out, 0.2 + 0.12 * nape + swell),
					face: out,
					length: 0.24 + 0.07 * h + 0.05 * nape,
					width: 0.068 - 0.024 * nape,
					bend: -0.1,
					fold: 0.3,
					outline: nape > 0.5 ? lock : plume,
					rows: 5,
				},
				{
					color: (w) =>
						dress(d * wide, 0.15 + 0.7 * w + 0.1 * h, "covert").lerp(
							snow(0.2 + 0.8 * w),
							foam * (0.35 + 0.65 * w),
						),
					pattern: surface.feather,
					cells: [2, 1],
					gloss: 0.3,
					glow: (w) => 0.04 + 0.2 * w * w,
					sway: (w) => 0.01 * w,
					bone: trunkBone(b, x),
					seed: h,
				},
			);
		}
	}
}

function face(s: Sculpt, b: Bones) {
	s.bound(b.head, () => {
		s.blob(
			v(0.98, 0.46, 0),
			v(0.235, 0.17, 0.165),
			{ color: (u) => snow(1 - 0.5 * u), pattern: surface.fur, cells: [6, 6] },
			14,
			20,
		);
		// The upper bill starts in a waxy band and ends in a long hook.
		s.limb(
			[
				[1.1, 0.475, 0, 0.1, 0.09],
				[1.24, 0.488, 0, 0.084, 0.063],
				[1.37, 0.468, 0, 0.061, 0.043],
				[1.455, 0.4, 0, 0.041, 0.027],
				[1.475, 0.31, 0, 0.02, 0.014],
				[1.458, 0.24, 0, 0.003, 0.003],
			],
			{
				color: ramp(0xffc94a, 0xf0a51e, 0x8a4d0a, 0x2a1404),
				pattern: surface.horn,
				gloss: 0.95,
				glow: 0.06,
			},
			{ rows: 24, sides: 14, caps: [0, 0.03] },
		);
		pair(s, (side) => {
			beastEye(s, {
				at: v(1.09, 0.515, 0.118),
				look: v(0.5, 0.04, 0.86),
				up: v(-0.05, 1, 0),
				radius: 0.045,
				color: side > 0 ? 0x5cd8ff : 0xffb51c,
				glow: 1.8,
				lid: { color: 0x2c3444, gloss: 0.5 },
				upper: 0.5,
				lower: 0.22,
				slant: 0.34,
			});
			// The bony brow that gives a raptor its scowl.
			s.limb(
				[
					[1.2, 0.545, 0.085, 0.016, 0.02],
					[1.11, 0.585, 0.135, 0.024, 0.034],
					[0.98, 0.6, 0.165, 0.02, 0.03],
					[0.84, 0.62, 0.18, 0.004, 0.006],
				],
				{ color: gold, pattern: surface.horn, gloss: 0.85, glow: 0.12 },
				{ rows: 14, sides: 9 },
			);
			for (let i = 0; i < 66; i++) {
				const line = Math.floor(i / 11),
					h = hash(i + 220);
				const turn = 0.1 + (((i % 11) + 0.5 * (line % 2)) / 11) * 2.75;
				const x = 1.13 - line * 0.05;
				const r = Math.sqrt(Math.max(0.06, 1 - ((x - 0.98) / 0.24) ** 2));
				const [c, d] = [Math.cos(turn), Math.sin(turn)];
				if (Math.hypot(x - 1.1, 0.46 + 0.17 * r * c - 0.515) < 0.075 && d > 0.5)
					continue;
				s.leaf(
					{
						base: v(x, 0.46 + 0.165 * r * c, 0.16 * r * d),
						along: v(-1, 0.28 * c - 0.1, 0.28 * d),
						face: v(0.25, c, d),
						length: 0.13 + 0.05 * h + 0.012 * line,
						width: 0.024,
						bend: 0.05,
						rows: 5,
					},
					{
						color: (u) => snow(0.25 + 0.75 * u),
						pattern: surface.feather,
						glow: 0.05,
						seed: h,
					},
				);
			}
			// A crown of blades sweeps back from the brow, each side in its own colour.
			const { covert } = plumageOf(side);
			for (let i = 0; i < 9; i++) {
				const u = i / 8;
				s.leaf(
					{
						base: v(1.02 - 0.17 * u, 0.61 - 0.02 * u, 0.02 + 0.13 * u),
						along: v(-1, 0.72 - 0.5 * u, 0.1 + 0.34 * u),
						face: v(0.6, 1, 0.1),
						length: 0.62 - 0.2 * u + 0.05 * hash(i),
						width: 0.036,
						bend: -0.16,
						rows: 10,
					},
					{
						color: covert,
						pattern: surface.feather,
						glow: (w) => 0.08 + 0.5 * w ** 3,
						sway: (w) => 0.03 * w * w,
						seed: u,
					},
				);
			}
		});
	});
	s.bound(b.beak, () => {
		s.limb(
			[
				[1.08, 0.375, 0, 0.045, 0.08],
				[1.24, 0.365, 0, 0.038, 0.056],
				[1.37, 0.365, 0, 0.022, 0.03],
				[1.42, 0.38, 0, 0.003, 0.004],
			],
			{
				color: ramp(0xf0a51e, 0x9a5a0e),
				pattern: surface.horn,
				gloss: 0.9,
			},
			{ rows: 14, sides: 12, caps: [0, 0.04] },
		);
		s.limb(
			[
				[1.1, 0.41, 0, 0.012, 0.04],
				[1.24, 0.415, 0, 0.012, 0.03],
				[1.34, 0.43, 0, 0.003, 0.008],
			],
			{ color: 0xd8485a, pattern: surface.flesh, gloss: 0.9 },
			{ rows: 9, sides: 8 },
		);
	});
}

/** A short fan, never a train: this is a hunter. */
function fan(s: Sculpt, b: Bones) {
	for (const [layer, [count, long, width, y]] of (
		[
			[15, 1.35, 0.125, 0.02],
			[15, 0.86, 0.105, 0.065],
			[15, 0.86, 0.105, -0.03],
			[13, 0.52, 0.085, 0.115],
			[13, 0.52, 0.085, -0.08],
		] as const
	).entries())
		for (let i = 0; i < count; i++) {
			const w = (i / (count - 1)) * 2 - 1;
			const h = hash(i + layer * 23);
			const { flight, covert } = plumageOf(w === 0 ? (i % 2 ? 1 : -1) : w);
			s.leaf(
				{
					base: v(-0.76, y, 0.15 * w),
					along: v(-Math.cos(w * 0.78), 0.02, Math.sin(w * 0.78)),
					face: v(0, y < 0 ? -1 : 1, 0),
					length: long * (1 - 0.1 * w * w) * (0.97 + 0.06 * h),
					width,
					bend: -0.05,
					outline: plume,
					rows: layer ? 8 : 13,
					columns: 4,
				},
				{
					color: (u) => (layer ? covert(u) : flight(u * 0.95 + 0.05 * h)),
					pattern: surface.feather,
					cells: [4, 1],
					gloss: 0.3,
					glow: (u) => 0.04 + 0.45 * u ** 5,
					sway: (u) => 0.02 * u * u,
					bone: b.tail,
					seed: h,
				},
			);
		}
}

function talons(s: Sculpt, b: Bones) {
	pair(s, (side) => {
		const [thigh, foot] = side > 0 ? [b.legR, b.footR] : [b.legL, b.footL];
		const { covert } = plumageOf(side);
		s.bound(thigh, () => {
			s.limb(
				[
					[-0.12, -0.18, 0.16, 0.16, 0.13],
					[-0.24, -0.42, 0.18, 0.135, 0.11],
					[-0.33, -0.62, 0.19, 0.06],
				],
				{ color: snow, pattern: surface.fur, cells: [2, 5] },
				{ rows: 12, sides: 12 },
			);
			for (let i = 0; i < 48; i++) {
				const a = i * 2.4,
					u = i / 48;
				s.leaf(
					{
						base: v(
							-0.14 - 0.18 * u + 0.12 * (1 - 0.5 * u) * Math.cos(a),
							-0.2 - 0.38 * u,
							0.17 + 0.11 * (1 - 0.5 * u) * Math.sin(a),
						),
						along: v(-0.4, -1, 0.2 * Math.sin(a)),
						face: v(Math.cos(a), 0, Math.sin(a)),
						length: 0.2,
						width: 0.04,
						bend: -0.1,
						rows: 5,
					},
					{
						color: (w) => covert(0.35 + 0.65 * w),
						pattern: surface.feather,
						glow: 0.05,
						seed: hash(i),
					},
				);
			}
		});
		s.bound(foot, () => {
			s.limb(
				[
					[-0.33, -0.6, 0.19, 0.055],
					[-0.32, -0.8, 0.19, 0.046],
					[-0.31, -0.93, 0.19, 0.052],
				],
				{ color: gold, pattern: surface.plates, cells: [9, 1], gloss: 0.75 },
				{ rows: 12, sides: 10 },
			);
			for (let i = 0; i < 4; i++) {
				const a = i === 3 ? Math.PI : (i - 1) * 0.62;
				const [c, d] = [Math.cos(a), Math.sin(a)];
				const step = (far: number, drop: number) =>
					v(-0.31 + far * c, -0.93 - drop, 0.19 + far * d);
				const toe: Ring[] = [
					[-0.31, -0.93, 0.19, 0.046],
					[...step(0.13, 0.0).toArray(), 0.042],
					[...step(0.25, 0.04).toArray(), 0.034],
				].map(([x, y, z, r]) => [x, y, z, r]);
				s.limb(
					toe,
					{ color: gold, pattern: surface.plates, cells: [6, 1], gloss: 0.75 },
					{ rows: 10, sides: 9 },
				);
				fang(
					s,
					step(0.24, 0.035),
					step(0.36, 0.24),
					0.036,
					v(0.07 * c, 0.045, 0.07 * d),
					ramp(0x1a1420, 0x53415a, 0xfff0d0),
					0.25,
				);
			}
		});
	});
}

export function birdShape() {
	const s = new Sculpt();
	const { index } = birdRig();
	plumage(s, index);
	face(s, index);
	fan(s, index);
	talons(s, index);
	rocWings(s, (side) =>
		side > 0
			? { upper: index.shoulderR, lower: index.elbowR, hand: index.wristR }
			: { upper: index.shoulderL, lower: index.elbowL, hand: index.wristL },
	);
	return s.build();
}
