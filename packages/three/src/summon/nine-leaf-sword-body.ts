import { Matrix4, Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { jade } from "./nine-leaf-sword-blades";
import { roots } from "./nine-leaf-sword-roots";
import { Sculpt } from "./sculpt";
import { type Binding, type Ring, ramp, spike, surface } from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);

/** Joints along every leaf and every seed stalk. */
export const leafJoints = 6;
export const stalkJoints = 3;
/** Resting leaves stand in a row, so that none of them shades another one. */
export const leaves = Array.from({ length: 9 }, (_, i) => {
	const side = i - 4;
	return {
		side,
		x: side * 1.2,
		length: 5.1 - 0.33 * Math.abs(side) - 0.12 * (i % 2),
		half: 0.225 - 0.012 * Math.abs(side),
	};
});
export const stalks = [
	{ x: 6.4, length: 4.5 },
	{ x: 7.6, length: 3.9 },
	{ x: 8.8, length: 3.5 },
] as const;
/** Resting place of the crown of roots, away from the leaves. */
export const crown = v(0, 0, 3);
export const bones = {
	base: 0,
	leaf: (i: number, joint = 0) => 1 + i * leafJoints + joint,
	stalk: (i: number, joint = 0) =>
		1 + leaves.length * leafJoints + i * stalkJoints + joint,
	count: 1 + leaves.length * leafJoints + stalks.length * stalkJoints,
};

const steel = ramp(0x2c8f63, 0x9fd9c4, 0xffffff);
const vein = ramp(0x39c878, 0x8df0bb);

/** Share of the half-width that is living tissue. The rest is ground to an edge. */
const flesh = 0.7;

/** Half-width of a leaf from its sheath to its point. */
function breadth(half: number, u: number) {
	const swell = Math.min(1, u / 0.32);
	const taper = Math.max(0, (u - 0.3) / 0.7);
	return (
		half *
		(0.36 + 0.64 * swell * swell * (3 - 2 * swell)) *
		(1 - taper ** 2.3) ** 0.85
	);
}

type Leaf = (typeof leaves)[number];
/** A point of a leaf. `x` runs from edge to edge and `face` picks the front or the back. */
function skin(leaf: Leaf, u: number, x: number, face: number, out: Vector3) {
	const wide = breadth(leaf.half, u);
	const a = Math.abs(x);
	const thick =
		0.038 *
		(1 - 0.6 * u) *
		(a < flesh ? 1 - 0.42 * (a / flesh) ** 2 : (0.58 * (1 - a)) / (1 - flesh));
	return out.set(
		leaf.x + wide * x,
		leaf.length * u,
		wide * 0.4 * a ** 1.4 + face * thick * Math.min(1, wide / 0.06),
	);
}
const along =
	(bone: (joint: number) => number, count: number) =>
	(u: number): Binding => {
		const at = Math.min(count - 1.001, Math.max(0, u) * (count - 1));
		const k = Math.floor(at);
		return [bone(k), bone(k + 1), at - k];
	};

function blade(s: Sculpt, i: number) {
	const leaf = leaves[i];
	const bone = along((k) => bones.leaf(i, k), leafJoints);
	const seed = hash(i + 3);
	for (const face of [1, -1]) {
		// Each side is a soft middle between two ground edges, wound to face outwards.
		const bands = [
			[face, face * flesh, false],
			[face * flesh, -face * flesh, true],
			[-face * flesh, -face, false],
		] as const;
		for (const [from, to, soft] of bands) {
			const at = (w: number) => from + (to - from) * w;
			s.patch(
				86,
				soft ? 10 : 2,
				(u, w, out) => {
					skin(leaf, u, at(w), face, out);
					// Tissue swells between the veins.
					if (soft)
						out.z += face * 0.0035 * Math.cos(at(w) * 18) * (1 - 0.8 * u);
				},
				soft
					? {
							color: (u, w) =>
								jade(0.12 + 0.78 * u ** 1.5 + 0.14 * Math.abs(at(w))),
							pattern: surface.hair,
							cells: [3.4, 0.8],
							gloss: 0.5,
							glow: (u) => 0.03 + 0.05 * u,
							seed,
							bone,
						}
					: {
							color: (u, w) =>
								steel(0.12 + 0.5 * u + 0.6 * Math.abs(at(w)) ** 9),
							pattern: surface.steel,
							// Few streaks across so narrow a band, or the polish would sparkle.
							cells: [3, 0.07],
							gloss: 0.96,
							glow: (_, w) => 0.03 + 0.4 * Math.abs(at(w)) ** 12,
							seed,
							bone,
						},
			);
		}
		ribs(s, i, face, bone, seed);
		sigil(s, i, face, bone);
	}
	serration(s, i, bone);
	dew(s, i, bone);
	// The sheath wraps the leaves inside it. Together they make the culm.
	s.limb(
		[
			[leaf.x, -0.16, 0.02, 0.05],
			[leaf.x, 0.02, 0.02, 0.105 + 0.006 * i],
			[leaf.x, 0.3, 0.02, 0.1 + 0.004 * i],
			[leaf.x, 0.52, 0.03, 0.07],
		],
		{
			color: ramp(0x5b2a4a, 0x2c8a58, 0x8ff0b8),
			pattern: surface.hair,
			cells: [1, 0.7],
			gloss: 0.45,
			glow: 0.05,
			seed,
			bone: (u) => bone(0.1 * u),
		},
		{ rows: 12, sides: 16, caps: [0, 0], up: v(1, 0, 0) },
	);
}

