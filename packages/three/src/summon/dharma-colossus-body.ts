import { Matrix4, Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { celestialSword } from "./celestial-sword";
import { colossusHead } from "./dharma-colossus-head";
import {
	aureole,
	burningJewel,
	gilt,
	gold,
	lawWheel,
	lotus,
	pagoda,
	vajra,
} from "./dharma-colossus-relics";
import { type Joint, rig } from "./figure";
import { sacredHand } from "./sacred-hand";
import { aim, mirror, pair, Sculpt } from "./sculpt";
import {
	type Binding,
	type Ring,
	ramp,
	sampleRings,
	surface,
} from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
type At = readonly [number, number, number];
const skin = ramp(0xb9690d, 0xffb52e, 0xffdc7e);

/** Resting joints of the right side. The left mirrors them, apart from the praying arm. */
const thrust = {
	shoulder: [0, 3.36, 0.6],
	elbow: [0.66, 3.3, 0.74],
	wrist: [1.32, 3.4, 0.6],
} as const;
const pray = {
	shoulder: [0, 3.36, 0.6],
	elbow: [0.2, 2.76, 0.84],
	wrist: [0.62, 2.98, 0.13],
} as const;
const upper = [
	{ elbow: [-0.14, 4.08, 1.2], wrist: [0.08, 4.72, 1.02] },
	{ elbow: [-0.16, 3.52, 1.4], wrist: [0.12, 3.92, 1.86] },
	{ elbow: [-0.12, 2.86, 1.26], wrist: [0.22, 2.7, 1.84] },
] as const;
const root: At = [-0.14, 3.42, 0.5];
const halo = [-0.52, 3.98, 0] as const;
/** The thousand hands open like a fan in eight parts. */
const parts = 8;
const pivot = [-0.38, 3.3, 0] as const;

export const colossusRig = () => {
	type Side = "R" | "L";
	type Name =
		| "base"
		| "hips"
		| "chest"
		| "neck"
		| "halo"
		| "aureole"
		| `${"shoulder" | "elbow" | "wrist"}${Side}`
		| `arm${0 | 1 | 2}${Side}`
		| `fan${number}`;
	const joints: Record<string, Joint> = {
		base: { at: [0, 0, 0] },
		hips: { parent: "base", at: [0, 2.15, 0] },
		chest: { parent: "hips", at: [0, 2.75, 0] },
		neck: { parent: "chest", at: [0.02, 3.66, 0] },
		halo: { parent: "chest", at: halo },
		aureole: { parent: "base", at: [halo[0] - 0.12, halo[1] - 0.55, 0] },
	};
	for (const [side, z, arm] of [
		["R", 1, thrust],
		["L", -1, pray],
	] as const) {
		const at = ([x, y, d]: At): At => [x, y, d * z];
		joints[`shoulder${side}`] = { parent: "chest", at: at(arm.shoulder) };
		joints[`elbow${side}`] = { parent: `shoulder${side}`, at: at(arm.elbow) };
		joints[`wrist${side}`] = { parent: `elbow${side}`, at: at(arm.wrist) };
		for (let i = 0; i < 3; i++)
			joints[`arm${i}${side}`] = { parent: "chest", at: at(root) };
	}
	for (let i = 0; i < parts; i++)
		joints[`fan${i}`] = { parent: "chest", at: pivot };
	return rig(joints as Record<Name, Joint>);
};
type Bones = ReturnType<typeof colossusRig>["index"];

const mix = (a: number, b: number, u: number): Binding => [
	a,
	b,
	Math.max(0, Math.min(1, u)),
];

/** Depth and width of the trunk by height. */
const trunk: readonly Ring[] = [
	[0, 2.0, 0, 0.37, 0.47],
	[0, 2.3, 0, 0.33, 0.42],
	[0.01, 2.62, 0, 0.34, 0.45],
	[0.02, 2.95, 0, 0.42, 0.58],
	[0.02, 3.25, 0, 0.41, 0.66],
	[0, 3.46, 0, 0.29, 0.56],
	[0, 3.6, 0, 0.2, 0.27],
	[0.02, 3.76, 0, 0.17, 0.18],
	[0.05, 3.95, 0, 0.17, 0.18],
];
function girth(y: number) {
	let k = 0;
	while (k < trunk.length - 2 && trunk[k + 1][1] < y) k++;
	const [a, b] = [trunk[k], trunk[k + 1]];
	const u = Math.max(0, Math.min(1, (y - a[1]) / (b[1] - a[1])));
	const at = (i: 0 | 3 | 4) => {
		const [p, q] = [a[i] ?? a[3], b[i] ?? b[3]];
		return p + (q - p) * u;
	};
	return [at(0), at(3), at(4)] as const;
}
/** A point round the trunk. The angle starts ahead and turns to the right side. */
function around(y: number, a: number, out = 1) {
	const [x, deep, wide] = girth(y);
	return v(x + deep * out * Math.cos(a), y, wide * out * Math.sin(a));
}

function body(s: Sculpt, b: Bones) {
	const bone = (y: number): Binding =>
		y < 2.9
			? mix(b.hips, b.chest, (y - 2.35) / 0.4)
			: mix(b.chest, b.neck, (y - 3.58) / 0.16);
	const height = (u: number) => sampleRings(trunk, u)[1];
	const bell = (x: number, w: number) => Math.exp(-((x / w) ** 2));
	s.limb(
		trunk,
		{
			color: (u, a) => skin(0.5 + 0.25 * Math.sin(a * Math.PI) + 0.1 * u),
			pattern: surface.metal,
			gloss: 0.42,
			glow: 0.03,
			bone: (u) => bone(height(u)),
		},
		{
			rows: 64,
			sides: 44,
			caps: [0, 0],
			up: v(1, 0, 0),
			profile: (u, angle) => {
				// Chest, belly and collarbones of a guardian king.
				const y = height(u);
				const a = angle - Math.PI;
				const side = Math.abs(a);
				let r = 1;
				r += 0.13 * bell(y - 3.14, 0.17) * bell(side - 0.55, 0.42);
				r -= 0.07 * bell(y - 3.14, 0.2) * bell(a, 0.09);
				r -= 0.06 * bell(y - 2.93, 0.045) * bell(side - 0.5, 0.4);
				for (const row of [2.42, 2.6, 2.77])
					r += 0.045 * bell(y - row, 0.06) * bell(side - 0.24, 0.16);
				r += 0.05 * bell(y - 3.47, 0.05) * bell(side - 0.5, 0.35);
				return r - 0.05 * bell(side - Math.PI, 0.12) * bell(y - 3, 0.4);
			},
		},
	);
	jewellery(s, b);
	robes(s, b);
}

function strand(
	s: Sculpt,
	points: readonly Vector3[],
	count: number,
	size: (i: number) => number,
	color: (i: number) => number,
) {
	const rings = points.map((p): Ring => [p.x, p.y, p.z, 1]);
	for (let i = 0; i < count; i++) {
		const [x, y, z] = sampleRings(rings, i / (count - 1));
		const r = size(i);
		const hex = color(i);
		s.blob(
			v(x, y, z),
			v(r, r, r),
			hex === 0xffcf5a
				? { color: hex, pattern: surface.metal, gloss: 0.9 }
				: { color: hex, gloss: 0.95, glow: 0.35 },
			4,
			6,
		);
	}
}

function jewellery(s: Sculpt, b: Bones) {
	s.bound(b.chest, () => {
		// A broad collar, a string of pearls and a long rosary.
		for (const [low, count, size, tone] of [
			[3.32, 33, 0.026, 0xffcf5a],
			[3.18, 37, 0.03, 0x45ead6],
			[2.98, 41, 0.034, 0xffcf5a],
		])
			strand(
				s,
				Array.from({ length: 13 }, (_, i) => {
					const u = (i / 12) * 2 - 1;
					const y = low + (3.56 - low) * Math.abs(u) ** 2.2;
					return around(y, u * 1.35, 1.12).add(v(0.025, 0));
				}),
				count,
				() => size,
				(i) => (i % 6 === 0 ? 0xff4a34 : tone),
			);
		for (let i = 0; i < 15; i++) {
			const u = (i / 14) * 2 - 1;
			const y = 3.27 + 0.2 * Math.abs(u) ** 2.2;
			const p = around(y, u * 1.15, 1.14);
			s.leaf(
				{
					base: p,
					along: v(0.12, -1, 0.35 * u),
					face: v(Math.cos(u * 1.1), 0.1, Math.sin(u * 1.1)),
					length: 0.17,
					width: 0.045,
					fold: 0.4,
					rows: 7,
					columns: 4,
				},
				gilt,
			);
		}
		// Breastplate: a wheel of the law on an open lotus.
		s.placed(new Matrix4().makeTranslation(0.52, 2.93, 0), () => {
			lawWheel(s, 0.125);
			for (let i = 0; i < 12; i++) {
				const a = (i / 12) * Math.PI * 2;
				s.leaf(
					{
						base: v(-0.035, 0.1 * Math.cos(a), 0.1 * Math.sin(a)),
						along: v(-0.1, Math.cos(a), Math.sin(a)),
						face: v(1, 0, 0),
						length: 0.16,
						width: 0.045,
						fold: 0.4,
						rows: 6,
						columns: 4,
					},
					gilt,
				);
			}
		});
	});
	s.bound(b.hips, () => {
		for (const [y, thick] of [
			[2.42, 0.03],
			[2.3, 0.042],
			[2.18, 0.03],
		])
			s.limb(
				Array.from({ length: 25 }, (_, i): Ring => {
					const p = around(y, (i / 24) * Math.PI * 2, 1.16);
					return [p.x, p.y, p.z, thick];
				}),
				gilt,
				{ rows: 72, sides: 8, caps: [0, 0] },
			);
		for (let i = 0; i < 20; i++) {
			const a = (i / 20) * Math.PI * 2;
			s.blob(
				around(2.36, a, 1.2),
				v(0.034, 0.045, 0.034),
				{ color: i % 2 ? 0xff4a34 : 0x45ead6, glow: 0.7, gloss: 1 },
				6,
				9,
			);
			// Nets of pearls swing over the robe.
			const [p, q] = [around(2.16, a, 1.22), around(2.16, a + 0.314, 1.22)];
			const middle = p
				.clone()
				.lerp(q, 0.5)
				.multiply(v(1.16, 1, 1.16));
			middle.y -= 0.2;
			strand(
				s,
				[p, middle, q],
				9,
				(k) => (k === 4 ? 0.03 : 0.017),
				(k) => (k === 4 ? 0xff4a34 : 0xffcf5a),
			);
		}
		s.blob(
			v(0.45, 2.3, 0),
			v(0.06, 0.1, 0.1),
			{ color: 0xffa92e, glow: 0.45, gloss: 1 },
			10,
			14,
		);
		for (let i = 0; i < 14; i++) {
			const a = (i / 14) * Math.PI * 2;
			s.leaf(
				{
					base: v(0.43, 2.3 + 0.08 * Math.cos(a), 0.08 * Math.sin(a)),
					along: v(0.1, Math.cos(a), Math.sin(a)),
					face: v(1, 0, 0),
					length: 0.15,
					width: 0.036,
					fold: 0.4,
					rows: 6,
				},
				gilt,
			);
		}
	});
}

function robes(s: Sculpt, b: Bones) {
	const crimson = ramp(0xe04a22, 0xb02012, 0x5e0c10);
	const saffron = ramp(0xffe2a0, 0xffb648, 0xe07c1c);
	// Two long skirts in deep pleats down to the lotus.
	for (const [color, top, bottom, spread, pleats, cells] of [
		[saffron, 2.3, 0.56, 1.02, 19, 9],
		[crimson, 2.36, 0.86, 1.08, 14, 11],
	] as const)
		s.patch(
			144,
			15,
			(u, w, out) => {
				const a = u * Math.PI * 2;
				const y = top + (bottom - top) * w;
				const [, deep, wide] = girth(Math.max(2, y));
				const flare = 1.12 + (spread / 0.42 - 1.12) * w ** 1.25;
				const fold =
					1 +
					w *
						(0.065 * Math.sin(a * pleats) +
							0.035 * Math.sin(a * (pleats * 2 + 1) + 1.7));
				// The hem rises in front, where the robe parts.
				const part =
					bottom > 0.8 ? 0.34 * Math.exp(-((Math.sin(a / 2) / 0.32) ** 2)) : 0;
				out.set(
					deep * flare * 0.88 * fold * Math.cos(a),
					y + part * w * w,
					wide * flare * 0.84 * fold * Math.sin(a),
				);
			},
			{
				color: (_, w) => color(w),
				pattern: surface.cloth,
				cells: [cells, 1],
				gloss: 0.22,
				sway: (_, w) => 0.03 * w * w,
				bone: (_, w) => mix(b.hips, b.base, w * 1.4 - 0.1),
			},
		);
	// Embroidered panel between the knees.
	s.patch(
		34,
		10,
		(u, w, out) => {
			const y = 2.24 - 1.42 * w;
			const x = 2 * u - 1;
			out.set(
				0.47 + 0.6 * w - 0.13 * x * x * (0.4 + w) + 0.02 * Math.sin(x * 9),
				y - 0.12 * (1 - Math.abs(x)) * w,
				x * (0.2 + 0.1 * w),
			);
		},
		{
			color: (_, w) => ramp(0x1d6d8c, 0x0f3f6e)(w),
			pattern: surface.cloth,
			cells: [2, 1],
			gloss: 0.3,
			sway: (_, w) => 0.03 * w * w,
			bone: (_, w) => mix(b.hips, b.base, w * 1.4 - 0.1),
		},
	);
	// The monk's robe runs from the left shoulder to the right hip and back.
	s.patch(
		120,
		14,
		(u, w, out) => {
			const a = u * Math.PI * 2;
			const y =
				2.92 - 0.5 * Math.sin(a) + (w - 0.5) * (0.44 + 0.1 * Math.sin(a));
			out.copy(
				around(y, a, 1.09 + 0.028 * Math.sin(w * 26 + 1.4 * Math.sin(a * 2))),
			);
		},
		{
			color: (_, w) => saffron(0.2 + 0.6 * w),
			pattern: surface.cloth,
			cells: [12, 1],
			gloss: 0.25,
			bone: (u) => mix(b.hips, b.chest, 0.75 - 0.5 * Math.sin(u * Math.PI * 2)),
		},
	);
	// A celestial scarf floats over the head and down either side.
	pair(s, () => {
		const line: Ring[] = [
			[-0.42, 4.98, 0, 1],
			[-0.46, 4.86, 0.9, 1],
			[-0.4, 4.2, 1.62, 1],
			[-0.1, 3.3, 1.52, 1],
			[0.16, 2.6, 1.02, 1],
			[0.1, 2.02, 1.32, 1],
			[-0.1, 1.42, 1.98, 1],
			[-0.34, 1.12, 2.62, 1],
		];
		s.patch(
			90,
			5,
			(u, w, out) => {
				const [x, y, z] = sampleRings(line, u);
				const twist = 0.9 * Math.sin(u * 9);
				const half = (w - 0.5) * (0.26 - 0.1 * u ** 6);
				out.set(
					x + half * Math.cos(twist) + 0.03 * Math.sin(u * 30),
					y + half * Math.sin(twist),
					z + 0.4 * half * Math.sin(twist),
				);
			},
			{
				color: (u) => ramp(0x9ff2ff, 0x3fb8e6, 0xe8fbff)(u),
				pattern: surface.cloth,
				cells: [16, 1],
				gloss: 0.4,
				glow: 0.22,
				sway: (u) => 0.02 + 0.09 * u * u,
				bone: b.chest,
			},
		);
	});
}

interface ArmPath {
	shoulder: At;
	elbow: At;
	wrist: At;
}
function arm(
	s: Sculpt,
	{ shoulder: a, elbow: e, wrist: w }: ArmPath,
	bones: readonly [number, number, number],
	size: number,
) {
	const [trunkBone, upperBone, lowerBone] = bones;
	const flesh = {
		color: (u: number) => skin(0.5 + 0.2 * u),
		pattern: surface.metal,
		gloss: 0.42,
		glow: 0.03,
	};
	const between = (p: At, q: At, u: number): At => [
		p[0] + (q[0] - p[0]) * u,
		p[1] + (q[1] - p[1]) * u,
		p[2] + (q[2] - p[2]) * u,
	];
	const ring = (p: At, r: number, wide = r): Ring => [
		...p,
		r * size,
		wide * size,
	];
	s.limb(
		[
			ring(a, 0.2),
			ring(between(a, e, 0.3), 0.205),
			ring(between(a, e, 0.65), 0.165),
			ring(e, 0.135),
		],
		{
			...flesh,
			bone: (u) =>
				u < 0.4
					? mix(trunkBone, upperBone, (u + 0.12) / 0.3)
					: mix(upperBone, lowerBone, (u - 0.8) / 0.3),
		},
		{ rows: size < 1 ? 13 : 20, sides: size < 1 ? 13 : 18, caps: [0.18, 0.1] },
	);
	s.limb(
		[
			ring(between(e, a, 0.06), 0.13),
			ring(between(e, w, 0.28), 0.155),
			ring(between(e, w, 0.7), 0.105),
			ring(w, 0.078, 0.09),
		],
		{ ...flesh, bone: (u) => mix(upperBone, lowerBone, (u + 0.05) / 0.2) },
		{ rows: size < 1 ? 13 : 20, sides: size < 1 ? 13 : 18, caps: [0.1, 0] },
	);
	// Armlet with petals and a pair of bracelets.
	const along = v(...w).sub(v(...e));
	const upward = v(...e).sub(v(...a));
	for (const [p, dir, r, bone, petals] of [
		[between(a, e, 0.55), upward, 0.19, upperBone, 9],
		[between(e, w, 0.8), along, 0.112, lowerBone, 0],
		[between(e, w, 0.9), along, 0.1, lowerBone, 8],
	] as const)
		s.bound(bone, () =>
			s.placed(aim(v(p[0], p[1], p[2]), dir, v(0.02, 1, 0.03), size), () => {
				s.limb(
					[
						[-0.035, 0, 0, r],
						[0, 0, 0, r + 0.018],
						[0.035, 0, 0, r],
					],
					gilt,
					{ rows: 6, sides: 22, caps: [0, 0] },
				);
				for (let i = 0; i < petals; i++) {
					const t = (i / petals) * Math.PI * 2;
					const [c, d] = [Math.cos(t), Math.sin(t)];
					s.leaf(
						{
							base: v(0.02, r * c, r * d),
							along: v(1, 0.3 * c, 0.3 * d),
							face: v(-0.2, c, d),
							length: 0.13,
							width: 0.05,
							bend: 0.2,
							fold: 0.4,
							rows: 6,
						},
						gilt,
					);
					s.blob(
						v(0, (r + 0.02) * c, (r + 0.02) * d),
						v(0.018, 0.018, 0.018),
						{ color: i % 2 ? 0xff4a34 : 0x45ead6, glow: 0.8, gloss: 1 },
						4,
						6,
					);
				}
			}),
		);
}

function mainArms(s: Sculpt, b: Bones) {
	arm(s, thrust, [b.chest, b.shoulderR, b.elbowR], 1);
	s.bound(b.wristR, () =>
		s.placed(
			aim(v(...thrust.wrist), v(-0.05, 1, 0), v(-1, -0.05, 0), 0.62),
			() =>
				sacredHand(s, {
					skin: skin(0.65).clone(),
					spread: 0.5,
					jewels: true,
					fine: 0.85,
					glow: 0.05,
				}),
		),
	);
	s.placed(mirror, () => {
		arm(s, pray, [b.chest, b.shoulderL, b.elbowL], 1);
		s.bound(b.wristL, () =>
			s.placed(aim(v(...pray.wrist), v(0.12, 1, 0), v(0, 0, 1), 0.56), () =>
				sacredHand(s, {
					skin: skin(0.65).clone(),
					spread: 0.05,
					fine: 0.55,
					glow: 0.05,
				}),
			),
		);
	});
	// Lotus petals over both shoulders.
	pair(s, (side) => {
		s.bound(b.chest, () => {
			for (let row = 0; row < 3; row++)
				for (let i = 0; i < 7; i++) {
					const a = ((i - 3) / 6) * 2.5;
					s.leaf(
						{
							base: v(0.2 * Math.sin(a), 3.56 - 0.03 * row, 0.5 + 0.04 * row),
							along: v(
								0.75 * Math.sin(a),
								0.16 - 0.42 * row,
								0.35 + 0.75 * Math.cos(a),
							),
							face: v(0.4 * Math.sin(a), 1, 0.3),
							length: 0.36 - 0.03 * row,
							width: 0.092,
							bend: 0.16,
							fold: 0.35,
							rows: 8,
							columns: 4,
						},
						{ ...gilt, seed: hash(i + row * 9 + side) },
					);
				}
		});
	});
}

/** Six more arms carry the relics. */
function relicArms(s: Sculpt, b: Bones) {
	const holds = [
		{
			// Thunderbolt and sword stand upright in a fist.
			right: () =>
				s.placed(new Matrix4().makeScale(1.05, 1.05, 1.05), () => vajra(s)),
			left: () =>
				s.placed(
					new Matrix4()
						.makeRotationZ(Math.PI / 2)
						.scale(v(1.75, 1.75, 1.75))
						.setPosition(0, 0.14, 0),
					() => celestialSword(s, { fine: true, light: 0xffd86a }),
				),
			fist: true,
		},
		{
			right: () =>
				s.placed(new Matrix4().makeTranslation(0, 0.34, 0), () =>
					lawWheel(s, 0.25),
				),
			left: () =>
				lotus(s, v(0, 0.06, 0), 0.24, [
					[6, 0.2, 0.95],
					[9, 0.5, 1.1],
					[12, 0.8, 1.15],
				]),
			fist: false,
		},
		{
			right: () => burningJewel(s, 0.13),
			left: () => pagoda(s),
			fist: false,
		},
	];
	for (const [i, { elbow, wrist }] of upper.entries()) {
		const hand = v(wrist[0], wrist[1], wrist[2]);
		pair(s, (side) => {
			const bone = b[`arm${i as 0 | 1 | 2}${side > 0 ? "R" : "L"}`];
			arm(s, { shoulder: root, elbow, wrist }, [b.chest, bone, bone], 0.86);
			const { right, left, fist } = holds[i];
			s.bound(bone, () => {
				const hold = side > 0 ? right : left;
				if (fist) {
					// Knuckles ahead, the handle runs up through the fist.
					s.placed(
						aim(hand, v(0.5, 0.55, 0.12), v(-0.5, 0.5, 0.75), 0.46),
						() =>
							sacredHand(s, {
								skin: skin(0.65).clone(),
								curl: [0.7, 1, 1, 1, 1],
								spread: 0,
								fine: 0.45,
							}),
					);
					s.placed(
						new Matrix4().makeTranslation(
							wrist[0] + 0.17,
							wrist[1] + 0.12,
							wrist[2] - 0.02,
						),
						hold,
					);
				} else {
					s.placed(aim(hand, v(0.75, 0.1, 0.62), v(0.05, -1, 0.05), 0.46), () =>
						sacredHand(s, {
							skin: skin(0.65).clone(),
							curl: [0.1, 0.22, 0.2, 0.22, 0.28],
							spread: 0.75,
							fine: 0.45,
						}),
					);
					s.placed(
						new Matrix4().makeTranslation(
							wrist[0] + 0.13,
							wrist[1] + 0.12,
							wrist[2] + 0.1,
						),
						hold,
					);
				}
			});
		});
	}
}

function thousandHands(s: Sculpt, b: Bones) {
	const [px, py] = pivot;
	for (const [row, [radius, count, size]] of (
		[
			[1.62, 15, 0.42],
			[1.98, 18, 0.4],
			[2.32, 21, 0.38],
		] as const
	).entries())
		for (let i = 0; i < count; i++) {
			// From below one shoulder over the head to below the other.
			const u = (i + 0.5) / count;
			const a = (u - 0.5) * 4.1;
			const [c, d] = [Math.cos(a), Math.sin(a)];
			const x = px - 0.05 * row + 0.03 * (i % 2);
			const bone = b[`fan${Math.min(parts - 1, Math.floor(u * parts))}`];
			s.bound(bone, () => {
				s.limb(
					[
						[x, py + 0.45 * c, 0.45 * d, 0.05],
						[x, py + (radius - 0.55) * c, (radius - 0.55) * d, 0.062],
						[x + 0.02, py + radius * c, radius * d, 0.034, 0.04],
					],
					{
						color: skin(0.4).clone(),
						pattern: surface.metal,
						gloss: 0.4,
						glow: 0.08,
					},
					{ rows: 6, sides: 8, caps: [0, 0], up: v(1, 0, 0) },
				);
				s.limb(
					[
						[x + 0.02, py + (radius - 0.09) * c, (radius - 0.09) * d, 0.05],
						[x + 0.02, py + (radius - 0.03) * c, (radius - 0.03) * d, 0.052],
					],
					gilt,
					{ rows: 2, sides: 9, caps: [0, 0], up: v(1, 0, 0) },
				);
				const place = aim(
					v(x + 0.02, py + radius * c, radius * d),
					v(0.1, c, d),
					v(-1, 0.1 * c, 0.1 * d),
					size,
				);
				if (d < 0) place.multiply(mirror);
				s.placed(place, () => {
					sacredHand(s, {
						skin: gold(0.55).clone(),
						fine: 0.2,
						spread: 0.4,
						glow: 0.1,
					});
					// An eye opens in every palm.
					s.blob(
						v(0.32, -0.075, 0.01),
						v(0.075, 0.03, 0.045),
						{ color: 0xaef6ff, glow: 1.7 },
						4,
						7,
					);
				});
			});
		}
}

function throne(s: Sculpt, b: Bones) {
	s.bound(b.base, () => {
		lotus(
			s,
			v(0, 0.34, 0),
			1.32,
			[
				[16, 0.62, 0.66],
				[20, 0.86, 0.72],
				[24, 1.06, 0.74],
			],
			ramp(0xb91f4a, 0xff7d95, 0xffe6b0),
			6,
		);
		s.limb(
			[
				[0, 0.2, 0, 0.7],
				[0, 0.42, 0, 1.06],
				[0, 0.56, 0, 1.1],
				[0, 0.6, 0, 0.001],
			],
			{ color: gold, pattern: surface.scute, gloss: 0.5, glow: 0.2 },
			{ rows: 14, sides: 40, caps: [0, 0], up: v(1, 0, 0) },
		);
	});
}

export function colossusShape() {
	const s = new Sculpt();
	const { index } = colossusRig();
	throne(s, index);
	body(s, index);
	mainArms(s, index);
	relicArms(s, index);
	s.bound(index.neck, () =>
		s.placed(
			new Matrix4().makeScale(0.8, 0.8, 0.8).setPosition(0.08, 4.14, 0),
			() => colossusHead(s),
		),
	);
	thousandHands(s, index);
	aureole(s, index.halo, index.aureole, v(...halo));
	return s.build();
}
