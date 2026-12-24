import { Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { beastEye } from "./beast-eye";
import { rig } from "./figure";
import { fang } from "./imperial-dragon-head";
import { pair, Sculpt } from "./sculpt";
import {
	type Binding,
	type Ring,
	ramp,
	sampleRings,
	surface,
} from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);

/** Places of the joints of the back, from the head to the tail. */
export const vertebrae = [0.25, -0.45, -1.05, -1.65, -2.2] as const;

/** The great fish swims along +X, about 6 units from its lip to the end of the tail veil. */
export const fishRig = () =>
	rig({
		body: { at: [vertebrae[0], 0, 0] },
		head: { parent: "body", at: [0.55, 0.02, 0] },
		jaw: { parent: "head", at: [0.72, -0.1, 0] },
		spine1: { parent: "body", at: [vertebrae[1], 0, 0] },
		spine2: { parent: "spine1", at: [vertebrae[2], 0, 0] },
		spine3: { parent: "spine2", at: [vertebrae[3], 0, 0] },
		tail: { parent: "spine3", at: [vertebrae[4], 0, 0] },
		finR: { parent: "body", at: [0.42, -0.24, 0.5] },
		finL: { parent: "body", at: [0.42, -0.24, -0.5] },
	});
export type FishRig = ReturnType<typeof fishRig>;
type Bones = FishRig["index"];

/** From the root of the tail to the upper lip. */
const trunk: readonly Ring[] = [
	[-2.5, 0.02, 0, 0.13, 0.045],
	[-2.2, 0.02, 0, 0.15, 0.085],
	[-1.65, 0.0, 0, 0.27, 0.19],
	[-1.05, -0.01, 0, 0.43, 0.34],
	[-0.45, -0.01, 0, 0.58, 0.49],
	[0.15, 0.0, 0, 0.66, 0.59],
	[0.6, 0.06, 0, 0.6, 0.62],
	[1.0, 0.16, 0, 0.43, 0.59],
	[1.36, 0.2, 0, 0.28, 0.49],
	[1.64, 0.18, 0, 0.16, 0.34],
	[1.8, 0.14, 0, 0.09, 0.2],
];
/** The lower jaw hangs under the head like the bow of a ship. */
const scoop: readonly Ring[] = [
	[0.1, -0.24, 0, 0.36, 0.5],
	[0.55, -0.27, 0, 0.38, 0.6],
	[1.0, -0.25, 0, 0.33, 0.6],
	[1.38, -0.17, 0, 0.23, 0.5],
	[1.66, -0.08, 0, 0.13, 0.35],
	[1.84, -0.01, 0, 0.06, 0.18],
];

const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** The joints that carry a place along the back. */
export function backBone(b: Bones, x: number): Binding {
	const chain = [b.body, b.spine1, b.spine2, b.spine3, b.tail];
	if (x > 0.3) return [b.body, b.head, clamp((x - 0.35) / 0.4)];
	let i = 0;
	while (i < 3 && x < vertebrae[i + 1]) i++;
	return [
		chain[i],
		chain[i + 1],
		clamp((vertebrae[i] - x) / (vertebrae[i] - vertebrae[i + 1])),
	];
}

const hide = ramp(0x02071c, 0x051a48, 0x0b3c86, 0x2374b8, 0x6fb6d8, 0xb4dcea);
const veilBlue = ramp(0x07265e, 0x1059a8, 0x2f9be0, 0x9fe6ff);
const gilt = ramp(0x8a5a12, 0xf0b53a, 0xfff2bf);

function hull(s: Sculpt, b: Bones) {
	const at = (u: number) => sampleRings(trunk, u);
	s.limb(
		trunk,
		{
			// Night blue on the back, then sea blue, then the pale belly.
			color: (u, a) => {
				const low = Math.abs(2 * a - 1);
				return hide(clamp(low * 0.98 - 0.06 + 0.03 * Math.sin(u * 37)));
			},
			pattern: surface.scales,
			cells: [40, 30],
			gloss: 0.75,
			glow: (_, a) => 0.05 + 0.1 * Math.abs(2 * a - 1) ** 3,
			bone: (u) => backBone(b, at(u)[0]),
		},
		{ rows: 84, sides: 44, caps: [0.02, 0.07] },
	);
	// Grooves run along the throat and open when the jaw drops.
	const bow = (u: number) => sampleRings(scoop, u);
	s.limb(
		scoop,
		{
			color: (u, a) => {
				const groove = 0.5 + 0.5 * Math.cos((2 * a - 1) * Math.PI * 34);
				const low = Math.abs(2 * a - 1);
				return hide(clamp(0.52 + 0.46 * low - 0.26 * groove * low + 0.04 * u));
			},
			gloss: 0.7,
			glow: (_, a) => 0.05 + 0.1 * Math.abs(2 * a - 1) ** 2,
			bone: (u) => [b.body, b.jaw, clamp((bow(u)[0] - 0.12) / 0.55)],
		},
		{
			rows: 34,
			sides: 136,
			caps: [0.03, 0.06],
			profile: (u, angle) => {
				const low = Math.max(0, Math.cos(angle)) ** 0.7;
				return 1 - 0.035 * low * (0.5 + 0.5 * Math.cos(angle * 34)) * (1 - u);
			},
		},
	);
}