/** The midrib and three parallel veins on either side carry light to the point. */
function ribs(
	s: Sculpt,
	i: number,
	face: number,
	bone: (u: number) => Binding,
	seed: number,
) {
	const leaf = leaves[i];
	const p = v(0, 0);
	for (const [x, thick, end] of [
		[0, 0.026, 0.985],
		[0.2, 0.0062, 0.94],
		[-0.2, 0.0062, 0.94],
		[0.4, 0.0055, 0.9],
		[-0.4, 0.0055, 0.9],
		[0.6, 0.005, 0.84],
		[-0.6, 0.005, 0.84],
	]) {
		const middle = x === 0;
		s.limb(
			Array.from({ length: 15 }, (_, k): Ring => {
				const u = 0.03 + ((end - 0.03) * k) / 14;
				skin(leaf, u, x, face, p);
				const r = thick * (1 - 0.72 * u);
				return [p.x, p.y, p.z - face * r * 0.35, r];
			}),
			{
				color: (u) => vein(u),
				gloss: 0.7,
				glow: (u) => (middle ? 0.2 : 0.08) + 0.2 * u,
				seed,
				bone: (u) => bone(0.03 + (end - 0.03) * u),
			},
			{
				rows: middle ? 48 : 36,
				sides: middle ? 8 : 4,
				caps: [0, 0],
				up: v(0, 0, 1),
			},
		);
	}
}

/** Three signs, written with a few strokes each. No two leaves carry the same name. */
function sigil(
	s: Sculpt,
	i: number,
	face: number,
	bone: (u: number) => Binding,
) {
	const leaf = leaves[i];
	const p = v(0, 0);
	const lift = 0.006;
	const stroke = (points: readonly (readonly [number, number])[]) => {
		const [first] = points;
		s.limb(
			points.map(([u, x]): Ring => {
				skin(leaf, u, x, face, p);
				return [p.x, p.y, p.z + face * lift, 0.0075, 0.009];
			}),
			{ color: 0xc8ffe2, glow: 1.15, bone: bone(first[0]) },
			{ rows: 6, sides: 4, caps: [0.2, 0.2], up: v(0, 0, 1) },
		);
	};
	for (let k = 0; k < 3; k++) {
		const middle = 0.36 + k * 0.062;
		const h = (n: number) => hash(i * 31 + k * 7 + n);
		// A bent stem, a bar across it, a hook and a dot, in different proportions.
		const lean = 0.16 * (h(1) - 0.5);
		stroke([
			[middle - 0.024, lean],
			[middle, -lean],
			[middle + 0.024, lean * 0.4],
		]);
		const bar = middle + 0.012 * (h(2) * 2 - 1);
		stroke([
			[bar, -0.5],
			[bar + 0.004, 0],
			[bar, 0.5],
		]);
		const side = h(3) > 0.5 ? 1 : -1;
		stroke([
			[middle - 0.02, side * 0.14],
			[middle - 0.014, side * 0.52],
			[middle + 0.01 * h(4), side * 0.56],
		]);
		stroke([
			[middle + 0.02, -side * 0.24],
			[middle + 0.02 + 0.006 * h(5), -side * 0.5],
		]);
	}
}

