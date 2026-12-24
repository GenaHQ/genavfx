import { Vector3 } from "three";
import { hash } from "../ultimate-palette";
import type { Sculpt } from "./sculpt";
import { type Ring, ramp, spike, surface } from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
export const gold = ramp(0x8a4f0c, 0xffc94d, 0xfff3c4);
export const gilt = {
	color: gold,
	pattern: surface.metal,
	gloss: 0.8,
	glow: 0.05,
} as const;
const flame = ramp(0xff5a12, 0xffc04a, 0xfff4c8);

/** A ring in the plane across +X. */
export function hoop(
	s: Sculpt,
	at: Vector3,
	radius: number,
	thick: number,
	rows = 72,
	brush: Parameters<Sculpt["limb"]>[1] = gilt,
) {
	s.limb(
		Array.from({ length: 33 }, (_, i): Ring => {
			const a = (i / 32) * Math.PI * 2;
			return [
				at.x,
				at.y + radius * Math.cos(a),
				at.z + radius * Math.sin(a),
				thick,
			];
		}),
		brush,
		{ rows, sides: 8, caps: [0, 0], up: v(1, 0, 0) },
	);
}

/** Thunderbolt along Y with four curved prongs round the point at either end. */
export function vajra(s: Sculpt) {
	s.blob(v(0, 0, 0), v(0.05, 0.05, 0.05), gilt, 10, 14);
	for (const end of [1, -1]) {
		s.limb(
			[
				[0, 0.03 * end, 0, 0.028],
				[0, 0.09 * end, 0, 0.05],
				[0, 0.13 * end, 0, 0.026],
				[0, 0.36 * end, 0, 0.018],
				[0, 0.43 * end, 0, 0.001],
			],
			gilt,
			{ rows: 18, sides: 12, up: v(1, 0, 0) },
		);
		for (let i = 0; i < 4; i++) {
			const a = (i * Math.PI) / 2 + 0.4;
			const [c, d] = [Math.cos(a), Math.sin(a)];
			s.limb(
				[
					[0.03 * c, 0.12 * end, 0.03 * d, 0.014],
					[0.11 * c, 0.2 * end, 0.11 * d, 0.018],
					[0.1 * c, 0.31 * end, 0.1 * d, 0.015],
					[0.012 * c, 0.41 * end, 0.012 * d, 0.003],
				],
				gilt,
				{ rows: 14, sides: 8, up: v(-d, 0, c) },
			);
		}
	}
}

/** Wheel of the law across +X, with eight spokes and a blade at the end of each. */
export function lawWheel(s: Sculpt, radius: number) {
	hoop(s, v(0, 0, 0), radius, radius * 0.075, 48);
	hoop(s, v(0, 0, 0), radius * 0.82, radius * 0.03, 40);
	s.blob(
		v(0, 0, 0),
		v(0.12, 0.2, 0.2).multiplyScalar(radius),
		{ color: 0xff4a2c, glow: 1.3, gloss: 1 },
		10,
		14,
	);
	hoop(s, v(0, 0, 0), radius * 0.24, radius * 0.045, 24);
	for (let i = 0; i < 8; i++) {
		const a = (i * Math.PI) / 4;
		const [c, d] = [Math.cos(a), Math.sin(a)];
		s.limb(
			[0.22, 0.5, 0.62, 0.8].map(
				(r, k): Ring => [
					0,
					r * radius * c,
					r * radius * d,
					radius * [0.04, 0.03, 0.055, 0.03][k],
				],
			),
			gilt,
			{ rows: 10, sides: 7, caps: [0, 0], up: v(1, 0, 0) },
		);
		s.leaf(
			{
				base: v(0, radius * 1.02 * c, radius * 1.02 * d),
				along: v(0, c, d),
				face: v(1, 0, 0),
				length: radius * 0.42,
				width: radius * 0.12,
				outline: spike,
				rows: 5,
				columns: 4,
			},
			{ ...gilt, glow: 0.4 },
		);
	}
}

/** A lotus that opens upwards. */
export function lotus(
	s: Sculpt,
	at: Vector3,
	size: number,
	rows: readonly (readonly [count: number, lean: number, long: number])[],
	color = ramp(0xc92a4e, 0xff8fa2, 0xffe9c2),
	columns = 5,
) {
	for (const [k, [count, lean, long]] of rows.entries())
		for (let i = 0; i < count; i++) {
			const a = ((i + (k % 2) * 0.5) / count) * Math.PI * 2;
			const [c, d] = [Math.cos(a), Math.sin(a)];
			const root = size * (0.3 + 0.5 * lean);
			s.leaf(
				{
					base: at.clone().add(v(root * c, -0.05 * size * k, root * d)),
					along: v(c * lean, 1 - lean * 0.72, d * lean),
					face: v(-c * (1 - lean), 1, -d * (1 - lean)),
					length: size * long,
					width: (size * long * 3.1) / Math.sqrt(count * 4),
					bend: 0.32,
					fold: -0.42,
					rows: 9,
					columns,
				},
				{
					color,
					pattern: surface.feather,
					cells: [1, 1],
					gloss: 0.5,
					glow: (u) => 0.05 + 0.5 * u ** 3,
					seed: hash(i + k * 31),
				},
			);
		}
}

