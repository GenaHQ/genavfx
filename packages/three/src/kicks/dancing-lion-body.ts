import { Color } from "three";
import { cos, hash, PI, sin } from "../ultimate-palette";
import { muscleMesh } from "../summon/muscle-field";
import { rig } from "../summon/figure";
import { type Hide, pair, Sculpt } from "../summon/sculpt";
import { surface } from "../summon/sculpt-brush";
import { chain } from "./chain";
import { v } from "./kick-kit";

const paint = {
	red: new Color(0xe0261c),
	gold: new Color(0xffb52a),
	white: new Color(0xfff4e2),
	green: new Color(0x1f9f63),
	blue: new Color(0x1c62c4),
	black: new Color(0x120b10),
};
/** The head, its flapping jaw, eyelids and ears. */
export const lionHead = () =>
	rig({
		head: { at: [0, 0, 0] },
		jaw: { parent: "head", at: [0.02, -0.3, 0] },
		lids: { parent: "head", at: [0.42, 0.2, 0] },
		earR: { parent: "head", at: [-0.15, 0.42, 0.5] },
		earL: { parent: "head", at: [-0.15, 0.42, -0.5] },
	});
const heads = lionHead().names.length;
/** The cloth that hangs from the head to the tail, over both dancers. */
export const cloth = { joints: 9, long: 2.7 };
export const lionCloth = () => chain(cloth.joints, cloth.long, heads);
/** Legs of the two dancers, each a bone of its own: front right, front left, rear right, rear left. */
export const legs = heads + cloth.joints;
export const lionBones = legs + 4;

/** Tufts of white wool along a line. */
function wool(
	s: Sculpt,
	count: number,
	at: (u: number) => ReturnType<typeof v>,
	out: (u: number) => ReturnType<typeof v>,
	bone: number | ((u: number) => number | readonly [number, number, number]),
	size = 0.15,
) {
	for (let i = 0; i < count; i++) {
		const u = (i + 0.5) / count,
			way = out(u);
		for (let k = 0; k < 2; k++)
			s.leaf(
				{
					base: at(u),
					along: way
						.clone()
						.add(
							v(
								0.5 * (hash(i + k * 31) - 0.5),
								0.5 * (hash(i + 7 + k * 17) - 0.5),
								0.5 * (hash(i + 13 + k) - 0.5),
							),
						),
					face: v(way.y, way.z, way.x + 0.01),
					length: size * (0.8 + 0.6 * hash(i + k)),
					width: size * 0.36,
					bend: 0.4 * (hash(i + 3) - 0.5),
					rows: 5,
					columns: 2,
				},
				{
					color: k ? 0xffffff : 0xffe9c8,
					pattern: surface.hair,
					glow: 0.12,
					gloss: 0.3,
					sway: (w) => 0.03 * w,
					seed: hash(i + k * 5),
					bone: typeof bone === "function" ? bone(u) : bone,
				},
			);
	}
}