/** Crystal teeth lean towards the point along both edges. */
function serration(s: Sculpt, i: number, bone: (u: number) => Binding) {
	const leaf = leaves[i];
	const count = 44;
	for (const side of [1, -1])
		for (let k = 0; k < count; k++) {
			const u = 0.13 + (0.83 * (k + 0.5 * hash(k + i))) / count;
			const h = hash(k * 5 + i * 17 + side);
			s.leaf(
				{
					base: skin(leaf, u, side * 0.965, 0, v(0, 0)),
					along: v(side * 0.52, 1, 0.12),
					face: v(0, 0, 1),
					length: (0.075 + 0.06 * h) * (1 - 0.45 * u),
					width: 0.017,
					curl: -side * 0.18,
					fold: 0.7,
					outline: spike,
					rows: 3,
					columns: 2,
				},
				{
					color: (x) => steel(0.45 + 0.55 * x),
					pattern: surface.steel,
					gloss: 1,
					glow: (x) => 0.08 + 0.5 * x,
					seed: h,
					bone: bone(u),
				},
			);
		}
}

function dew(s: Sculpt, i: number, bone: (u: number) => Binding) {
	const leaf = leaves[i];
	for (let k = 0; k < 11; k++) {
		const h = (n: number) => hash(i * 13 + k * 3 + n);
		// Leave the signs clear.
		const f = 0.12 + 0.6 * ((k + h(0)) / 11);
		const u = f < 0.32 ? f : f + 0.2;
		const r = 0.011 + 0.017 * h(1) ** 2;
		s.blob(
			skin(leaf, u, (h(2) - 0.5) * 1.2, k % 4 ? 1 : -1, v(0, 0)),
			v(r, r * 1.35, r * 0.95),
			{ color: 0xd8fff2, gloss: 1, glow: 0.4, bone: bone(u) },
			5,
			8,
		);
	}
}

/** A nodding head of seeds on a thin stalk. */
function panicle(s: Sculpt, i: number) {
	const { x, length } = stalks[i];
	const bone = along((k) => bones.stalk(i, k), stalkJoints);
	s.limb(
		[
			[x, 0, 0, 0.034],
			[x, length * 0.5, 0, 0.022],
			[x, length, 0, 0.007],
		],
		{
			color: ramp(0x1f7a49, 0x8ddf7c, 0xf4ffc0),
			pattern: surface.hair,
			glow: (u) => 0.08 + 0.35 * u,
			gloss: 0.5,
			bone,
		},
		{ rows: 40, sides: 7, caps: [0, 0], up: v(1, 0, 0) },
	);
	const seeds = 58;
	for (let k = 0; k < seeds; k++) {
		const f = k / seeds;
		const u = 0.62 + 0.38 * f;
		const a = k * 2.4;
		const out = v(Math.cos(a), 0, Math.sin(a));
		const reach = (0.13 + 0.2 * Math.sin(Math.PI * (0.18 + 0.8 * f))) * 0.95;
		const from = v(x, length * u);
		const to = from.clone().addScaledVector(out, reach);
		to.y += 0.1 + 0.12 * hash(k);
		const here = bone(u);
		s.limb(
			[
				[from.x, from.y, from.z, 0.0055],
				[(from.x + to.x) / 2, to.y - 0.02, (from.z + to.z) / 2 + 0.01, 0.0045],
				[to.x, to.y, to.z, 0.004],
			],
			{ color: 0xb8f59a, glow: 0.35, bone: here },
			{ rows: 3, sides: 3, caps: [0, 0] },
		);
		const hang = v(out.x * 0.5, 0.62, out.z * 0.5);
		for (const turn of [0, 1])
			s.leaf(
				{
					base: to,
					along: hang,
					face: turn ? out : v(-out.z, 0.1, out.x),
					length: 0.15,
					width: 0.026,
					fold: 0.9,
					rows: 5,
				},
				{
					color: ramp(0x6fbf4a, 0xf2ff9c, 0xffffe2),
					pattern: surface.hair,
					glow: (q) => 0.25 + 0.75 * q,
					gloss: 0.5,
					seed: hash(k),
					bone: here,
				},
			);
		// The awn is as fine as a hair.
		s.leaf(
			{
				base: to.clone().addScaledVector(hang, 0.12),
				along: hang,
				face: out,
				length: 0.24,
				width: 0.004,
				bend: 0.3,
				rows: 4,
				columns: 1,
			},
			{
				color: 0xf6ffd0,
				glow: 0.9,
				sway: (q) => 0.02 * q * q,
				bone: here,
			},
		);
	}
}

export function plantShape() {
	const s = new Sculpt();
	for (const i of leaves.keys()) blade(s, i);
	for (const i of stalks.keys()) panicle(s, i);
	s.placed(new Matrix4().setPosition(crown), () =>
		s.bound(bones.base, () => roots(s)),
	);
	return s.build();
}