/** The wish-granting jewel in a crown of fire. */
export function burningJewel(s: Sculpt, size: number) {
	s.blob(
		v(0, size, 0),
		v(size, size * 1.15, size),
		{ color: 0xaef4ff, glow: 1.5, gloss: 1 },
		14,
		18,
		(d) => 1 + 0.22 * Math.max(0, d.y) ** 6,
	);
	for (let i = 0; i < 16; i++) {
		const a = i * 2.4;
		s.leaf(
			{
				base: v(
					size * Math.cos(a),
					size * (0.2 + 0.9 * hash(i)),
					size * Math.sin(a),
				),
				along: v(0.35 * Math.cos(a), 1, 0.35 * Math.sin(a)),
				face: v(Math.cos(a), 0, Math.sin(a)),
				length: size * (1.6 + hash(i + 4)),
				width: size * 0.32,
				curl: 0.35 * (hash(i + 8) - 0.5),
				rows: 7,
			},
			{ color: flame, glow: 0.9, sway: (u) => 0.03 * u, seed: hash(i) },
		);
	}
}

/** A pagoda of five storeys that shines from its windows. */
export function pagoda(s: Sculpt) {
	for (let k = 0; k < 5; k++) {
		const y = k * 0.105;
		const r = 0.12 - k * 0.017;
		const turned = v(1, 0, 0);
		s.limb(
			[
				[0, y, 0, r * 0.72],
				[0, y + 0.07, 0, r * 0.7],
			],
			{ color: 0xffe08a, glow: 0.95 },
			{ rows: 2, sides: 8, caps: [0, 0], up: turned },
		);
		s.limb(
			[
				[0, y + 0.058, 0, r * 1.5],
				[0, y + 0.068, 0, r * 1.18],
				[0, y + 0.105, 0, r * 0.66],
			],
			gilt,
			{ rows: 5, sides: 8, caps: [0, 0], up: turned },
		);
		for (let i = 0; i < 8; i++) {
			const a = ((i + 0.5) * Math.PI) / 4;
			s.leaf(
				{
					base: v(r * 1.2 * Math.cos(a), y + 0.064, r * 1.2 * Math.sin(a)),
					along: v(Math.cos(a), 0.35, Math.sin(a)),
					face: v(0, 1, 0),
					length: r * 0.62,
					width: 0.012,
					bend: 0.4,
					rows: 4,
				},
				gilt,
			);
		}
	}
	s.limb(
		[
			[0, 0.52, 0, 0.03],
			[0, 0.6, 0, 0.022],
			[0, 0.74, 0, 0.002],
		],
		{ ...gilt, glow: 0.5 },
		{
			rows: 12,
			sides: 10,
			up: v(1, 0, 0),
			profile: (u) => 1 + 0.4 * Math.sin(u * 40),
		},
	);
}

/** Aureole behind the head and the wide mandala of fire round the thousand hands. */
export function aureole(
	s: Sculpt,
	inner: number,
	outer: number,
	center: Vector3,
) {
	const { x, y, z } = center;
	s.bound(inner, () => {
		for (const [r, thick] of [
			[0.62, 0.02],
			[0.98, 0.034],
			[1.1, 0.014],
		])
			hoop(s, center, r, thick);
		for (let i = 0; i < 16; i++) {
			const a = (i / 16) * Math.PI * 2;
			const [c, d] = [Math.cos(a), Math.sin(a)];
			s.leaf(
				{
					base: v(x, y + 0.6 * c, z + 0.6 * d),
					along: v(0, c, d),
					face: v(1, 0, 0),
					length: 0.36,
					width: 0.085,
					fold: 0.4,
					rows: 8,
					columns: 4,
				},
				{ ...gilt, glow: (u) => 0.15 + 0.6 * u },
			);
			s.blob(
				v(x + 0.03, y + 1.04 * c, z + 1.04 * d),
				v(0.03, 0.038, 0.038),
				{
					color: i % 2 ? 0xff4530 : 0x45ead6,
					glow: 1,
					gloss: 1,
				},
				6,
				9,
			);
			for (const lean of [-1, 0, 1])
				s.leaf(
					{
						base: v(x, y + 1.1 * c, z + 1.1 * d),
						along: v(0, c - 0.45 * lean * d, d + 0.45 * lean * c),
						face: v(1, 0, 0),
						length: lean ? 0.17 : 0.3,
						width: 0.04,
						curl: 0.3 * lean,
						rows: 7,
					},
					{ color: flame, glow: 0.85, sway: (u) => 0.015 * u, seed: hash(i) },
				);
		}
	});
	s.bound(outer, () => {
		const middle = v(x - 0.12, y - 0.55, z);
		for (const [r, thick] of [
			[2.72, 0.03],
			[2.9, 0.045],
			[3.02, 0.018],
		])
			hoop(s, middle, r, thick, 120);
		for (let i = 0; i < 48; i++) {
			const a = (i / 48) * Math.PI * 2;
			const [c, d] = [Math.cos(a), Math.sin(a)];
			const at = (r: number, forward = 0) =>
				v(middle.x + forward, middle.y + r * c, middle.z + r * d);
			s.blob(
				at(2.81, 0.03),
				v(0.03, 0.034, 0.034),
				{ color: i % 3 ? 0xffe9a4 : 0xff4a34, glow: 0.9, gloss: 1 },
				5,
				7,
			);
			for (const lean of i % 2 ? [0] : [-1, 0, 1])
				s.leaf(
					{
						base: at(3.02),
						along: v(0, c - 0.4 * lean * d, d + 0.4 * lean * c),
						face: v(1, 0, 0),
						length: (lean ? 0.3 : 0.5) * (0.8 + 0.4 * hash(i)),
						width: 0.075,
						curl: 0.24 * (lean || (i % 2 ? 1 : -1)),
						rows: 8,
					},
					{
						color: flame,
						glow: (u) => 0.35 + 0.65 * u,
						sway: (u) => 0.04 * u,
						seed: hash(i + 3),
					},
				);
		}
	});
}
