import { Color, Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { pair, type Sculpt } from "./sculpt";
import { ramp, surface } from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
const bell = (x: number, width: number) => Math.exp(-((x / width) ** 2));
const smooth = (a: number, b: number, x: number) => {
	const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
	return u * u * (3 - 2 * u);
};
const skin = ramp(0xb9690d, 0xffb52e, 0xffdc7e);
const coral = new Color(0xe0601c);
const gold = ramp(0x8a4f0c, 0xffc94d, 0xfff3c4);

/** Point of the face by unit direction: +X looks ahead. The head is one unit tall. */
function surfaceOf(d: Vector3, out: Vector3) {
	const [Y, Z] = [d.y, d.z];
	const side = Math.abs(Z);
	const low = smooth(0, 0.95, -Y);
	let x = 0;
	if (d.x > 0) {
		x += 0.045 * bell(Y - 0.3, 0.1) * bell(Z, 0.55);
		x -= 0.075 * bell(Y - 0.14, 0.11) * bell(side - 0.37, 0.18);
		x +=
			(0.06 + 0.13 * smooth(0.3, -0.15, Y)) *
			bell(Z, 0.08) *
			smooth(-0.27, -0.19, Y) *
			smooth(0.38, 0.12, Y);
		x += 0.06 * bell(side - 0.1, 0.055) * bell(Y + 0.17, 0.06);
		x += 0.07 * bell(Y + 0.37, 0.045) * bell(Z, 0.2);
		x += 0.075 * bell(Y + 0.49, 0.05) * bell(Z, 0.17);
		x -= 0.05 * bell(Y + 0.43, 0.026) * bell(Z, 0.25);
		x += 0.06 * bell(Y + 0.75, 0.12) * bell(Z, 0.24);
		x += 0.045 * bell(Y + 0.1, 0.2) * bell(side - 0.52, 0.2);
		x *= d.x ** 0.3;
	}
	out.set(
		d.x * 0.42 * (1 - 0.1 * low) + x,
		Y * 0.5,
		Z * 0.37 * (1 - 0.27 * low),
	);
}

/** A calm face with half-closed eyes of light, below a crown of five petals. */
export function colossusHead(s: Sculpt) {
	const d = new Vector3();
	s.patch(
		66,
		56,
		(u, w, out) => {
			const [p, a] = [u * Math.PI, w * Math.PI * 2];
			d.set(-Math.sin(p) * Math.cos(a), Math.cos(p), Math.sin(p) * Math.sin(a));
			surfaceOf(d, out);
		},
		{
			color: (u, w) => {
				const lips = bell(w - 0.5, 0.045) * bell(u - 0.64, 0.028);
				return skin(0.55 + 0.2 * Math.cos(w * 6.283)).lerp(coral, 0.8 * lips);
			},
			pattern: surface.metal,
			gloss: 0.4,
			glow: 0.03,
		},
		true,
	);
	pair(s, () => {
		// Eyes, lids and brows.
		s.patch(
			8,
			16,
			(u, w, out) => {
				const [x, y] = [2 * w - 1, 2 * u - 1];
				const open = 0.021 * (1 - x * x) ** 0.6;
				out.set(
					0.342 + 0.012 * (1 - y * y) - 0.045 * Math.max(0, x) ** 2,
					0.066 + open * y - 0.012 * x * x,
					0.142 + 0.076 * x,
				);
			},
			{ color: 0xfff2bd, glow: 2.1, gloss: 1 },
		);
		for (const [y, r, color] of [
			[0.092, 0.011, 0xffcf63],
			[0.04, 0.007, 0xf0a52e],
		])
			s.limb(
				[
					[0.36, y - 0.012, 0.062, r * 0.6],
					[0.366, y + 0.004, 0.14, r],
					[0.31, y - 0.02, 0.226, r * 0.5],
				],
				{ color, pattern: surface.metal, gloss: 0.6 },
				{ rows: 14, sides: 8 },
			);
		s.limb(
			[
				[0.405, 0.125, 0.045, 0.007],
				[0.396, 0.178, 0.125, 0.013],
				[0.33, 0.176, 0.215, 0.009],
				[0.27, 0.14, 0.27, 0.002],
			],
			{ color: 0x1b2a63, pattern: surface.hair, gloss: 0.4 },
			{ rows: 18, sides: 8 },
		);
		// Long ears with heavy rings.
		s.limb(
			[
				[0.03, 0.17, 0.35, 0.03, 0.02],
				[-0.015, 0.1, 0.385, 0.06, 0.024],
				[0.015, -0.08, 0.375, 0.042, 0.022],
				[0.03, -0.27, 0.36, 0.034, 0.022],
				[0.03, -0.38, 0.35, 0.022, 0.018],
			],
			{ color: skin, pattern: surface.metal, gloss: 0.4 },
			{ rows: 24, sides: 14, up: v(1, 0, 0) },
		);
		s.blob(
			v(0.035, -0.42, 0.355),
			v(0.04, 0.05, 0.04),
			{ color: 0x36e6cf, glow: 0.8, gloss: 1 },
			8,
			12,
		);
		s.leaf(
			{
				base: v(0.035, -0.45, 0.355),
				along: v(0, -1, 0),
				face: v(1, 0, 0),
				length: 0.2,
				width: 0.035,
				rows: 6,
			},
			{ color: gold, pattern: surface.metal, gloss: 0.8 },
		);
	});
	// The eye of wisdom.
	s.blob(
		v(0.43, 0.2, 0),
		v(0.02, 0.035, 0.022),
		{ color: 0xffffff, glow: 2.4, gloss: 1 },
		8,
		12,
	);
	// Snail curls over the skull.
	for (let i = 0; i < 150; i++) {
		const y = 1 - (i + 0.5) / 105;
		const a = i * 2.39996;
		const r = Math.sqrt(Math.max(0, 1 - y * y));
		d.set(r * Math.cos(a), y, r * Math.sin(a));
		if (y < -0.4 || (d.x > -0.1 && y < 0.52)) continue;
		const at = new Vector3();
		surfaceOf(d, at);
		at.addScaledVector(d, 0.018);
		s.blob(
			at,
			v(0.047, 0.047, 0.047),
			{ color: 0x20327a, pattern: surface.horn, gloss: 0.6 },
			4,
			6,
		);
	}
	crown(s);
}

function crown(s: Sculpt) {
	const metal = { color: gold, pattern: surface.metal, gloss: 0.8, glow: 0.05 };
	const at = (a: number, r: number, y: number) =>
		v(0.4 * r * Math.cos(a) + 0.01, y, 0.37 * r * Math.sin(a));
	for (const [y, r, thick] of [
		[0.2, 1.03, 0.02],
		[0.265, 1.02, 0.013],
	])
		s.limb(
			Array.from({ length: 25 }, (_, i) => {
				const p = at((i / 24) * Math.PI * 2, r, y);
				return [p.x, p.y, p.z, thick];
			}),
			metal,
			{ rows: 72, sides: 8, caps: [0, 0] },
		);
	for (let i = 0; i < 30; i++) {
		const p = at((i / 30) * Math.PI * 2, 1.05, 0.232);
		s.blob(
			p,
			v(0.018, 0.018, 0.018),
			{ color: i % 2 ? 0xff4a34 : 0x43e8d2, glow: 0.7, gloss: 1 },
			5,
			7,
		);
	}
	for (let k = 0; k < 5; k++) {
		const a = (k - 2) * 0.62;
		const out = v(Math.cos(a), 0, Math.sin(a));
		const high = k === 2 ? 0.5 : 0.4 - 0.03 * Math.abs(k - 2);
		const base = at(a, 1.02, 0.25);
		for (const [scale, forward, glow] of [
			[1, 0, 0.05],
			[0.66, 0.018, 0.35],
		])
			s.leaf(
				{
					base: base.clone().addScaledVector(out, forward),
					along: v(out.x * 0.3, 1, out.z * 0.3),
					face: out,
					length: high * scale,
					width: 0.115 * scale,
					bend: 0.12,
					fold: 0.35,
					rows: 12,
					columns: 6,
				},
				{ ...metal, glow },
			);
		// Scrolls between the petals.
		for (const lean of [-1, 1])
			for (const size of [1, 0.6])
				s.leaf(
					{
						base: at(a + lean * 0.16, 1.02, 0.25),
						along: v(out.x * 0.2, 1, out.z * 0.2),
						face: out,
						length: 0.24 * size,
						width: 0.03,
						curl: lean * 0.45,
						rows: 7,
					},
					metal,
				);
		s.blob(
			base.clone().add(v(out.x * 0.055, 0.12, out.z * 0.055)),
			v(0.034, 0.046, 0.034),
			{
				color: [0x43e8d2, 0xfff4d0, 0xff3d2c, 0x5aa8ff, 0x7dff9b][k],
				glow: 1.1,
				gloss: 1,
			},
			8,
			12,
		);
	}
	// Topknot with a tiered spire and a burning jewel.
	s.limb(
		[
			[-0.03, 0.42, 0, 0.17],
			[-0.03, 0.52, 0, 0.18],
			[-0.03, 0.6, 0, 0.12],
			[-0.03, 0.66, 0, 0.13],
			[-0.03, 0.73, 0, 0.075],
			[-0.03, 0.78, 0, 0.085],
			[-0.03, 0.86, 0, 0.03],
		],
		metal,
		{ rows: 40, sides: 24, caps: [0, 0.02], up: v(1, 0, 0) },
	);
	s.blob(
		v(-0.03, 0.92, 0),
		v(0.052, 0.062, 0.052),
		{ color: 0xfff1c0, glow: 2.2, gloss: 1 },
		10,
		14,
	);
	for (let i = 0; i < 9; i++) {
		const a = (i / 9) * Math.PI * 2;
		s.leaf(
			{
				base: v(-0.03 + 0.045 * Math.cos(a), 0.88, 0.045 * Math.sin(a)),
				along: v(0.35 * Math.cos(a), 1, 0.35 * Math.sin(a)),
				face: v(Math.cos(a), 0, Math.sin(a)),
				length: 0.2 + 0.05 * hash(i),
				width: 0.032,
				curl: 0.25,
				rows: 7,
			},
			{
				color: ramp(0xff6a1a, 0xffd35a, 0xfff6cf),
				glow: 1,
				sway: (u) => 0.02 * u,
				seed: hash(i),
			},
		);
	}
}
