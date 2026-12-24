import { Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { core, oldWood, smooth } from "./divine-willow-wood";
import { type Joint, rig } from "./figure";
import { Sculpt } from "./sculpt";
import { type Ring, ramp, surface } from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
const { sin, cos, PI } = Math;

/** Joints along a bough, as shares of its length. */
const knots = [0, 0.2, 0.42, 0.64, 0.84] as const;
export const boughs = Array.from({ length: 11 }, (_, i) => {
	// More of them reach forward and to the sides than back.
	const angle = [
		0.15, -0.55, 0.78, 1.5, -1.2, -1.85, 2.15, 2.75, -2.5, 3.5, 0.45,
	][i];
	const high = i % 3 === 1;
	return {
		angle,
		long: (high ? 1.7 : 2.35) + 0.5 * hash(i + 2),
		rise: (high ? 2.35 : 1.6) + 0.45 * hash(i + 7),
		thick: 0.1 + 0.045 * hash(i + 4),
		start: 2.05 + 0.32 * hash(i + 13),
	};
});

/** A point along a bough. It climbs, arches over and hangs at its end. */
function reach(i: number, s: number, out = v(0, 0)) {
	const { angle, long, rise, start } = boughs[i];
	const d = 0.1 + long * (0.12 * s + 0.88 * s ** 1.45);
	const a = angle + 0.4 * sin(s * 3.6 + i * 1.7) * s;
	core(start, out);
	out.x += d * cos(a);
	out.y += rise * sin(2.25 * s ** 0.92) + 0.06 * sin(s * 13 + i * 2);
	out.z += d * sin(a);
	return out;
}

type Bough = `bough${number}`;
type Name = "root" | "roots" | "trunk" | "crown" | Bough;
export const boughName = (i: number, k: number): Bough => `bough${i * 5 + k}`;
export const willowRig = () => {
	const skeleton: Record<string, Joint> = {
		root: { at: [0, 0, 0] },
		roots: { parent: "root", at: [0, 0, 0] },
		trunk: { parent: "root", at: [0, 0, 0] },
		crown: { parent: "trunk", at: [0, 2.1, 0] },
	};
	for (const i of boughs.keys())
		for (const [k, s] of knots.entries()) {
			const p = reach(i, s);
			skeleton[boughName(i, k)] = {
				parent: k ? boughName(i, k - 1) : "crown",
				at: [p.x, p.y, p.z],
			};
		}
	return rig(skeleton as Record<Name, Joint>);
};
export type WillowRig = ReturnType<typeof willowRig>;

/** Two joints of a bough that hold a point, and the weight of the second. The bend spreads
 * from the middle of one stretch to the middle of the next. */
export function held(s: number): [number, number, number] {
	const middle = (k: number) => (knots[k] + (knots[k + 1] ?? 1.05)) / 2;
	let k = 0;
	while (k < 4 && s > middle(k)) k++;
	if (k === 0) return [0, 0, 0];
	return [k - 1, k, smooth(middle(k - 1), middle(k), s)];
}

/** Places where shoots hang: a point of the resting shape and the bough that carries it. */
export interface Anchor {
	at: Vector3;
	bough: number;
	/** Place along the bough. */
	s: number;
}
/** Twigs leave a bough to both sides and droop. */
const twigs = boughs.flatMap((_, bough) =>
	Array.from({ length: 7 }, (_, k) => {
		const s = 0.36 + 0.095 * k;
		const base = reach(bough, s);
		const ahead = reach(bough, s + 0.04)
			.sub(base)
			.normalize();
		const side = v(-ahead.z, 0, ahead.x)
			.normalize()
			.multiplyScalar(k % 2 ? 1 : -1);
		const long = (0.42 + 0.42 * hash(bough * 7 + k)) * (1.1 - 0.4 * s);
		const point = (u: number) =>
			base
				.clone()
				.addScaledVector(ahead, long * 0.62 * u)
				.addScaledVector(side, long * u * (0.95 - 0.2 * u))
				.add(v(0, long * (0.42 * u - 0.78 * u * u)));
		return { bough, s, point, long };
	}),
);
export const anchors: Anchor[] = [
	...twigs.flatMap(({ bough, s, point }) => [
		{ at: point(1), bough, s },
		{ at: point(0.55), bough, s },
	]),
	...boughs.flatMap((_, bough) =>
		[0.72, 0.86, 1].map((s) => ({ at: reach(bough, s), bough, s })),
	),
];

const bark = ramp(0x2b1a0d, 0x6a4a28, 0x8d9a4a, 0x6fd06a);
const leafy = ramp(0x0f5a34, 0x2fae5c, 0xa6f07a);

function leaf(
	s: Sculpt,
	base: Vector3,
	along: Vector3,
	seed: number,
	size: number,
) {
	s.leaf(
		{
			base,
			along,
			face: v(0.25 * sin(seed * 40), 1, 0.25 * cos(seed * 40)),
			length: size,
			width: size * 0.105,
			bend: -0.2 - 0.2 * seed,
			curl: 0.3 * (hash(seed * 91) - 0.5),
			fold: 0.45,
			rows: 4,
		},
		{
			color: (u) => leafy(0.25 + 0.55 * u + 0.3 * seed),
			pattern: surface.feather,
			gloss: 0.6,
			glow: (u) => 0.12 + 0.34 * u,
			sway: (u) => 0.02 * u * u,
			seed,
		},
	);
}

function crown(s: Sculpt, index: WillowRig["index"]) {
	const bone =
		(i: number) =>
		(u: number): [number, number, number] => {
			const [a, b, w] = held(u);
			return [index[boughName(i, a)], index[boughName(i, b)], w];
		};
	for (const [i, { thick, angle }] of boughs.entries()) {
		const rings = Array.from({ length: 15 }, (_, k): Ring => {
			const u = k / 14;
			const p = reach(i, u);
			const r = thick * (1 - u) ** 0.8 + 0.014 + 0.012 * sin(u * 26 + i);
			return [p.x, p.y, p.z, r];
		});
		s.limb(
			rings,
			{
				color: (u, a) => bark(0.12 + 0.85 * u + 0.16 * sin(a * 25 + u * 30)),
				pattern: surface.fur,
				cells: [6, 1.6],
				gloss: 0.08,
				glow: (u) => 0.02 + 0.22 * u * u,
				bone: bone(i),
			},
			{
				rows: 52,
				sides: 13,
				caps: [0, 0.03],
				up: v(-sin(angle), 0, cos(angle)),
				profile: (u, a) => 1 + 0.24 * Math.abs(sin(2.5 * a + 9 * u)) * (1 - u),
			},
		);
		// New leaves stand along the bough itself.
		for (let k = 0; k < 34; k++) {
			const at = 0.24 + (0.74 * k) / 34;
			const base = reach(i, at);
			const turn = k * 2.4 + i;
			const along = reach(i, at + 0.05)
				.sub(base)
				.normalize()
				.add(v(0.9 * cos(turn), 0.55 * sin(turn), 0.9 * sin(turn + PI)));
			s.bound(bone(i)(at), () =>
				leaf(s, base, along, hash(i * 41 + k), 0.15 + 0.1 * hash(k)),
			);
		}
	}
	for (const [n, { bough, s: place, point, long }] of twigs.entries())
		s.bound(bone(bough)(place), () => {
			s.limb(
				Array.from({ length: 6 }, (_, k): Ring => {
					const p = point(k / 5);
					return [p.x, p.y, p.z, 0.032 * (1 - k / 5) + 0.008];
				}),
				{
					color: (u) => bark(0.55 + 0.45 * u),
					pattern: surface.fur,
					cells: [2, 1],
					gloss: 0.3,
					glow: 0.12,
				},
				{ rows: 12, sides: 7, caps: [0, 0.04], up: v(1, 0, 0) },
			);
			const count = Math.round(10 + 8 * long);
			for (let k = 0; k < count; k++) {
				const u = (k + 0.6) / count;
				const base = point(u);
				const turn = k * 2.4 + n;
				const along = point(u + 0.06)
					.sub(base)
					.normalize()
					.add(v(0.75 * cos(turn), -0.35 + 0.5 * sin(turn), 0.75 * sin(turn)));
				leaf(s, base, along, hash(n * 23 + k), 0.13 + 0.09 * hash(k + n));
			}
		});
}

/** The living tree and its burnt side. Both follow the same bones. */
function wood() {
	const { index } = willowRig();
	const [sound, ash] = [new Sculpt(), new Sculpt()];
	oldWood(sound, ash, { roots: index.roots, trunk: index.trunk });
	crown(sound, index);
	return { sound, ash };
}
let halves: ReturnType<typeof wood> | undefined;
export function willowShape() {
	halves = wood();
	return halves.sound.build();
}
export function emberShape() {
	return (halves ?? wood()).ash.build();
}
