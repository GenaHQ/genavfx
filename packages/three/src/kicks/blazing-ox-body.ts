import { Color, type Vector3 } from "three";
import { cos, hash, PI, sin } from "../ultimate-palette";
import { type Flank, type Muscle, muscleMesh } from "../summon/muscle-field";
import { type Hide, pair, Sculpt } from "../summon/sculpt";
import { ramp, type Ring, surface } from "../summon/sculpt-brush";
import {
	type HoofedBones,
	hoofedLegs,
	hoofedRig,
	hooves,
	mix,
	spine,
} from "./hoofed";
import { v } from "./kick-kit";

const fire = ramp(0xff3a08, 0xff8a1c, 0xffe27a),
	horn = ramp(0x2c1510, 0x8a3516, 0xffb347, 0xfff3b8);

function flesh(b: HoofedBones): Muscle[] {
	const bone = spine(b);
	const nape = ({ x }: Vector3) => mix(b.neck, b.head, (x - 1) / 0.24);
	const both = (build: (s: 1 | -1) => Muscle) => [build(1), build(-1)];
	return [
		{ bone, at: [0.34, 1.08, 0], radii: [0.66, 0.5, 0.42], pitch: 0.05 },
		{
			bone,
			from: [0.1, 1.04, 0, 0.43],
			to: [-0.62, 1.1, 0, 0.36],
			wide: 0.95,
			blend: 0.2,
		},
		{ bone, at: [-0.76, 1.13, 0], radii: [0.42, 0.38, 0.34], blend: 0.16 },
		// The hump over the withers makes it heavy in front.
		{
			bone,
			at: [0.52, 1.46, 0],
			radii: [0.4, 0.27, 0.2],
			pitch: 0.12,
			blend: 0.2,
		},
		{
			bone,
			from: [0.2, 1.5, 0, 0.12],
			to: [-0.95, 1.42, 0, 0.09],
			blend: 0.14,
		},
		{
			bone,
			from: [0.62, 1.26, 0, 0.4],
			to: [1.08, 1.32, 0, 0.29],
			wide: 0.86,
			blend: 0.18,
		},
		// The dewlap swings below the throat.
		{
			bone,
			from: [0.82, 0.86, 0, 0.1],
			to: [1.14, 1.06, 0, 0.08],
			wide: 0.5,
			blend: 0.16,
		},
		{
			bone: nape,
			from: [1.06, 1.36, 0, 0.26],
			to: [1.24, 1.36, 0, 0.23],
			blend: 0.1,
		},
		// The skull: a broad forehead, brows and a square muzzle.
		{
			bone: b.head,
			at: [1.3, 1.35, 0],
			radii: [0.2, 0.21, 0.225],
			blend: 0.09,
		},
		{
			bone: b.head,
			from: [1.36, 1.27, 0, 0.17],
			to: [1.6, 1.02, 0, 0.125],
			wide: 1.02,
			blend: 0.09,
		},
		{
			bone: b.head,
			at: [1.645, 0.985, 0],
			radii: [0.12, 0.115, 0.15],
			blend: 0.05,
		},
		...both((s) => ({
			bone: b.head,
			at: [1.4, 1.415, 0.135 * s],
			radii: [0.1, 0.05, 0.07],
			pitch: -0.5,
			blend: 0.05,
		})),
		...both((s) => ({
			bone: b.head,
			at: [1.36, 1.17, 0.12 * s],
			radii: [0.14, 0.13, 0.08],
			blend: 0.06,
		})),
		...both((s) => ({
			bone: b.head,
			carve: true,
			at: [1.735, 1.02, 0.068 * s],
			radii: [0.045, 0.034, 0.032],
			blend: 0.02,
		})),
		...both((s) => ({
			bone: b.head,
			carve: true,
			at: [1.445, 1.36, 0.165 * s],
			radii: [0.05, 0.036, 0.05],
			blend: 0.025,
		})),
		...hoofedLegs(1, b, 1.12),
		...hoofedLegs(-1, b, 1.12),
		{
			bone: b.tail0,
			from: [-1.06, 1.26, 0, 0.08],
			to: [-1.26, 0.96, 0, 0.05],
			blend: 0.08,
		},
		{
			bone: b.tail1,
			from: [-1.26, 0.96, 0, 0.05],
			to: [-1.36, 0.66, 0, 0.04],
			blend: 0.03,
		},
	];
}

const coal = new Color(0x7c2410),
	lava = new Color(0xe25418),
	coat = new Color();
/** Black rock with fire in its cracks, hottest in the chest and the head. */
function hide({ position: p, normal: n, hollow }: Flank): Hide {
	const heart = Math.max(0, 1 - Math.hypot(p.x - 0.6, p.y - 1.1) / 1.2);
	coat.copy(coal).lerp(lava, 0.25 + 0.55 * heart + 0.2 * Math.max(0, -n.y));
	return {
		color: coat,
		pattern: surface.vein,
		side: 0.5,
		glow: hollow ? 1.6 : 0.25 + 0.55 * heart,
		gloss: 0.3,
		fur: 0,
	};
}