/** Flesh of the mouth, thick lips and two rows of small teeth. */
function mouth(s: Sculpt, b: Bones) {
	const flesh = {
		color: ramp(0x2a0a2c, 0x8c2a52, 0xd8607c),
		pattern: surface.flesh,
		gloss: 0.9,
	};
	s.bound(b.jaw, () =>
		s.blob(v(1.08, -0.06, 0), v(0.7, 0.07, 0.5), flesh, 14, 24),
	);
	s.bound(b.head, () =>
		s.blob(v(1.08, 0.0, 0), v(0.68, 0.07, 0.5), flesh, 14, 24),
	);
	/** A half ring round the front of the mouth, from one corner to the other. */
	const lip = (u: number, y: number, grow: number) => {
		const a = (u - 0.5) * Math.PI;
		return v(
			0.72 + 1.12 * Math.cos(a) ** 0.72 * grow,
			y + 0.15 * Math.cos(a) - 0.05 * Math.cos(2 * a),
			0.585 * grow * Math.sign(a) * Math.abs(Math.sin(a)) ** 0.85,
		);
	};
	for (const [bone, y, thick, tooth] of [
		[b.head, -0.015, 0.032, -1],
		[b.jaw, -0.105, 0.036, 1],
	] as const)
		s.bound(bone, () => {
			s.limb(
				Array.from({ length: 21 }, (_, i): Ring => {
					const p = lip(i / 20, y, 1);
					return [p.x, p.y, p.z, thick];
				}),
				{ color: 0x3f8fc8, gloss: 0.85, glow: 0.05 },
				{ rows: 48, sides: 10 },
			);
			for (let i = 0; i < 30; i++) {
				const p = lip(0.07 + (0.86 * i) / 29, y, 0.95);
				const long = 0.085 + 0.045 * hash(i + 4);
				fang(s, p, p.clone().add(v(-0.02, tooth * long, 0)), 0.021, v(0.01, 0));
			}
		});
}

interface Veil {
	from: Vector3;
	to: Vector3;
	/** Way and length of the first and the last ray. */
	first: Vector3;
	last: Vector3;
	long: readonly [number, number];
	/** Bends the free edge. */
	droop: Vector3;
	rays: number;
	bone: Binding;
	color?: (u: number) => ReturnType<typeof veilBlue>;
	sway?: number;
	rows?: number;
}
/** A long fin: a rippling skin with a scalloped edge, spread over tapering rays. */
function veil(s: Sculpt, o: Veil) {
	const { rays, sway = 0.12, rows = 16, color = veilBlue } = o;
	const place = (u: number, w: number, out: Vector3) => {
		const along = o.first.clone().lerp(o.last, w).normalize();
		const far =
			(o.long[0] + (o.long[1] - o.long[0]) * w) *
			(0.9 + 0.1 * Math.cos(w * rays * Math.PI * 2));
		return out
			.copy(o.from)
			.lerp(o.to, w)
			.addScaledVector(along, far * u)
			.addScaledVector(o.droop, u * u);
	};
	const thick = new Vector3()
		.crossVectors(o.first, o.to.clone().sub(o.from))
		.normalize();
	const move = (u: number) => sway * u * u;
	s.patch(
		rows,
		rays * 5,
		(u, w, out) => {
			place(u, w, out).addScaledVector(
				thick,
				0.05 * u * Math.sin(w * rays * Math.PI * 2 + u * 2.5),
			);
		},
		{
			color: (u, w) =>
				color(
					clamp(
						0.05 + 0.85 * u + 0.1 * Math.cos((w ?? 0) * rays * Math.PI * 2),
					),
				),
			glow: (u) => 0.05 + 0.55 * u ** 3,
			gloss: 0.55,
			sway: move,
			bone: o.bone,
			seed: 0.4,
		},
	);
	const p = new Vector3();
	for (let i = 0; i <= rays; i++)
		s.limb(
			[0, 0.35, 0.7, 1].map((u): Ring => {
				place(u * 0.97, i / rays, p);
				return [p.x, p.y, p.z, 0.021 * (1 - 0.8 * u) + 0.002];
			}),
			{
				color: gilt,
				gloss: 0.8,
				glow: (u) => 0.12 + 0.4 * u,
				sway: move,
				bone: o.bone,
				seed: 0.4,
			},
			{ rows: 11, sides: 5 },
		);
}

