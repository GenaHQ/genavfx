import { Matrix4, Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { dragonHead, fang } from "./imperial-dragon-head";
import { aim, Sculpt } from "./sculpt";
import { type Binding, ramp, spike, surface } from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);

/** Joints along the back. The head follows them. */
export const spine = 34;
/** Resting length of the body along -X. */
export const length = 12.4;
export const bones = {
	head: spine,
	jaw: spine + 1,
	/** Upper leg, lower leg and foot for each of four legs. */
	leg: (i: number) => spine + 2 + i * 3,
	count: spine + 2 + 12,
};
/** Where each pair of legs hangs, as a share of the length, and its side. */
export const legs = [
	{ at: 0.21, side: 1 },
	{ at: 0.225, side: -1 },
	{ at: 0.6, side: 1 },
	{ at: 0.615, side: -1 },
] as const;
export const thigh = 0.62;
export const shin = 0.58;

const crimson = ramp(0x7d0f06, 0xd3380c, 0xf08a1d);
const gold = ramp(0xb86a0c, 0xffc441, 0xffedaa);
const fire = ramp(0x6d0604, 0xd9260a, 0xff901f, 0xffe98c);

/** Radius of the body, from the neck at 0 to the tail at 1. */
export function girth(u: number) {
	const neck = 0.25 + 0.12 * Math.min(1, u / 0.2) ** 1.4;
	return neck * (1 - Math.max(0, (u - 0.3) / 0.7) ** 1.35 * 0.9);
}

function along(u: number): Binding {
	const at = Math.min(spine - 1.001, u * (spine - 1));
	const i = Math.floor(at);
	return [i, i + 1, at - i];
}

function trunk(s: Sculpt) {
	const point = (from: number, to: number, belly: boolean) => {
		return (u: number, w: number, out: Vector3) => {
			const a = (from + (to - from) * w) * Math.PI * 2;
			const r = girth(u);
			// A slight keel along the back and a flatter underside.
			const back = Math.max(0, -Math.cos(a));
			const swell = 1 + 0.1 * back ** 6 - 0.08 * Math.max(0, Math.cos(a)) ** 2;
			const rib = belly ? 1.025 : 1;
			out.set(
				-length * u,
				-Math.cos(a) * r * swell * rib,
				Math.sin(a) * r * 0.94 * rib,
			);
		};
	};
	s.patch(260, 26, point(0.13, 0.87, false), {
		color: (u, w) => {
			const crest = 1 - Math.abs(2 * w - 1);
			return crimson(
				0.92 - 0.95 * crest ** 0.8 + 0.12 * Math.sin(u * 90) * (1 - crest),
			);
		},
		pattern: surface.scales,
		cells: [112, 17],
		gloss: 0.6,
		glow: 0.05,
		bone: along,
	});
	s.patch(230, 10, point(-0.145, 0.145, true), {
		color: (_, w) => gold(0.34 + 0.5 * Math.sin(w * Math.PI)),
		pattern: surface.plates,
		cells: [104, 1],
		gloss: 0.6,
		glow: 0.12,
		bone: along,
	});
}

function crest(s: Sculpt) {
	// Flame-shaped fins overlap along the back, tall behind the shoulders.
	const fins = 96;
	for (let i = 0; i < fins; i++) {
		const u = 0.012 + (i / fins) * 0.965;
		const tall = 0.24 + 0.27 * Math.sin(Math.PI * Math.min(1, u * 1.25)) ** 0.7;
		for (const lean of i % 2 ? [0] : [-1, 1])
			s.leaf(
				{
					base: v(-length * u, girth(u) * (lean ? 0.99 : 1.03), 0.035 * lean),
					along: v(-0.95, lean ? 0.72 : 1, 0.34 * lean),
					face: v(0.05, 0.02 * lean, 1),
					length: tall * (lean ? 0.72 : 1) * (0.86 + 0.28 * hash(i)),
					width: 0.082,
					curl: 0.34,
					fold: 0.12,
					outline: spike,
					rows: 6,
				},
				{
					color: fire,
					pattern: surface.hair,
					glow: (x) => 0.12 + 0.75 * x * x,
					sway: (x) => 0.035 * x * x,
					bone: along(u),
					seed: hash(i + 40),
				},
			);
	}
	// Tufts of flame stream from the flanks.
	for (let i = 0; i < 58; i++) {
		const u = 0.05 + (i / 58) * 0.9;
		for (const side of [-1, 1])
			s.leaf(
				{
					base: v(-length * u, -0.42 * girth(u), side * girth(u) * 0.84),
					along: v(-1, -0.16 + 0.3 * hash(i), side * 0.42),
					face: v(0.3, 0.2, side),
					length: (0.24 + 0.22 * hash(i + 6)) * (1 - 0.35 * u),
					width: 0.034,
					bend: -0.16,
					curl: 0.4 * (hash(i + 2) - 0.4),
					rows: 6,
				},
				{
					color: (x) => gold(0.2 + 0.8 * x),
					pattern: surface.hair,
					glow: (x) => 0.1 + 0.6 * x,
					sway: (x) => 0.04 * x * x,
					bone: along(u),
					seed: hash(i + 90),
				},
			);
	}
	// The tail ends in a burning plume.
	for (let i = 0; i < 46; i++) {
		const a = i * 2.4;
		const spread = Math.sqrt(i / 46);
		s.leaf(
			{
				base: v(-length * (0.965 + 0.03 * hash(i)), 0, 0),
				along: v(-1, 0.62 * spread * Math.cos(a), 0.36 * spread * Math.sin(a)),
				face: v(0, Math.sin(a), Math.cos(a)),
				length: 0.75 + 0.85 * hash(i + 3) * (1.2 - spread),
				width: 0.09,
				bend: 0.2 * (hash(i + 8) - 0.5),
				curl: 0.5 * (hash(i + 9) - 0.5),
				rows: 9,
			},
			{
				color: fire,
				pattern: surface.hair,
				glow: (x) => 0.2 + 0.8 * x,
				sway: (x) => 0.12 * x * x,
				bone: spine - 1,
				seed: hash(i + 7),
			},
		);
	}
}