export function lionShape() {
	const s = new Sculpt(),
		{ index } = lionHead(),
		{ bind } = lionCloth();
	const { head, jaw, lids } = index;
	// The mask of the head: a high forehead, a broad nose and round cheeks.
	const mask = muscleMesh(
		[
			{ bone: head, at: [-0.05, 0.16, 0], radii: [0.52, 0.5, 0.56] },
			{ bone: head, at: [0.2, 0.42, 0], radii: [0.3, 0.26, 0.42], blend: 0.14 },
			{
				bone: head,
				at: [0.42, -0.02, 0],
				radii: [0.34, 0.19, 0.4],
				blend: 0.12,
			},
			{ bone: head, at: [0.7, 0.06, 0], radii: [0.15, 0.13, 0.2], blend: 0.05 },
			{
				bone: head,
				at: [0.36, 0.04, 0.4],
				radii: [0.17, 0.15, 0.15],
				blend: 0.06,
			},
			{
				bone: head,
				at: [0.36, 0.04, -0.4],
				radii: [0.17, 0.15, 0.15],
				blend: 0.06,
			},
			// Hollows for the eyes and the mouth.
			{
				bone: head,
				carve: true,
				at: [0.53, 0.27, 0.24],
				radii: [0.16, 0.15, 0.15],
				blend: 0.03,
			},
			{
				bone: head,
				carve: true,
				at: [0.53, 0.27, -0.24],
				radii: [0.16, 0.15, 0.15],
				blend: 0.03,
			},
			{
				bone: head,
				carve: true,
				at: [0.35, -0.3, 0],
				radii: [0.7, 0.16, 0.42],
				blend: 0.03,
			},
		],
		0.045,
	);
	s.cover(mask, ({ position: p, hollow }): Hide => {
		const a = Math.atan2(p.z, p.y - 0.1),
			ring = Math.hypot(p.y - 0.42, p.z);
		// Painted flames: gold lines between red, green cheeks, a mirror's ring on the forehead.
		const line = Math.abs(sin(a * 7 + p.x * 5)) < 0.22;
		let color = line ? paint.gold : paint.red;
		if (p.x > 0.58 && Math.abs(p.z) < 0.24 && p.y < 0.22) color = paint.gold;
		else if (Math.hypot(p.x - 0.38, p.y - 0.04, Math.abs(p.z) - 0.42) < 0.17)
			color = paint.green;
		else if (p.x > 0.2 && ring < 0.19)
			color = ring < 0.12 ? paint.white : paint.gold;
		if (hollow) color = paint.black;
		return {
			color,
			pattern: hollow ? surface.smooth : surface.metal,
			side: 0.5,
			glow: hollow ? 0 : 0.16,
			gloss: 0.55,
			fur: 0,
		};
	});
	// The jaw with a tongue and a beard.
	s.limb(
		[
			[0.1, -0.36, 0, 0.05, 0.36],
			[0.35, -0.4, 0, 0.08, 0.38],
			[0.58, -0.38, 0, 0.08, 0.3],
			[0.7, -0.33, 0, 0.04, 0.16],
		],
		{
			color: (_, w) => (cos(w * 2 * PI) < -0.2 ? paint.red : paint.gold),
			pattern: surface.metal,
			glow: 0.16,
			gloss: 0.5,
			bone: jaw,
		},
		{ rows: 14, sides: 20 },
	);
	s.limb(
		[
			[0.2, -0.33, 0, 0.03, 0.18],
			[0.5, -0.3, 0, 0.035, 0.17],
			[0.66, -0.29, 0, 0.02, 0.08],
		],
		{ color: 0xff7a86, gloss: 0.8, glow: 0.1, bone: jaw },
		{ rows: 8, sides: 12 },
	);
	wool(
		s,
		26,
		(u) => v(0.62 - 0.55 * Math.abs(2 * u - 1), -0.43, 0.76 * (u - 0.5)),
		() => v(0.35, -1, 0),
		jaw,
		0.26,
	);
	wool(
		s,
		24,
		(u) => v(0.72 - 0.45 * Math.abs(2 * u - 1), -0.13, 0.84 * (u - 0.5)),
		() => v(1, -0.55, 0),
		head,
		0.13,
	);
	wool(
		s,
		40,
		(u) =>
			v(
				-0.32,
				0.12 + 0.52 * sin(u * PI * 1.5 - PI * 0.25),
				0.6 * cos(u * PI * 1.5 - PI * 0.25),
			),
		(u) =>
			v(-0.4, sin(u * PI * 1.5 - PI * 0.25), cos(u * PI * 1.5 - PI * 0.25)),
		head,
		0.24,
	);
	// One horn on the crown.
	s.limb(
		[
			[-0.02, 0.6, 0, 0.12],
			[-0.08, 0.78, 0, 0.085],
			[-0.02, 0.98, 0, 0.004],
		],
		{
			color: (u) => (u < 0.25 ? paint.green : paint.gold),
			pattern: surface.horn,
			gloss: 0.7,
			glow: 0.2,
			bone: head,
		},
		{ rows: 14, sides: 14, caps: [0.05, 0.02] },
	);
	pair(s, (side) => {
		// Big eyes under lids that blink, with fringes above them.
		s.blob(
			v(0.5, 0.27, 0.24),
			v(0.13, 0.135, 0.135),
			{ color: 0xffffff, gloss: 1, glow: 0.5, bone: head },
			16,
			20,
		);
		s.blob(
			v(0.595, 0.275, 0.245),
			v(0.05, 0.066, 0.066),
			{ color: 0x0b0a12, gloss: 1, bone: head },
			10,
			14,
		);
		s.blob(
			v(0.64, 0.3, 0.262),
			v(0.012, 0.018, 0.018),
			{ color: 0xffffff, glow: 1.4, bone: head },
			6,
			8,
		);
		s.patch(
			10,
			18,
			(u, w, out) => {
				const polar = u * 1.35,
					a = w * PI * 2;
				out.set(
					0.505 + 0.155 * sin(polar) * cos(a),
					0.275 + 0.155 * cos(polar),
					0.24 + 0.158 * sin(polar) * sin(a),
				);
			},
			{
				color: (u) => (u > 0.86 ? paint.gold : paint.blue),
				gloss: 0.6,
				glow: 0.2,
				bone: lids,
			},
			true,
		);
		wool(
			s,
			9,
			(u) => v(0.6 - 0.12 * Math.abs(2 * u - 1), 0.42, 0.1 + 0.3 * u),
			() => v(0.8, 0.9, 0),
			lids,
			0.15,
		);
		const ear = side > 0 ? index.earR : index.earL;
		s.leaf(
			{
				base: v(-0.15, 0.4, 0.46),
				along: v(-0.1, 0.35, 1),
				face: v(1, 0.2, 0),
				length: 0.42,
				width: 0.16,
				bend: 0.2,
				fold: 0.5,
				rows: 10,
				columns: 6,
			},
			{
				color: (u, w) =>
					Math.abs(w - 0.5) < 0.24 && u < 0.8 ? paint.gold : paint.red,
				pattern: surface.fur,
				glow: 0.2,
				bone: ear,
			},
		);
		s.blob(
			v(-0.17, 0.62, 0.92),
			v(0.07, 0.07, 0.07),
			{ color: 0xffffff, pattern: surface.hair, glow: 0.2, bone: ear },
			8,
			10,
		);
	});
	// The cloth: an arch of silk with scales and woolly bands, open below.
	const half = (u: number) => 0.52 - 0.14 * u;
	s.patch(
		72,
		26,
		(u, w, out) => {
			const a = (w - 0.5) * PI * 1.24,
				r = half(u) * (1 + 0.04 * sin(u * 40));
			out.set(
				-cloth.long * u,
				0.05 + r * 0.95 * cos(a),
				r * 1.06 * sin(a) + 0.03 * sin(u * 34) * Math.abs(sin(a)),
			);
		},
		{
			color: (u, w) =>
				w < 0.07 || w > 0.93
					? paint.gold
					: Math.abs(w - 0.5) < 0.05
						? paint.green
						: Math.floor(u * 9) % 2
							? paint.red
							: paint.gold,
			pattern: surface.scales,
			cells: [16, 12],
			glow: 0.2,
			gloss: 0.55,
			sway: (_, w) => 0.05 * Math.abs(w - 0.5),
			bone: (u) => bind(-cloth.long * u),
		},
	);
	for (let k = 0; k <= 4; k++) {
		const u = 0.04 + 0.235 * k,
			r = half(u) * 1.04;
		wool(
			s,
			22,
			(w) =>
				v(
					-cloth.long * u,
					0.05 + r * 0.95 * cos((w - 0.5) * PI * 1.24),
					r * 1.06 * sin((w - 0.5) * PI * 1.24),
				),
			(w) => v(-0.5, cos((w - 0.5) * PI * 1.24), sin((w - 0.5) * PI * 1.24)),
			() => bind(-cloth.long * u),
			0.16,
		);
	}
	// A tail with a tuft.
	s.limb(
		[
			[-2.6, 0.3, 0, 0.08],
			[-2.85, 0.52, 0, 0.06],
			[-2.95, 0.8, 0, 0.05],
		],
		{ color: paint.red, pattern: surface.fur, glow: 0.2, bone: bind(-2.7) },
		{ rows: 10, sides: 10 },
	);
	for (let i = 0; i < 14; i++) {
		const a = i * 2.4;
		s.leaf(
			{
				base: v(-2.95, 0.78, 0),
				along: v(0.6 * cos(a) - 0.3, 1, 0.6 * sin(a)),
				face: v(cos(a), 0, sin(a)),
				length: 0.3 + 0.1 * hash(i),
				width: 0.06,
				bend: 0.3,
				rows: 6,
			},
			{
				color: i % 2 ? 0xffffff : 0xffc648,
				pattern: surface.hair,
				glow: 0.2,
				sway: (u) => 0.05 * u,
				seed: hash(i),
				bone: bind(-2.7),
			},
		);
	}
	// Four trouser legs with woolly rings and cloth shoes. Each hangs from its own bone at the origin.
	for (let k = 0; k < 4; k++) {
		const bone = legs + k;
		s.limb(
			[
				[0, 0.02, 0, 0.17],
				[0.03, -0.3, 0, 0.16],
				[0, -0.62, 0, 0.12],
				[0, -0.78, 0, 0.09],
			],
			{
				color: (u) => (Math.floor(u * 7) % 2 ? paint.gold : paint.red),
				pattern: surface.fur,
				glow: 0.18,
				gloss: 0.3,
				bone,
			},
			{ rows: 26, sides: 14, up: v(1, 0, 0) },
		);
		for (const y of [-0.26, -0.5, -0.74])
			wool(
				s,
				14,
				(u) => v(0.15 * cos(u * 2 * PI), y, 0.15 * sin(u * 2 * PI)),
				(u) => v(cos(u * 2 * PI), -0.7, sin(u * 2 * PI)),
				bone,
				0.13,
			);
		s.blob(
			v(0.07, -0.85, 0),
			v(0.17, 0.075, 0.09),
			{ color: paint.black, gloss: 0.6, bone },
			8,
			12,
		);
	}
	return s.build();
}