function fins(s: Sculpt, b: Bones) {
	veil(s, {
		from: v(0.55, 0.62),
		to: v(-1.55, 0.27),
		first: v(-0.75, 0.9),
		last: v(-1, 0.5),
		long: [0.78, 0.62],
		droop: v(-0.35, -0.05),
		rays: 13,
		bone: b.spine1,
		sway: 0.06,
	});
	// The tail opens in four veils, two upright like a carp's and two flat like a whale's.
	for (const [first, last, long, droop] of [
		[v(-0.35, 1), v(-1, 0.16), [1.55, 0.95], v(-0.75, 0.05)],
		[v(-0.35, -1), v(-1, -0.16), [1.45, 0.95], v(-0.75, -0.05)],
		[v(-0.45, 0.06, 1), v(-1, 0, 0.16), [1.2, 0.85], v(-0.6, -0.12)],
		[v(-0.45, 0.06, -1), v(-1, 0, -0.16), [1.2, 0.85], v(-0.6, -0.12)],
	] as const)
		veil(s, {
			from: v(-2.3, 0.02).addScaledVector(first, 0.08),
			to: v(-2.5, 0.02),
			first,
			last,
			long,
			droop,
			rays: 9,
			bone: b.tail,
			sway: 0.16,
			rows: 20,
		});
	veil(s, {
		from: v(-1.1, -0.42),
		to: v(-1.65, -0.26),
		first: v(-0.7, -1),
		last: v(-1, -0.4),
		long: [0.62, 0.4],
		droop: v(-0.3, 0),
		rays: 6,
		bone: b.spine2,
		sway: 0.06,
	});
	pair(s, (side) => {
		veil(s, {
			from: v(0.62, -0.26, 0.54),
			to: v(0.1, -0.34, 0.5),
			first: v(-0.35, -0.16, 1),
			last: v(-1, -0.25, 0.35),
			long: [1.95, 1.05],
			droop: v(-0.75, -0.2, 0.1),
			rays: 11,
			bone: side > 0 ? b.finR : b.finL,
			sway: 0.14,
			rows: 22,
		});
		veil(s, {
			from: v(-0.35, -0.5, 0.24),
			to: v(-0.75, -0.46, 0.2),
			first: v(-0.6, -0.7, 0.7),
			last: v(-1, -0.4, 0.3),
			long: [0.75, 0.5],
			droop: v(-0.3, -0.05, 0.05),
			rays: 6,
			bone: b.spine1,
			sway: 0.07,
		});
	});
}