/** Horns that sweep out, forwards and up, wider than the shoulders. */
function horns(s: Sculpt, b: HoofedBones) {
	const rings: Ring[] = [
		[1.24, 1.5, 0.13, 0.092],
		[1.26, 1.56, 0.33, 0.098],
		[1.34, 1.58, 0.56, 0.088],
		[1.5, 1.66, 0.72, 0.07],
		[1.7, 1.82, 0.74, 0.046],
		[1.86, 2.02, 0.66, 0.014],
	];
	pair(s, () => {
		s.limb(
			rings,
			{
				color: (u) => horn(u),
				pattern: surface.horn,
				glow: (u) => 0.9 * u ** 3,
				gloss: 0.7,
				bone: b.head,
			},
			{ rows: 26, sides: 14, caps: [0, 0.04] },
		);
		// A leaf-shaped ear hangs under the horn.
		s.leaf(
			{
				base: v(1.2, 1.4, 0.19),
				along: v(-0.25, -0.16, 1),
				face: v(0.6, 0.7, 0.1),
				length: 0.34,
				width: 0.085,
				bend: -0.2,
				fold: 0.6,
				rows: 8,
				columns: 4,
			},
			{ color: 0x9c3514, pattern: surface.fur, bone: b.head },
		);
		// Eyes like coals.
		s.blob(
			v(1.452, 1.362, 0.157),
			v(0.034, 0.03, 0.03),
			{ color: 0xffd24a, glow: 3, gloss: 1, bone: b.head },
			8,
			10,
		);
	});
	// A golden ring through the nose, as every temple ox wears.
	s.patch(
		28,
		8,
		(u, w, out) => {
			const a = u * 2 * PI,
				c = w * 2 * PI,
				r = 0.105 + 0.02 * cos(c);
			out.set(1.735 + 0.02 * sin(c), 0.92 + r * cos(a), r * sin(a));
		},
		{
			color: 0xffb52e,
			pattern: surface.metal,
			gloss: 0.85,
			glow: 0.25,
			bone: b.head,
		},
		true,
	);
}

/** Tongues of fire along the neck, the back, the tail and over the hooves. */
function mane(s: Sculpt, b: HoofedBones) {
	const bone = spine(b);
	const tongue = (seed: number, joint: ReturnType<typeof bone>) => ({
		color: (u: number) => fire(1 - u),
		pattern: surface.flame,
		glow: 0.5,
		sway: (u: number) => 0.07 * u * u,
		bone: joint,
		seed,
	});
	for (let i = 0; i < 64; i++) {
		const h = hash(i),
			x = 1.16 - 2.1 * ((i + h) / 64),
			lean = 2 * hash(i + 40) - 1,
			top =
				x > 0.2
					? 1.7 - 0.55 * Math.abs(x - 0.5) ** 1.5
					: 1.55 - 0.05 * (0.2 - x);
		s.leaf(
			{
				base: v(x, top - 0.08 - 0.06 * Math.abs(lean), 0.1 * lean),
				along: v(-1, 0.75 + 0.5 * hash(i + 7), 0.5 * lean),
				face: v(0.2, 0.1, 1),
				length: (0.34 + 0.4 * hash(i + 3)) * (x > 0.1 ? 1.25 : 0.85),
				width: 0.1 + 0.05 * hash(i + 5),
				bend: 0.2 * lean,
				curl: 0.4 * hash(i + 9),
				rows: 8,
				columns: 4,
			},
			tongue(h, bone(v(x, 1.4))),
		);
	}
	for (const [joint, x, z] of hooves(b))
		for (let i = 0; i < 9; i++) {
			const a = i * 0.7 + z * 9;
			s.leaf(
				{
					base: v(x + 0.07 * cos(a), 0.2, z + 0.07 * sin(a)),
					along: v(-0.75 + 0.4 * cos(a), 1, 0.5 * sin(a)),
					face: v(cos(a), 0, sin(a)),
					length: 0.26 + 0.16 * hash(i + z),
					width: 0.06,
					bend: 0.3,
					rows: 6,
					columns: 4,
				},
				tongue(hash(i + x), joint),
			);
		}
	for (let i = 0; i < 16; i++) {
		const a = i * 2.4;
		s.leaf(
			{
				base: v(-1.36, 0.7 - 0.05 * hash(i), 0),
				along: v(-0.7 + 0.4 * cos(a), -0.5 + 0.5 * hash(i), 0.55 * sin(a)),
				face: v(0, sin(a), cos(a)),
				length: 0.34 + 0.2 * hash(i + 5),
				width: 0.06,
				bend: 0.3,
				rows: 7,
				columns: 4,
			},
			tongue(hash(i), b.tail2),
		);
	}
}

export function oxShape() {
	const s = new Sculpt(),
		{ index } = hoofedRig();
	s.cover(muscleMesh(flesh(index), 0.036), hide);
	horns(s, index);
	// Cloven hooves, still glowing from the forge.
	for (const [bone, x, z] of hooves(index))
		for (const toe of [-1, 1])
			s.blob(
				v(x + 0.03, 0.075, z + 0.045 * toe),
				v(0.115, 0.085, 0.05),
				{
					color: 0x351008,
					pattern: surface.horn,
					glow: 0.35,
					gloss: 0.6,
					bone,
				},
				8,
				10,
				(d) => (d.y < 0 ? 0.94 : 1),
			);
	mane(s, index);
	return s.build();
}
