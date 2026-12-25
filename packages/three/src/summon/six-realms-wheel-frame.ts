import { Matrix4, type Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { lotus } from "./dharma-colossus-relics";
import { Sculpt } from "./sculpt";
import { type Brush, type Ring, ramp, surface } from "./sculpt-brush";
import { grain, rune, v } from "./six-realms-wheel-parts";

const { cos, sin, PI, abs, max, min, sign } = Math;

/** Distance of the worlds from the hub, and radius of the cradle round each. */
export const reach = 2.15;
export const cradle = 0.86;
/** Radius of the band of stone, and the angle by which each cradle opens on either side. */
const band = 1.14;
const open = 2.02;

/** Ends of a cradle's arms from the middle of its world, as the wheel lies at rest. */
export const tips = (i: number) => {
	const a = (i * PI) / 3 + PI / 2;
	return [1, -1].map((side) => {
		const b = a + PI + side * open;
		return v(
			reach * cos(a) + cradle * cos(b),
			reach * sin(a) + cradle * sin(b),
		);
	});
};

const stone = ramp(0x2b2a33, 0x716a70, 0xb9ad9d);
const bronze = ramp(0x3c2108, 0xa86a22, 0xf2c469);
const cast: Brush = {
	color: (u, w) => bronze(0.52 + 0.4 * (grain(u * 60, w * 8) - 0.5)),
	pattern: surface.metal,
	gloss: 0.62,
};

interface Hoop {
	radius: number;
	/** Half the breadth in the plane of the wheel and half the thickness. */
	wide: number;
	thick: number;
	rows?: number;
	columns?: number;
	/** Height of the carving on both faces, by angle and by place across the band. */
	carve?: (angle: number, across: number) => number;
}

/** A ring with flat faces in the plane across +Z. */
function hoop(
	s: Sculpt,
	{ radius, wide, thick, rows = 150, columns = 12, carve }: Hoop,
	brush: Brush,
) {
	s.patch(
		rows,
		columns,
		(u, w, out) => {
			const a = u * 2 * PI,
				b = w * 2 * PI;
			// A rounded rectangle.
			const x = sign(cos(b)) * abs(cos(b)) ** 0.4,
				z = sign(sin(b)) * abs(sin(b)) ** 0.4;
			const face = abs(z) ** 6;
			const lift = carve ? carve(a, x) * face : 0;
			const r = radius + wide * x;
			out.set(r * cos(a), r * sin(a), (thick + lift) * z);
		},
		brush,
		true,
	);
}

/** Square spirals that run round the band, cut into the stone. */
function meander(angle: number, x: number) {
	const cells = 48;
	const f = ((angle / (2 * PI)) * cells) % 1;
	const y = abs(x);
	if (y < 0.42) return -0.018;
	if (y > 0.9) return 0.012;
	const row = (y - 0.42) / 0.48;
	const line =
		(row > 0.72 && f < 0.84) ||
		(f < 0.16 && row > 0.1) ||
		(row < 0.24 && f < 0.62) ||
		(f > 0.46 && f < 0.62 && row < 0.52);
	return line ? 0.012 : -0.006;
}

/** A beam from the hub to a cradle, bound with rings of bronze. */
function spoke(s: Sculpt, along: Vector3) {
	const across = v(-along.y, along.x);
	const at = (r: number, z = 0) => along.clone().multiplyScalar(r).setZ(z);
	const ring = (r: number, high: number, wide = high): Ring => {
		const p = at(r);
		return [p.x, p.y, p.z, high, wide];
	};
	s.limb(
		[
			ring(0.26, 0.07, 0.1),
			ring(0.5, 0.05, 0.062),
			ring(0.72, 0.062, 0.086),
			ring(0.98, 0.055, 0.064),
			ring(1.24, 0.07, 0.094),
		],
		{
			color: (u, w) => stone(0.6 + 0.6 * (grain(u * 14, w * 9, along.x) - 0.5)),
			pattern: surface.fur,
			cells: [2, 2],
			gloss: 0.35,
		},
		{
			rows: 30,
			sides: 20,
			caps: [0, 0],
			up: v(0, 0, 1),
			// Fluted, with a flat front.
			profile: (u, a) => 1 + 0.08 * cos(8 * a) - 0.06 * sin(u * 40) ** 8,
		},
	);
	for (const [r, size] of [
		[0.34, 0.1],
		[0.6, 0.075],
		[0.64, 0.085],
		[0.84, 0.082],
		[0.88, 0.075],
		[1.29, 0.105],
	]) {
		const p = at(r);
		s.limb(
			[-0.018, 0, 0.018].map((d): Ring => {
				const q = p.clone().addScaledVector(along, d);
				return [q.x, q.y, q.z, size, size * 1.18];
			}),
			cast,
			{ rows: 4, sides: 16, caps: [0, 0], up: v(0, 0, 1) },
		);
	}
	// A boss of flame-red glass marks the middle.
	s.blob(
		at(0.74, 0.066),
		v(0.045, 0.045, 0.03),
		{ color: 0xff7a3c, glow: 1.2, gloss: 1 },
		7,
		12,
	);
	// Curled brackets join the beam to the band.
	for (const side of [1, -1])
		for (const face of [1, -1])
			s.limb(
				[0, 0.25, 0.5, 0.75, 1].map((u): Ring => {
					const turn = u * 4.4;
					const r = 0.16 * (1 - 0.72 * u);
					const p = at(0.99 + 0.17 - r * cos(turn)).addScaledVector(
						across,
						side * (0.1 + r * sin(turn) * 0.9),
					);
					return [p.x, p.y, face * 0.05, 0.024 * (1 - 0.5 * u)];
				}),
				cast,
				{ rows: 14, sides: 7, up: v(0, 0, 1) },
			);
}

/** Two arms that hold a world. Flames of bronze run along their backs. */
function arms(s: Sculpt, i: number, along: Vector3) {
	const a = (i * PI) / 3 + PI / 2;
	const center = along.clone().multiplyScalar(reach);
	const on = (u: number, r: number, side: number, z = 0) => {
		const b = a + PI + side * open * u;
		return v(center.x + r * cos(b), center.y + r * sin(b), z);
	};
	for (const side of [1, -1]) {
		s.limb(
			Array.from({ length: 13 }, (_, k): Ring => {
				const u = k / 12;
				const p = on(u, cradle + 0.02 * sin(u * PI), side);
				return [p.x, p.y, 0, 0.07 * (1 - 0.72 * u), 0.05 * (1 - 0.6 * u)];
			}),
			{ ...cast, glow: (u) => 0.5 * u ** 6 },
			{
				rows: 46,
				sides: 12,
				caps: [0, 0.03],
				up: v(0, 0, 1),
				profile: (u) => 1 + 0.12 * max(0, sin(u * 58)) ** 3 * (1 - u),
			},
		);
		for (let k = 0; k < 8; k++) {
			const u = 0.12 + k * 0.105;
			const out = on(u, 1, side).sub(center);
			const lean = on(u + 0.2, 1, side)
				.sub(center)
				.sub(out);
			s.leaf(
				{
					base: on(u, cradle + 0.03, side),
					along: out.addScaledVector(lean, 1.1),
					face: v(0, 0, 1),
					length: 0.17 * (1 - 0.45 * u),
					width: 0.042,
					curl: 0.3 * side,
					fold: -0.5,
					rows: 6,
					columns: 4,
				},
				{ ...cast, glow: (x) => 0.35 * x * x },
			);
		}
		// Chains hang from an eye at the end of each arm.
		const eye = on(1, cradle, side);
		s.limb(
			Array.from({ length: 13 }, (_, k): Ring => {
				const b = (k / 12) * 2 * PI;
				return [eye.x + 0.055 * cos(b), eye.y + 0.055 * sin(b), 0, 0.017];
			}),
			cast,
			{ rows: 18, sides: 7, caps: [0, 0], up: v(0, 0, 1) },
		);
	}
}

/** The wheel of stone and bronze, without its worlds, in the plane across +Z. */
export function frameShape() {
	const s = new Sculpt();
	hoop(
		s,
		{
			radius: band,
			wide: 0.17,
			thick: 0.075,
			rows: 480,
			columns: 22,
			carve: meander,
		},
		{
			color: (u, w) => {
				const x = abs(cos(w * 2 * PI));
				const worn = grain(u * 90, w * 12);
				return stone(0.34 + 0.4 * worn + (x > 0.7 ? 0.2 : 0));
			},
			pattern: surface.fur,
			cells: [40, 2],
			gloss: 0.3,
		},
	);
	hoop(s, { radius: band + 0.19, wide: 0.026, thick: 0.095 }, cast);
	hoop(s, { radius: band - 0.19, wide: 0.022, thick: 0.09 }, cast);
	hoop(s, { radius: 0.42, wide: 0.03, thick: 0.08, rows: 60 }, cast);
	// Studs on the outer ring, and signs that shine in the groove of the band.
	for (let i = 0; i < 60; i++) {
		const a = (i / 60) * 2 * PI;
		if (min(i % 10, 10 - (i % 10)) < 1) continue;
		s.blob(
			v((band + 0.19) * cos(a), (band + 0.19) * sin(a), 0.095),
			v(0.022, 0.022, 0.02),
			cast,
			5,
			8,
		);
	}
	for (let i = 0; i < 30; i++) {
		if (i % 5 === 0) continue;
		const a = PI / 2 - (i / 30) * 2 * PI;
		s.placed(
			new Matrix4()
				.makeRotationZ(a - PI / 2)
				.scale(v(0.14, 0.14, 0.14))
				.setPosition(band * cos(a), band * sin(a), 0.082),
			() =>
				rune(s, i + 1, {
					color: 0xffc27a,
					glow: 0.75 + 0.5 * hash(i),
					gloss: 0.6,
				}),
		);
	}
	for (let i = 0; i < 6; i++) {
		const a = (i * PI) / 3 + PI / 2;
		spoke(s, v(cos(a), sin(a)));
		arms(s, i, v(cos(a), sin(a)));
		// Two thin rods stand between the beams.
		for (const lean of [-0.16, 0.16]) {
			const b = a + PI / 6;
			s.limb(
				[
					[0.43 * cos(b + lean), 0.43 * sin(b + lean), 0, 0.017],
					[0.7 * cos(b + lean * 0.4), 0.7 * sin(b + lean * 0.4), 0, 0.026],
					[0.95 * cos(b + lean), 0.95 * sin(b + lean), 0, 0.017],
				],
				cast,
				{ rows: 10, sides: 8, caps: [0, 0], up: v(0, 0, 1) },
			);
		}
	}
	// A lotus of dark metal opens at the hub and holds a coal.
	s.placed(new Matrix4().makeRotationX(PI / 2), () =>
		lotus(
			s,
			v(0, 0.03),
			0.3,
			[
				[10, 0.92, 0.72],
				[8, 0.6, 0.62],
			],
			ramp(0x4a1420, 0xb8551c, 0xffd98a),
			4,
		),
	);
	s.blob(v(0, 0, 0), v(0.31, 0.31, 0.06), cast, 10, 28);
	s.blob(
		v(0, 0, 0.1),
		v(0.12, 0.12, 0.11),
		{ color: 0xffb066, glow: 1.5, gloss: 1 },
		12,
		18,
	);
	return s.build();
}

/** One link of a chain, long in +X. Its neighbours stand across it. */
export function linkShape() {
	const s = new Sculpt();
	s.limb(
		Array.from({ length: 13 }, (_, k): Ring => {
			const a = (k / 12) * 2 * PI;
			return [0.62 * cos(a), 0.34 * sin(a), 0, 0.13];
		}),
		{ color: 0xb07a34, pattern: surface.metal, gloss: 0.65 },
		{ rows: 16, sides: 6, caps: [0, 0], up: v(0, 0, 1) },
	);
	return s.build();
}

/** A splinter of a broken world. */
export function rubbleShape() {
	const s = new Sculpt();
	s.blob(
		v(0, 0, 0),
		v(1, 0.7, 0.8),
		{
			color: (u, w) => stone(0.1 + 0.8 * grain(u * 6, w * 8)),
			pattern: surface.fur,
			gloss: 0.12,
		},
		7,
		9,
		(d) => 0.62 + 0.66 * grain(d.x * 2.4 + 3, d.y * 2.4, d.z * 2.4),
	);
	return s.build();
}