// A leg hangs along -Y from its hip. The rig turns it into place.
function leg(s: Sculpt, i: number) {
	const { at, side } = legs[i];
	const [upper, lower, foot] = [0, 1, 2].map((k) => bones.leg(i) + k);
	const hip = v(-length * at, -0.1, side * girth(at) * 0.72);
	const hide = {
		pattern: surface.scales,
		gloss: 0.55,
		color: (u: number, a: number) =>
			crimson(0.2 + 0.4 * u + 0.35 * Math.cos(a * 6.283)),
	};
	s.placed(new Matrix4().setPosition(hip), () => {
		s.limb(
			[
				[0.06, 0.1, 0, 0.17, 0.16],
				[0.04, -0.12, 0, 0.215, 0.165],
				[0.0, -0.38, 0, 0.145, 0.115],
				[-0.02, -thigh, 0, 0.095, 0.085],
			],
			{ ...hide, cells: [11, 13], bone: upper },
			{ rows: 22, sides: 16, up: v(-1, 0, 0) },
		);
		s.limb(
			[
				[-0.02, -thigh + 0.05, 0, 0.1, 0.09],
				[0.01, -thigh - 0.16, 0, 0.105, 0.085],
				[0, -thigh - 0.42, 0, 0.062, 0.058],
				[0, -thigh - shin, 0, 0.066, 0.075],
			],
			{ ...hide, cells: [11, 9], bone: lower },
			{ rows: 20, sides: 14, up: v(-1, 0, 0) },
		);
		// Flames at the shoulder and the elbow.
		for (let k = 0; k < 22; k++) {
			const elbow = k >= 10;
			const h = hash(k + i * 31);
			s.leaf(
				{
					base: elbow
						? v(-0.08, -thigh - 0.03 + 0.12 * (h - 0.5), 0.05 * (hash(k) - 0.5))
						: v(-0.02 - 0.1 * h, 0.02 - 0.24 * hash(k + 3), side * 0.14),
					along: v(-1, 0.3 + 0.5 * (h - 0.3), side * (elbow ? 0.25 : 0.5) * h),
					face: v(0.2, 0.3, side),
					length: 0.3 + 0.36 * hash(k + 11),
					width: 0.045,
					bend: -0.12,
					curl: 0.5 * (hash(k + 17) - 0.4),
					rows: 7,
				},
				{
					color: fire,
					pattern: surface.hair,
					glow: (x) => 0.15 + 0.7 * x * x,
					sway: (x) => 0.05 * x * x,
					bone: elbow ? lower : upper,
					seed: h,
				},
			);
		}
		// Five claws, the mark of an imperial dragon: four forward and one behind.
		const ankle = v(0, -thigh - shin, 0);
		s.bound(foot, () => {
			s.blob(
				ankle.clone().add(v(0.05, -0.03, 0)),
				v(0.12, 0.075, 0.105),
				{ ...hide, cells: [6, 12] },
				10,
				14,
			);
			for (let k = 0; k < 5; k++) {
				const back = k === 4;
				const a = back ? Math.PI : (k - 1.5) * 0.44;
				const reach = back ? 0.17 : 0.25 - 0.018 * Math.abs(k - 1.5);
				s.placed(aim(ankle, v(Math.cos(a), 0, Math.sin(a)), v(0, 1, 0)), () => {
					s.limb(
						[
							[0.04, -0.02, 0, 0.05, 0.043],
							[reach * 0.55, 0.045, 0, 0.044, 0.038],
							[reach, 0.005, 0, 0.042, 0.037],
							[reach + 0.05, -0.05, 0, 0.034, 0.032],
						],
						{ ...hide, cells: [9, 7] },
						{ rows: 14, sides: 10 },
					);
					fang(
						s,
						v(reach + 0.04, -0.035, 0),
						v(reach + 0.15, -0.22, 0),
						0.033,
						v(0.075, 0.045),
						ramp(0x3a1b08, 0xffca63, 0xfffbe0),
						0.25,
					);
				});
			}
		});
	});
}

export function dragonShape() {
	const s = new Sculpt();
	trunk(s);
	crest(s);
	for (const i of legs.keys()) leg(s, i);
	dragonHead(s, { neck: 0, head: bones.head, jaw: bones.jaw });
	return s.build();
}