/** Gill plates, golden eyes and the long feelers of an old carp. */
function face(s: Sculpt, b: Bones) {
	pair(s, () => {
		s.bound(b.head, () => {
			beastEye(s, {
				at: v(1.14, 0.3, 0.475),
				look: v(0.32, 0.2, 0.92),
				up: v(-0.05, 1, 0),
				radius: 0.092,
				color: 0xffc62e,
				glow: 1.6,
				lid: { color: 0x2b78bd, pattern: surface.scales, gloss: 0.6 },
				upper: 0.42,
				lower: 0.24,
				slant: 0.24,
			});
			// A ridge of gilded plates over the brow.
			for (let i = 0; i < 7; i++)
				s.leaf(
					{
						base: v(1.38 - 0.1 * i, 0.37 + 0.026 * i, 0.4 + 0.012 * i),
						along: v(-1, 0.42, 0.24),
						face: v(0.1, 0.8, 0.6),
						length: 0.19 + 0.025 * i,
						width: 0.036,
						bend: 0.14,
						rows: 7,
					},
					{
						color: gilt,
						pattern: surface.horn,
						gloss: 0.9,
						glow: (u) => 0.06 + 0.25 * u,
					},
				);
		});
		// The gill cover is a pair of crescents edged with gold.
		for (const [k, x] of [0.52, 0.3].entries()) {
			const edge = (w: number) => {
				const a = (w - 0.5) * 2.1;
				return v(
					x - 0.36 * Math.cos(a) + 0.13,
					0.02 + 0.5 * Math.sin(a),
					0.645 * Math.sqrt(1 - (0.62 * Math.sin(a)) ** 2) - 0.02 * k,
				);
			};
			s.patch(
				8,
				24,
				(u, w, out) => {
					out.copy(edge(w));
					out.x += 0.24 * (1 - u);
					out.z -= 0.075 * (1 - u) ** 2;
				},
				{
					color: (u) => hide(0.28 + 0.3 * u),
					pattern: surface.horn,
					gloss: 0.8,
					bone: b.body,
				},
			);
			s.limb(
				Array.from({ length: 13 }, (_, i): Ring => {
					const p = edge(i / 12);
					return [p.x, p.y, p.z, 0.02 - 0.014 * Math.abs(i / 6 - 1)];
				}),
				{ color: gilt, gloss: 0.9, glow: 0.3, bone: b.body },
				{ rows: 26, sides: 7 },
			);
		}
		for (const [x, y, z, long, lift] of [
			[1.66, 0.12, 0.24, 2.3, 0.35],
			[1.5, 0.06, 0.38, 1.7, -0.1],
			[1.6, -0.2, 0.22, 1.2, -0.5],
		] as const)
			s.limb(
				[0, 0.2, 0.45, 0.72, 1].map(
					(u): Ring => [
						x + 0.3 * Math.sin(u * 2.6) - long * u * u * 0.85,
						y + lift * u + 0.12 * Math.sin(u * 7),
						z + 0.42 * u * long * 0.55,
						0.032 * (1 - u) ** 0.7 + 0.004,
					],
				),
				{
					color: gilt,
					gloss: 0.8,
					glow: (u) => 0.12 + 0.7 * u * u,
					sway: (u) => 0.16 * u * u,
					bone: y < 0 ? b.jaw : b.head,
					seed: long / 3,
				},
				{ rows: 26, sides: 7, caps: [0, 0.03] },
			);
	});
}

/** Constellations shine through the skin of the back. */
function stars(s: Sculpt, b: Bones) {
	const spot = (u: number, a: number) => {
		const [x, y, , high, wide] = sampleRings(trunk, u);
		return v(x, y + 1.004 * high * Math.cos(a), 1.004 * wide * Math.sin(a));
	};
	const shine = { color: 0xd6f3ff, gloss: 0.2 };
	for (let group = 0; group < 11; group++) {
		let last: Vector3 | undefined;
		const [u0, a0] = [
			0.2 + 0.062 * group,
			(group % 2 ? 1 : -1) * (0.25 + 0.6 * hash(group + 3)),
		];
		for (let i = 0; i < 6; i++) {
			const h = hash(group * 13 + i);
			const p = spot(
				u0 + 0.02 * i + 0.018 * (h - 0.5),
				a0 + 0.85 * (hash(group * 17 + i + 50) - 0.5),
			);
			const bone = backBone(b, p.x);
			const r = 0.012 + 0.018 * h * h;
			s.blob(p, v(r, r, r), { ...shine, glow: 1.6, bone }, 5, 7);
			if (last && i !== 4)
				s.limb(
					[last, last.clone().lerp(p, 0.5).multiplyScalar(1.006), p].map(
						(q): Ring => [q.x, q.y, q.z, 0.0042],
					),
					{ ...shine, glow: 0.55, bone },
					{ rows: 4, sides: 4 },
				);
			last = p;
		}
	}
	for (let i = 0; i < 170; i++) {
		const p = spot(0.08 + 0.72 * hash(i + 90), 2.5 * (hash(i + 7) - 0.5));
		const r = 0.004 + 0.009 * hash(i + 33) ** 3;
		s.blob(
			p,
			v(r, r, r),
			{ ...shine, glow: 1.3, bone: backBone(b, p.x) },
			3,
			5,
		);
	}
}

export function fishShape() {
	const s = new Sculpt();
	const { index } = fishRig();
	hull(s, index);
	mouth(s, index);
	fins(s, index);
	face(s, index);
	stars(s, index);
	return s.build();
}
