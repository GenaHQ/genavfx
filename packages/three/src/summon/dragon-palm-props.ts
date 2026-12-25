import { Matrix4, Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { mirror, Sculpt } from "./sculpt";
import { lock, plume, ramp, spike, surface } from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
const { PI, cos, sin } = Math;

/** Geese in the skein. Each has a body and two wings with a bone of their own. */
export const geese = 9;

/** A flock of geese, one unit long from the bill to the tail, flying along +X. */
export function gooseShape() {
	const s = new Sculpt();
	const down = ramp(0xf4ecd8, 0xffffff, 0xe7d7ae);
	const quill = ramp(0xfff6dc, 0xf0dba6, 0x9a7a3c);
	for (let g = 0; g < geese; g++) {
		s.bound(3 * g, () => {
			s.limb(
				[
					[0.52, 0.1, 0, 0.004, 0.012],
					[0.44, 0.1, 0, 0.026, 0.026],
					[0.37, 0.115, 0, 0.042, 0.036],
					[0.26, 0.075, 0, 0.026, 0.026],
					[0.12, 0.03, 0, 0.05, 0.048],
					[-0.06, 0, 0, 0.096, 0.09],
					[-0.26, 0.012, 0, 0.066, 0.07],
					[-0.4, 0.03, 0, 0.022, 0.04],
				],
				{
					color: down,
					pattern: surface.fur,
					gloss: 0.3,
					glow: 0.2,
				},
				{ rows: 26, sides: 12 },
			);
			for (let i = 0; i < 7; i++)
				s.leaf(
					{
						base: v(-0.33, 0.03, (i - 3) * 0.012),
						along: v(-1, 0.05, (i - 3) * 0.13),
						face: v(0.05, 1, 0),
						length: 0.2 - 0.012 * Math.abs(i - 3),
						width: 0.022,
						outline: plume,
						rows: 4,
					},
					{ color: quill, pattern: surface.feather, glow: 0.2, seed: hash(i) },
				);
		});
		const wing = (bone: number) =>
			s.bound(bone, () => {
				s.limb(
					[
						[0.12, 0.03, 0.05, 0.034],
						[0.15, 0.05, 0.26, 0.026],
						[0.06, 0.045, 0.5, 0.016],
						[-0.06, 0.03, 0.72, 0.004],
					],
					{ color: down, pattern: surface.fur, glow: 0.2 },
					{ rows: 10, sides: 7 },
				);
				for (let i = 0; i < 15; i++) {
					const u = i / 14;
					s.leaf(
						{
							base: v(
								0.13 - 0.2 * u ** 2.2 + 0.05 * sin(u * PI),
								0.035 + 0.012 * sin(u * PI),
								0.05 + 0.66 * u,
							),
							along: v(-1 + 0.62 * u, -0.02, 0.05 + 0.95 * u ** 1.6),
							face: v(0, 1, 0),
							length: 0.2 + 0.13 * sin(PI * (0.25 + 0.6 * u)),
							width: 0.036,
							bend: -0.1,
							outline: plume,
							rows: 5,
						},
						{
							color: quill,
							pattern: surface.feather,
							glow: (x) => 0.15 + 0.3 * x,
							seed: hash(i + 20),
						},
					);
				}
			});
		wing(3 * g + 1);
		s.placed(mirror, () => wing(3 * g + 2));
	}
	return s.build();
}

/** A stalk of ripe wheat, one unit tall, that leans towards +X at its ear. */
export function wheatShape() {
	const s = new Sculpt();
	const straw = ramp(0x7d6a1c, 0xd8b03a, 0xffe07a);
	const stem = (u: number) => v(0.16 * u ** 3, 0.78 * u, 0);
	s.limb(
		[0, 0.33, 0.66, 1].map((u) => {
			const { x, y } = stem(u);
			return [x, y, 0, 0.011 - 0.004 * u] as const;
		}),
		{ color: straw, gloss: 0.4 },
		{ rows: 6, sides: 4, up: v(1, 0, 0) },
	);
	for (let i = 0; i < 3; i++)
		s.leaf(
			{
				base: stem(0.2 + 0.24 * i),
				along: v(cos(i * 2.4), 1.1, sin(i * 2.4)),
				face: v(-cos(i * 2.4), 0.6, -sin(i * 2.4)),
				length: 0.42,
				width: 0.02,
				bend: -0.45,
				rows: 6,
			},
			{ color: straw, sway: (u) => 0.03 * u * u, gloss: 0.35 },
		);
	const ear = ramp(0xc98a1c, 0xffd052, 0xfff0a8);
	for (let i = 0; i < 18; i++) {
		const u = i / 17,
			a = i * 2.4;
		const base = v(0.16 + 0.1 * u, 0.76 + 0.24 * u, 0);
		const out = v(0.42 + 0.5 * cos(a), 1, 0.5 * sin(a));
		const grain = { color: ear, gloss: 0.7, glow: 0.35, seed: hash(i) };
		s.leaf(
			{
				base,
				along: out,
				face: v(cos(a), 0, sin(a)),
				length: 0.085,
				width: 0.017,
				fold: 0.7,
				rows: 4,
			},
			grain,
		);
		s.leaf(
			{
				base: base.clone().addScaledVector(out, 0.05),
				along: out,
				face: v(cos(a), 0, sin(a)),
				length: 0.2,
				width: 0.0035,
				outline: spike,
				rows: 3,
			},
			{ ...grain, glow: 0.6 },
		);
	}
	return s.build();
}

/** A cluster of ice that stands on the ground, one unit tall. Its flat faces keep hard edges. */
export function iceShape() {
	const s = new Sculpt();
	const ice = ramp(0x1c5f9e, 0x6fc4f2, 0xeafaff);
	for (let k = 0; k < 6; k++) {
		const main = k === 0;
		const tall = main ? 1 : 0.35 + 0.35 * hash(k + 3);
		const wide = main ? 0.15 : 0.07 + 0.05 * hash(k + 8);
		const a = k * 1.26,
			lean = main ? 0.04 : 0.34 + 0.3 * hash(k);
		const foot = main ? v(0, 0) : v(0.1 * cos(a), 0, 0.1 * sin(a));
		const turn = new Matrix4()
			.makeRotationAxis(v(sin(a), 0, -cos(a)), -lean)
			.setPosition(foot);
		s.placed(turn, () => {
			for (let f = 0; f < 6; f++)
				s.patch(
					3,
					1,
					(u, w, out) => {
						const b = ((f + w) * PI) / 3;
						// Broad below, narrow at the neck, then a point that is off its middle.
						const r = wide * [0.86, 1, 0.8, 0][Math.round(u * 3)];
						const y = tall * [-0.12, 0.3, 0.74, 1][Math.round(u * 3)];
						out.set(r * cos(b) + (u === 1 ? 0.3 * wide : 0), y, r * sin(b));
					},
					{
						color: (u) => ice(0.15 + 0.85 * u),
						gloss: 0.95,
						glow: (u) => 0.08 + 0.4 * u,
						seed: hash(k),
					},
				);
		});
	}
	return s.build();
}

/** One hurdle of a fence, one unit wide along Z: two stakes with woven boughs between them. */
export function hurdleShape() {
	const s = new Sculpt();
	const bark = ramp(0x4a2712, 0x8f5a26, 0xc98d42);
	for (const z of [-0.42, 0.42]) {
		s.limb(
			[
				[0, -0.2, z, 0.075],
				[0.02, 0.4, z, 0.07],
				[-0.01, 0.9, z, 0.066],
				[0, 1.08, z, 0.05],
				[0, 1.3, z, 0.002],
			],
			{ color: bark, pattern: surface.horn, gloss: 0.25 },
			{ rows: 16, sides: 9, caps: [0, 0], up: v(1, 0, 0) },
		);
		// Two rings of light bind each stake.
		for (const y of [0.32, 0.86])
			s.limb(
				[
					[0, y - 0.03, z, 0.078],
					[0, y, z, 0.092],
					[0, y + 0.03, z, 0.078],
				],
				{ color: 0xffd070, glow: 1.1, gloss: 0.8 },
				{ rows: 4, sides: 12, caps: [0, 0], up: v(1, 0, 0) },
			);
	}
	for (let i = 0; i < 6; i++) {
		const y = 0.1 + i * 0.165,
			side = i % 2 ? 1 : -1;
		s.limb(
			[-0.56, -0.42, 0, 0.42, 0.56].map(
				(z, k) =>
					[
						side * (k === 2 ? -0.05 : k % 2 ? 0.1 : 0.03),
						y + 0.03 * sin(z * 5 + i * 2),
						z,
						0.034 - 0.006 * Math.abs(k - 2),
					] as const,
			),
			{ color: bark, pattern: surface.horn, gloss: 0.25, seed: hash(i) },
			{ rows: 18, sides: 6, up: v(0, 1, 0) },
		);
		for (let k = 0; k < 4; k++)
			s.leaf(
				{
					base: v(side * 0.05, y, -0.4 + 0.24 * k + 0.1 * hash(i + k * 7)),
					along: v(side * 0.8, 0.6 + hash(k), hash(k + i) - 0.5),
					face: v(-0.4, 1, 0),
					length: 0.13,
					width: 0.024,
					outline: spike,
					rows: 3,
				},
				{ color: ramp(0x6d3a14, 0xffb648), glow: 0.3, seed: hash(k + i) },
			);
	}
	return s.build();
}

/** A breaking wave, one unit wide along Z, that rolls towards +X. Made to be stretched along Z. */
export function waveShape() {
	const s = new Sculpt();
	const water = ramp(0x06264f, 0x0f5c9e, 0x2fa8dc, 0xd8f8ff);
	// The face of the wave rises, hangs over and throws its lip forward.
	const curve = [
		[-0.75, 0],
		[-0.45, 0.1],
		[-0.2, 0.34],
		[0, 0.6],
		[0.2, 0.7],
		[0.38, 0.6],
		[0.42, 0.42],
	];
	/** Height and advance of the crest across the river. */
	const crest = (z: number) =>
		0.74 + 0.2 * sin(z * 13 + 1) + 0.13 * sin(z * 29 + 2) + 0.06 * sin(z * 61);
	const lead = (z: number) => 0.1 * sin(z * 9 + 2) + 0.05 * sin(z * 37);
	const point = (u: number, w: number, out: Vector3) => {
		const x = u * (curve.length - 1),
			i = Math.min(curve.length - 2, Math.floor(x));
		const e = x - i,
			k = e * e * (3 - 2 * e);
		const [cx, cy] = [0, 1].map(
			(n) => curve[i][n] + (curve[i + 1][n] - curve[i][n]) * k,
		);
		const z = w - 0.5,
			full =
				Math.sin(Math.min(1, (0.5 - Math.abs(z)) / 0.34) * (PI / 2)) ** 1.4;
		const ridge = 0.022 * sin(z * 150 + 5 * u) * sin(u * PI);
		return out.set(
			cx + lead(z) * u + ridge,
			(cy * crest(z) + ridge) * full,
			z + 0.012 * sin(u * 9 + z * 20),
		);
	};
	s.patch(30, 96, point, {
		color: (u, w) => {
			// Streaks of foam run up the face and gather at the lip.
			const streak = Math.max(0, sin(w * 210 + 6 * sin(u * 5 + w * 17))) ** 3;
			return water(
				Math.min(
					1,
					0.05 + 0.5 * u + (0.25 + 0.4 * u) * streak * u + 0.5 * u ** 6,
				),
			);
		},
		gloss: 1,
		glow: (u) => 0.04 + 0.32 * u ** 3,
		sway: (u) => 0.03 * u,
	});
	// Claws of foam reach out of the lip.
	const base = new Vector3();
	for (let i = 0; i < 110; i++) {
		const w = 0.03 + 0.94 * hash(i + 60);
		point(0.8 + 0.2 * hash(i + 31), w, base);
		s.leaf(
			{
				base: base.clone(),
				along: v(1, -0.9 + 1.5 * hash(i), 0.12 * (hash(i + 5) - 0.5)),
				face: v(0.4, 1, 0),
				length: 0.09 + 0.17 * hash(i + 9),
				width: 0.007 + 0.006 * hash(i + 3),
				bend: -0.55,
				outline: lock,
				rows: 5,
			},
			{
				color: 0xf4fdff,
				glow: 0.5,
				gloss: 0.6,
				sway: (u) => 0.03 * u,
				seed: hash(i),
			},
		);
	}
	return s.build();
}

/** One cast-off scale, one unit long. */
export function scaleShape() {
	const s = new Sculpt();
	s.leaf(
		{
			base: v(-0.5, 0),
			along: v(1, 0),
			face: v(0, 1),
			length: 1,
			width: 0.42,
			bend: 0.18,
			fold: 0.3,
			outline: (u) => Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) ** 0.8,
			rows: 8,
			columns: 6,
		},
		{
			color: ramp(0xb87412, 0xffc64c, 0xfff2bc),
			pattern: surface.metal,
			gloss: 0.9,
			glow: (u) => 0.2 + 0.5 * u,
		},
	);
	return s.build();
}

/** A slab of ground that a blow throws up, about one unit wide. */
export function slabShape() {
	const s = new Sculpt();
	s.blob(
		v(0, 0),
		v(0.5, 0.2, 0.42),
		{
			color: ramp(0x3a3027, 0x75614a),
			pattern: surface.vein,
			gloss: 0.2,
			glow: 0.5,
		},
		9,
		11,
		(d) => 1 + 0.3 * sin(d.x * 7 + d.z * 5) * cos(d.y * 6 + d.z * 3),
	);
	return s.build();
}
