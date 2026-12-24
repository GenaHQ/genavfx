import { Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { beastEye } from "./beast-eye";
import { dome, tortoiseShell } from "./black-tortoise-shell";
import { rig } from "./figure";
import { fang } from "./imperial-dragon-head";
import { pair, Sculpt } from "./sculpt";
import {
	type Binding,
	plume,
	type Ring,
	ramp,
	spike,
	surface,
} from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
type At = readonly [number, number, number];
const left = ([x, y, z]: At) => [x, y, -z] as const;
const fore = {
	hip: [0.72, 0.86, 0.72],
	knee: [0.86, 0.48, 0.86],
	ankle: [0.88, 0.15, 0.87],
} as const;
const hind = {
	hip: [-0.74, 0.84, 0.66],
	knee: [-0.8, 0.46, 0.8],
	ankle: [-0.78, 0.15, 0.81],
} as const;

/** Joints of the four legs. `beat` is the turn of a leg within one step. */
export const tortoiseLegs = [
	{ side: "R", front: false, beat: 0 },
	{ side: "R", front: true, beat: 0.25 },
	{ side: "L", front: false, beat: 0.5 },
	{ side: "L", front: true, beat: 0.75 },
].map(({ side, front, beat }) => {
	const { hip, knee, ankle } = front ? fore : hind;
	const place = (at: At) => (side === "R" ? at : left(at));
	const name = side as "R" | "L";
	return {
		side: name,
		front,
		beat,
		hip: place(hip),
		knee: place(knee),
		ankle: place(ankle),
		upper: front ? (`fore${name}` as const) : (`hind${name}` as const),
		lower: front ? (`forearm${name}` as const) : (`shin${name}` as const),
		foot: front ? (`forefoot${name}` as const) : (`hindfoot${name}` as const),
	};
});

/** The tortoise stands along +X. A serpent winds round its shell and rears over its head. */
export const tortoiseRig = () =>
	rig({
		shell: { at: [0, 0.9, 0] },
		neck: { parent: "shell", at: [0.98, 0.95, 0] },
		nape: { parent: "neck", at: [1.32, 1.12, 0] },
		head: { parent: "nape", at: [1.56, 1.36, 0] },
		jaw: { parent: "head", at: [1.62, 1.3, 0] },
		foreR: { parent: "shell", at: fore.hip },
		forearmR: { parent: "foreR", at: fore.knee },
		forefootR: { parent: "forearmR", at: fore.ankle },
		foreL: { parent: "shell", at: left(fore.hip) },
		forearmL: { parent: "foreL", at: left(fore.knee) },
		forefootL: { parent: "forearmL", at: left(fore.ankle) },
		hindR: { parent: "shell", at: hind.hip },
		shinR: { parent: "hindR", at: hind.knee },
		hindfootR: { parent: "shinR", at: hind.ankle },
		hindL: { parent: "shell", at: left(hind.hip) },
		shinL: { parent: "hindL", at: left(hind.knee) },
		hindfootL: { parent: "shinL", at: left(hind.ankle) },
		tail: { parent: "shell", at: [-1.1, 0.86, 0] },
		coil: { parent: "shell", at: [-0.12, 1.82, 0] },
		rise: { parent: "coil", at: [-0.22, 2.2, 0] },
		bend: { parent: "rise", at: [0.02, 2.56, 0] },
		serpent: { parent: "bend", at: [0.42, 2.7, 0] },
		fangs: { parent: "serpent", at: [0.5, 2.68, 0] },
	});
type Bones = ReturnType<typeof tortoiseRig>["index"];

const hide = ramp(0x0d1f1c, 0x1c4a3d, 0x3f8a68);
const gold = ramp(0x9a6418, 0xf0b742, 0xffeaa8);
const mix = (a: number, b: number, u: number): Binding => [
	a,
	b,
	Math.max(0, Math.min(1, u)),
];

const ivory = ramp(0x5e3d12, 0xd6a040, 0xfff0bd);

function neckAndHead(s: Sculpt, b: Bones) {
	s.limb(
		[
			[0.86, 0.9, 0, 0.3, 0.36],
			[1.1, 0.98, 0, 0.25, 0.27],
			[1.32, 1.12, 0, 0.215, 0.215],
			[1.5, 1.3, 0, 0.21, 0.21],
			[1.66, 1.4, 0, 0.2, 0.22],
		],
		{
			color: (u, a) => hide(0.2 + 0.7 * Math.cos(a * Math.PI) ** 4 + 0.1 * u),
			pattern: surface.scales,
			cells: [11, 17],
			gloss: 0.45,
			bone: (u) =>
				u < 0.55
					? mix(b.shell, b.neck, (u - 0.1) / 0.25)
					: mix(b.nape, b.head, (u - 0.75) / 0.2),
		},
		{ rows: 30, sides: 24, caps: [0, 0] },
	);
	s.bound(b.head, () => {
		// A dragon's brow over a turtle's beak.
		s.limb(
			[
				[1.46, 1.36, 0, 0.17, 0.2],
				[1.64, 1.46, 0, 0.225, 0.255],
				[1.84, 1.45, 0, 0.19, 0.225],
				[2.02, 1.4, 0, 0.145, 0.16],
				[2.14, 1.33, 0, 0.09, 0.09],
			],
			{
				color: (u) => hide(0.35 + 0.45 * u),
				pattern: surface.scales,
				cells: [9, 15],
				gloss: 0.5,
			},
			{
				rows: 26,
				sides: 26,
				profile: (_, a) => 1 - 0.45 * Math.max(0, Math.cos(a)) ** 2,
			},
		);
		s.limb(
			[
				[1.96, 1.42, 0, 0.12, 0.145],
				[2.1, 1.39, 0, 0.1, 0.11],
				[2.19, 1.31, 0, 0.066, 0.066],
				[2.235, 1.23, 0, 0.034, 0.034],
				[2.24, 1.16, 0, 0.004, 0.004],
			],
			{ color: gold, pattern: surface.horn, gloss: 0.7 },
			// The beak ends straight down, where an upright section would flip.
			{ rows: 14, sides: 16, caps: [0, 0.05], up: v(0.7, 0.7, 0) },
		);
		pair(s, () => {
			beastEye(s, {
				at: v(1.845, 1.5, 0.152),
				look: v(0.42, 0.06, 0.9),
				up: v(-0.12, 1, 0),
				radius: 0.066,
				color: 0x53ffd0,
				lid: { color: 0x1c4a3d, gloss: 0.5 },
				slant: 0.26,
			});
			s.limb(
				[
					[1.99, 1.535, 0.11, 0.02],
					[1.87, 1.592, 0.182, 0.04],
					[1.7, 1.625, 0.235, 0.044],
					[1.5, 1.7, 0.27, 0.006],
				],
				{ color: gold, pattern: surface.metal, gloss: 0.6 },
				{ rows: 14, sides: 9 },
			);
			// Swept horns.
			fang(
				s,
				v(1.6, 1.6, 0.14),
				v(1.12, 1.98, 0.3),
				0.062,
				v(-0.1, -0.1, 0.04),
				ivory,
				0.08,
			);
			fang(
				s,
				v(1.56, 1.42, 0.22),
				v(1.2, 1.5, 0.44),
				0.044,
				v(-0.03, -0.06, 0.03),
				ivory,
			);
			// Smaller horns grow round the large ones.
			for (const [x, y, z, long] of [
				[1.7, 1.66, 0.1, 0.17],
				[1.48, 1.6, 0.2, 0.2],
				[1.5, 1.33, 0.225, 0.19],
				[1.6, 1.27, 0.215, 0.13],
			])
				fang(
					s,
					v(x, y, z),
					v(x - long, y + 0.45 * long * (y > 1.4 ? 1 : -0.7), z + 0.4 * long),
					0.026,
					v(-0.02, -0.02),
					ivory,
				);
			// Heavy shields over the cheek, each on top of the next.
			for (let i = 0; i < 9; i++) {
				const row = i % 3,
					k = Math.floor(i / 3);
				s.leaf(
					{
						base: v(
							1.93 - 0.12 * k - 0.03 * row,
							1.43 - 0.052 * row,
							0.166 + 0.018 * k,
						),
						along: v(-1, 0.04 - 0.1 * row, 0.24),
						face: v(0.2, 0.05, 1),
						length: 0.17,
						width: 0.042,
						bend: 0.1,
						fold: 0.45,
						outline: plume,
						rows: 7,
						columns: 4,
					},
					{
						color: ramp(0x123a30, 0x2c6d57, 0x6fc79c),
						pattern: surface.scute,
						gloss: 0.6,
						seed: i / 9,
					},
				);
			}
			s.blob(
				v(2.13, 1.4, 0.06),
				v(0.02, 0.016, 0.016),
				{ color: 0x041512, gloss: 0.8 },
				6,
				8,
			);
			// A mane of water weed streams from the cheeks.
			for (let i = 0; i < 46; i++) {
				const h = hash(i + 21);
				const down = hash(i + 5);
				s.leaf(
					{
						base: v(1.56 - 0.13 * h, 1.45 - 0.3 * down, 0.2 + 0.02 * h),
						along: v(-1, 0.3 - 0.75 * down, 0.5 + 0.2 * h),
						face: v(0.4, 0.2, 1),
						length: 0.24 + 0.26 * hash(i + 31),
						width: 0.024,
						bend: -0.3,
						curl: 0.5 * (hash(i + 44) - 0.5),
						fold: 0.4,
						rows: 8,
					},
					{
						color: ramp(0x0a3a30, 0x1f9a78, 0x9dffdc),
						pattern: surface.hair,
						glow: (u) => 0.05 + 0.5 * u * u,
						sway: (u) => 0.05 * u * u,
						seed: h,
					},
				);
			}
		});
	});
	s.bound(b.jaw, () => {
		s.limb(
			[
				[1.56, 1.24, 0, 0.09, 0.19],
				[1.78, 1.24, 0, 0.075, 0.17],
				[1.98, 1.23, 0, 0.06, 0.115],
				[2.12, 1.23, 0, 0.026, 0.045],
			],
			{
				color: (u) => (u > 0.7 ? gold(0.4) : hide(0.6)),
				pattern: surface.scales,
				cells: [8, 12],
				gloss: 0.5,
			},
			{
				rows: 18,
				sides: 18,
				profile: (_, a) => 1 - 0.7 * Math.max(0, -Math.cos(a)) ** 2,
			},
		);
		// Long beard of an old sage.
		for (let i = 0; i < 30; i++) {
			const h = hash(i);
			s.leaf(
				{
					base: v(1.66 + 0.4 * hash(i + 7), 1.18, (hash(i + 2) - 0.5) * 0.18),
					along: v(-0.35, -1, (hash(i + 4) - 0.5) * 0.4),
					face: v(1, -0.2, 0),
					length: 0.26 + 0.24 * h,
					width: 0.03,
					bend: -0.25,
					curl: 0.3 * (h - 0.5),
					rows: 7,
				},
				{
					color: ramp(0x7cc7b4, 0xe9fff8),
					pattern: surface.hair,
					glow: (u) => 0.4 * u,
					sway: (u) => 0.04 * u * u,
					seed: h,
				},
			);
		}
	});
}

function leg(s: Sculpt, front: boolean, side: 1 | -1, b: Bones) {
	const r = side > 0;
	const [upper, lower, foot] = front
		? r
			? [b.foreR, b.forearmR, b.forefootR]
			: [b.foreL, b.forearmL, b.forefootL]
		: r
			? [b.hindR, b.shinR, b.hindfootR]
			: [b.hindL, b.shinL, b.hindfootL];
	const { hip, knee } = front ? fore : hind;
	const fat = front ? 1.12 : 1;
	s.limb(
		[
			[hip[0], hip[1] + 0.05, hip[2] - 0.2, 0.23 * fat, 0.23 * fat],
			[hip[0] + 0.04, hip[1] - 0.12, hip[2], 0.25 * fat, 0.25 * fat],
			[knee[0], knee[1], knee[2], 0.195 * fat, 0.19 * fat],
			[knee[0] + 0.01, 0.24, knee[2] + 0.01, 0.185 * fat, 0.18 * fat],
			[knee[0] + 0.04, 0.05, knee[2] + 0.02, 0.225 * fat, 0.215 * fat],
		],
		{
			color: (u, a) => hide(0.15 + 0.35 * u + 0.3 * Math.sin(a * Math.PI) ** 2),
			pattern: surface.scales,
			cells: [12, 15],
			gloss: 0.45,
			bone: (u) =>
				u < 0.7
					? mix(upper, lower, (u - 0.36) / 0.26)
					: mix(lower, foot, (u - 0.76) / 0.14),
		},
		{ rows: 44, sides: 26, up: v(-1, 0, 0), caps: [0.06, 0.05] },
	);
	s.bound(foot, () => {
		for (let i = 0; i < 4; i++) {
			const a = (i - 1.5) * 0.5;
			const [c, d] = [Math.cos(a), Math.sin(a)];
			const at = v(knee[0] + 0.04, 0.075, knee[2] + 0.02);
			fang(
				s,
				at.clone().add(v(0.17 * c * fat, 0, 0.19 * d * fat)),
				at.clone().add(v(0.4 * c * fat, -0.06, 0.4 * d * fat)),
				0.058,
				v(0, 0.045),
				gold,
				0.08,
			);
		}
	});
	s.bound(lower, () => {
		// Bronze greaves with a glowing jade.
		s.limb(
			[
				[knee[0], knee[1] - 0.06, knee[2], 0.215 * fat, 0.208 * fat],
				[knee[0] + 0.005, 0.31, knee[2] + 0.005, 0.222 * fat, 0.214 * fat],
				[knee[0] + 0.01, 0.23, knee[2] + 0.01, 0.208 * fat, 0.2 * fat],
			],
			{ color: gold, pattern: surface.metal, gloss: 0.65 },
			{ rows: 9, sides: 24, up: v(-1, 0, 0), caps: [0, 0] },
		);
		s.blob(
			v(knee[0] + 0.23 * fat, 0.31, knee[2]),
			v(0.03, 0.055, 0.045),
			{ color: 0x58ffd2, glow: 0.7, gloss: 1 },
			8,
			10,
		);
		// Studs round the greave and bony plates above it.
		for (let i = 0; i < 16; i++) {
			const a = (i / 16) * Math.PI * 2 + 0.2;
			s.blob(
				v(
					knee[0] + 0.005 + 0.224 * fat * Math.cos(a),
					i % 2 ? 0.375 : 0.245,
					knee[2] + 0.216 * fat * Math.sin(a),
				),
				v(0.016, 0.016, 0.016),
				{ color: gold(0.75), pattern: surface.metal, gloss: 0.8 },
				5,
				7,
			);
		}
	});
	s.bound(upper, () => {
		for (let i = 0; i < 6; i++) {
			const u = i / 5;
			const y = knee[1] + 0.02 + 0.3 * u;
			fang(
				s,
				v(knee[0] + 0.12 * fat - 0.05 * u, y, knee[2] + 0.12 * fat - 0.06 * u),
				v(
					knee[0] + 0.25 * fat - 0.03 * u,
					y + 0.05,
					knee[2] + 0.25 * fat - 0.05 * u,
				),
				0.042,
				v(-0.01, 0.02),
				ivory,
			);
		}
	});
}

function tail(s: Sculpt, b: Bones) {
	s.bound(b.tail, () => {
		s.limb(
			[
				[-1.02, 0.86, 0, 0.16],
				[-1.34, 0.78, 0, 0.105],
				[-1.62, 0.86, 0, 0.06],
				[-1.8, 1.02, 0, 0.02],
			],
			{ color: hide, pattern: surface.scales, cells: [9, 11], gloss: 0.45 },
			{ rows: 18, sides: 14, caps: [0, 0.05] },
		);
		for (let i = 0; i < 40; i++) {
			const u = 0.15 + 0.85 * hash(i);
			s.leaf(
				{
					base: v(
						-1.05 - 0.72 * u,
						0.86 + 0.18 * u * u,
						(hash(i + 3) - 0.5) * 0.1,
					),
					along: v(-1, 0.5 + 0.5 * hash(i + 1), (hash(i + 5) - 0.5) * 0.8),
					face: v(0.2, 0.2, 1),
					length: 0.26 + 0.35 * hash(i + 8),
					width: 0.05,
					curl: 0.3,
					rows: 7,
				},
				{
					color: ramp(0x0d5a4a, 0x35d3a4, 0xd9fff2),
					pattern: surface.hair,
					glow: (w) => 0.1 + 0.6 * w * w,
					sway: (w) => 0.05 * w * w,
					seed: hash(i),
				},
			);
		}
	});
}

function serpent(s: Sculpt, b: Bones) {
	const rings: Ring[] = [];
	// Once and a half round the shell, from the tail tip up to the top.
	const wound = 22;
	for (let i = 0; i <= wound; i++) {
		const u = i / wound;
		const a = 0.5 + u * Math.PI * 3.1;
		const r = 1.05 - 0.72 * u ** 1.5;
		const [x, z] = [1.13 * r * Math.cos(a), 0.94 * r * Math.sin(a)];
		const girth = 0.03 + 0.1 * Math.min(1, u * 2.2);
		rings.push([x - 0.06 * u, dome(x, z) + 0.12 + girth * 0.6, z, girth]);
	}
	rings.push(
		[-0.14, 1.86, 0.06, 0.125],
		[-0.25, 2.02, 0.02, 0.12],
		[-0.24, 2.2, 0, 0.116],
		[-0.13, 2.39, 0, 0.12, 0.15],
		[0.03, 2.55, 0, 0.115, 0.17],
		[0.22, 2.66, 0, 0.105, 0.15],
		[0.42, 2.7, 0, 0.1, 0.11],
	);
	const last = rings.length - 1;
	s.limb(
		rings,
		{
			color: (u, a) => {
				const belly = Math.cos(a * Math.PI) ** 8;
				if (belly > 0.35) return gold(0.55);
				return Math.sin(u * 150) > 0.45 ? gold(0.25) : hide(0.02 + 0.2 * belly);
			},
			pattern: surface.scales,
			cells: [120, 13],
			gloss: 0.75,
			glow: 0.06,
			bone: (u) => {
				const i = u * last;
				if (i < wound + 1.5) return mix(b.shell, b.coil, i - wound - 0.2);
				if (i < wound + 3) return mix(b.coil, b.rise, (i - wound - 1.7) / 1.2);
				if (i < wound + 5) return mix(b.rise, b.bend, (i - wound - 3.6) / 1.3);
				return mix(b.bend, b.serpent, (i - wound - 6) / 1);
			},
		},
		{ rows: 210, sides: 16, caps: [0.01, 0] },
	);
	s.bound(b.serpent, () => {
		s.limb(
			[
				[0.38, 2.7, 0, 0.1, 0.11],
				[0.52, 2.75, 0, 0.115, 0.165],
				[0.7, 2.74, 0, 0.085, 0.13],
				[0.88, 2.7, 0, 0.045, 0.07],
			],
			{
				color: hide,
				pattern: surface.scales,
				cells: [9, 14],
				gloss: 0.7,
			},
			{
				rows: 18,
				sides: 20,
				caps: [0.05, 0.12],
				profile: (_, a) => 1 - 0.5 * Math.max(0, Math.cos(a)) ** 2,
			},
		);
		pair(s, () => {
			beastEye(s, {
				at: v(0.62, 2.775, 0.088),
				look: v(0.5, 0.18, 0.84),
				up: v(-0.1, 1, 0),
				radius: 0.036,
				color: 0xffd23a,
				lid: { color: 0x123329, gloss: 0.6 },
				upper: 0.42,
				lower: 0.24,
			});
			fang(s, v(0.82, 2.68, 0.042), v(0.8, 2.52, 0.04), 0.016, v(0.03, 0));
			s.leaf(
				{
					base: v(0.5, 2.8, 0.1),
					along: v(-0.8, 0.45, 0.5),
					face: v(0.4, 0.6, 0.5),
					length: 0.24,
					width: 0.045,
					outline: spike,
				},
				{ color: gold, pattern: surface.metal, gloss: 0.6 },
			);
		});
	});
	s.bound(b.fangs, () => {
		s.limb(
			[
				[0.44, 2.65, 0, 0.045, 0.1],
				[0.66, 2.645, 0, 0.034, 0.095],
				[0.85, 2.655, 0, 0.016, 0.045],
			],
			{ color: gold, pattern: surface.plates, cells: [6, 1], gloss: 0.6 },
			{ rows: 12, sides: 14 },
		);
		for (const side of [-1, 1])
			s.limb(
				[
					[0.6, 2.68, 0, 0.011],
					[0.95, 2.67, 0, 0.009],
					[1.12, 2.66, side * 0.03, 0.006],
					[1.24, 2.69, side * 0.085, 0.001],
				],
				{ color: 0xff3b4e, glow: 0.7, sway: (u) => 0.03 * u, seed: 0.3 },
				{ rows: 14, sides: 5 },
			);
	});
}

export function tortoiseShape() {
	const s = new Sculpt();
	const { index } = tortoiseRig();
	tortoiseShell(s, index.shell);
	neckAndHead(s, index);
	pair(s, (side) => {
		leg(s, true, side, index);
		leg(s, false, side, index);
	});
	tail(s, index);
	serpent(s, index);
	return s.build();
}
