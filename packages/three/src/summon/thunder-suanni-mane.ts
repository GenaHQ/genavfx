import { Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { pair, type Sculpt } from "./sculpt";
import { type Binding, type Ring, ramp, surface } from "./sculpt-brush";
import { mix, type SuanniBones, spineBone } from "./thunder-suanni-body";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);

const amber = ramp(0x6b2403, 0xc9640b, 0xffb52c, 0xffe9a0);
const flame = ramp(0x6e2203, 0xc9620a, 0xf9a51f, 0xffdc7a);

interface Curl {
	base: Vector3;
	/** Way of the lock from its root, and the side it rolls towards. */
	along: Vector3;
	roll: Vector3;
	/** Out of the skin. The heart of the curl stands up like a snail shell. */
	out: Vector3;
	/** Straight part, first radius of the roll and thickness of the lock. */
	reach: number;
	radius: number;
	thick: number;
	turns?: number;
	bone: Binding;
	seed: number;
	rows?: number;
}

/** A lock of hair that rolls up into a tight spiral, the mark of a guardian lion. */
export function curl(
	s: Sculpt,
	{
		base,
		along,
		roll,
		out,
		reach,
		radius,
		thick,
		turns = 1.45,
		bone,
		seed,
		rows = 18,
	}: Curl,
) {
	const heart = base
		.clone()
		.addScaledVector(along, reach)
		.addScaledVector(roll, radius);
	const rings: Ring[] = [];
	const put = (p: Vector3, r: number) => rings.push([p.x, p.y, p.z, r]);
	for (const u of [0, 0.5])
		put(
			base.clone().addScaledVector(along, reach * u),
			thick * (0.7 + 0.5 * u),
		);
	const steps = 12;
	for (let i = 0; i <= steps; i++) {
		const u = i / steps;
		const a = u * turns * Math.PI * 2;
		const r = radius * (1 - 0.86 * u ** 0.9);
		put(
			heart
				.clone()
				.addScaledVector(roll, -r * Math.cos(a))
				.addScaledVector(along, r * Math.sin(a))
				.addScaledVector(out, thick * 1.5 * u),
			thick * (1 - 0.42 * u),
		);
	}
	s.limb(
		rings,
		{
			color: (u, a) => amber(0.18 + 0.62 * u + 0.16 * Math.cos(a * 25)),
			pattern: surface.hair,
			cells: [3, 1],
			gloss: 0.55,
			glow: (u) => 0.04 + 0.34 * u * u,
			bone,
			seed,
		},
		{ rows, sides: 6, up: out, caps: [0, 0.1] },
	);
}

/** Middle of the mane, way through it and radii, from the face back to the shoulders. */
const hoops = [
	{
		x: 1.4,
		y: 1.63,
		turn: 0.05,
		high: 0.37,
		wide: 0.41,
		count: 19,
		size: 1.02,
	},
	{
		x: 1.25,
		y: 1.6,
		turn: 0.15,
		high: 0.46,
		wide: 0.49,
		count: 21,
		size: 1.16,
	},
	{
		x: 1.07,
		y: 1.52,
		turn: 0.32,
		high: 0.51,
		wide: 0.53,
		count: 21,
		size: 1.28,
	},
	{
		x: 0.88,
		y: 1.41,
		turn: 0.5,
		high: 0.52,
		wide: 0.53,
		count: 21,
		size: 1.28,
	},
	{ x: 0.7, y: 1.28, turn: 0.62, high: 0.49, wide: 0.49, count: 19, size: 1.2 },
] as const;

export function suanniMane(s: Sculpt, b: SuanniBones) {
	const bones: Binding[] = [
		b.head,
		mix(b.head, b.neck, 0.12),
		mix(b.head, b.neck, 0.6),
		mix(b.neck, b.chest, 0.15),
		mix(b.neck, b.chest, 0.6),
	];
	/** A place on the mane and the directions there. */
	const spot = (row: number, angle: number) => {
		const { x, y, turn, high, wide } = hoops[row];
		const [c, d] = [Math.cos(turn), Math.sin(turn)];
		const [up, side] = [Math.cos(angle), Math.sin(angle)];
		return {
			at: v(x - d * up * high, y + c * up * high, side * wide),
			back: v(-c, -d),
			out: v(-d * up, c * up, side).normalize(),
		};
	};
	for (const [row, { count, size }] of hoops.entries()) {
		for (let i = 0; i < count; i++) {
			const h = hash(i + row * 41);
			// Both halves mirror each other, with one lock on the crown.
			const share = (i - (count - 1) / 2) / count;
			const { at, back, out } = spot(row, share * Math.PI * 2);
			const round = new Vector3().crossVectors(out, back).normalize();
			if (share < 0) round.negate();
			const along = back
				.clone()
				.addScaledVector(round, -0.5)
				.addScaledVector(out, 0.2)
				.normalize();
			const roll = round.addScaledVector(along, -round.dot(along)).normalize();
			curl(s, {
				base: at.addScaledVector(out, -0.012),
				along,
				roll,
				out,
				reach: 0.07 * size,
				radius: (0.066 + 0.014 * h) * size,
				thick: 0.029 * size,
				bone: bones[row],
				seed: h,
			});
		}
		// Pointed locks stand up between the curls and give the mane its outline.
		const locks = 58;
		for (let i = 0; i < locks; i++) {
			const h = hash(i * 3 + row * 17);
			const angle = ((i + 0.5 * (row % 2)) / locks) * Math.PI * 2;
			const { at, back, out } = spot(row, angle);
			s.leaf(
				{
					base: at.addScaledVector(out, -0.05),
					along: back.clone().addScaledVector(out, 0.75 + 0.35 * h),
					face: out,
					length: (0.25 + 0.17 * h) * size,
					width: 0.034,
					bend: -0.34,
					curl: 0.9 * (h - 0.5),
					rows: 7,
				},
				{
					color: flame,
					pattern: surface.hair,
					glow: (u) => 0.02 + 0.2 * u * u,
					sway: (u) => 0.035 * u * u,
					bone: bones[row],
					seed: h,
				},
			);
		}
	}
	frame(s, b);
	ridge(s, b);
	brows(s, b);
	plume(s, b);
}

/** Short hair stands in a ring round the face and closes the gap before the first curls. */
function frame(s: Sculpt, b: SuanniBones) {
	const count = 90;
	for (let i = 0; i < count; i++) {
		const h = hash(i + 700);
		const a = ((i + 0.6 * h) / count) * Math.PI * 2;
		const [up, side] = [Math.cos(a), Math.sin(a)];
		s.leaf(
			{
				base: v(1.4 + 0.06 * hash(i + 720), 1.63 + 0.27 * up, 0.3 * side),
				along: v(-0.7, 0.9 * up, 0.9 * side),
				face: v(0.6, up, side),
				length: 0.17 + 0.09 * h,
				width: 0.03,
				bend: -0.3,
				curl: 0.8 * (h - 0.5),
				rows: 6,
			},
			{
				color: flame,
				pattern: surface.hair,
				glow: (u) => 0.02 + 0.2 * u * u,
				sway: (u) => 0.02 * u * u,
				bone: b.head,
				seed: h,
			},
		);
	}
}

/** Long hair streams over the shoulders, and a comb of small curls follows the spine. */
function ridge(s: Sculpt, b: SuanniBones) {
	for (let i = 0; i < 96; i++) {
		const h = hash(i + 300);
		const a = (i / 96 - 0.5) * 3.7;
		s.leaf(
			{
				base: v(
					0.62 - 0.14 * hash(i + 5),
					1.2 + 0.4 * Math.cos(a),
					0.4 * Math.sin(a),
				),
				along: v(-1, 0.25 * Math.cos(a) - 0.12, 0.3 * Math.sin(a)),
				face: v(0.1, Math.cos(a), Math.sin(a)),
				length: 0.42 + 0.3 * h,
				width: 0.038,
				bend: 0.06,
				curl: 0.4 * (hash(i + 9) - 0.5),
				rows: 9,
			},
			{
				color: flame,
				pattern: surface.hair,
				glow: (u) => 0.02 + 0.24 * u * u,
				sway: (u) => 0.05 * u * u,
				bone: b.chest,
				seed: h,
			},
		);
	}
	for (let i = 0; i < 11; i++) {
		const x = 0.2 - i * 0.115;
		const side = i % 2 ? 1 : -1;
		curl(s, {
			base: v(x + 0.06, 1.49 - 0.012 * i, 0.03 * side),
			along: v(-1, 0.25, 0).normalize(),
			roll: v(0.25, 1, 0).normalize(),
			out: v(0, 0, side),
			reach: 0.06,
			radius: 0.06 - 0.0015 * i,
			thick: 0.028,
			bone: spineBone(b, x),
			seed: hash(i + 80),
			rows: 16,
		});
	}
	// A large scroll of three locks on each shoulder and each haunch.
	pair(s, (side) => {
		const r = side > 0;
		for (const [x, y, z, bone, size] of [
			[0.52, 1.12, 0.42, r ? b.shoulderR : b.shoulderL, 1],
			[-0.66, 1.06, 0.4, r ? b.hipR : b.hipL, 1.1],
		] as const)
			for (const [k, turn] of [0.2, 1.5, 2.9].entries())
				curl(s, {
					base: v(x, y, z),
					along: v(-Math.cos(turn), Math.sin(turn), 0.1).normalize(),
					roll: v(Math.sin(turn), Math.cos(turn), 0).normalize(),
					out: v(0, 0, 1),
					reach: 0.09 * size,
					radius: 0.066 * size,
					thick: 0.026 * size,
					bone,
					seed: k / 3,
					rows: 16,
				});
	});
}

/** Heavy brows, a curled beard and long whiskers. */
function brows(s: Sculpt, b: SuanniBones) {
	pair(s, () => {
		for (let i = 0; i < 4; i++) {
			const u = i / 3;
			curl(s, {
				base: v(1.655 - 0.1 * u, 1.805 + 0.045 * u, 0.06 + 0.17 * u),
				along: v(-0.3, 0.7, 0.25 + 0.55 * u).normalize(),
				roll: v(-0.9, 0.05, 0.3).normalize(),
				out: v(0.35, 0.4, 0.8).normalize(),
				reach: 0.055,
				radius: 0.042 + 0.006 * u,
				thick: 0.021,
				bone: b.head,
				seed: u,
				rows: 16,
			});
		}
		for (let i = 0; i < 5; i++) {
			const u = i / 4;
			curl(s, {
				base: v(1.68 - 0.36 * u, 1.29, 0.045 + 0.2 * u),
				along: v(-0.15 - 0.3 * u, -1, 0.15).normalize(),
				roll: v(-1, 0.15, 0.1).normalize(),
				out: v(0.2, -0.1, 1).normalize(),
				reach: 0.07 - 0.02 * u,
				radius: 0.052,
				thick: 0.025,
				bone: b.jaw,
				seed: u + 0.1,
				rows: 16,
			});
		}
		for (let i = 0; i < 5; i++) {
			const long = 0.34 + 0.12 * hash(i + 3);
			const y = 1.5 - 0.028 * i;
			s.limb(
				[
					[1.74 - 0.02 * i, y, 0.18, 0.0075],
					[1.76, y + 0.02, 0.2 + 0.35 * long, 0.006],
					[1.66, y - 0.02 - 0.03 * i, 0.2 + 0.75 * long, 0.0045],
					[1.5, y - 0.02 - 0.05 * i, 0.2 + long, 0.001],
				],
				{
					color: 0xfff2c4,
					glow: 0.5,
					sway: (u) => 0.03 * u * u,
					bone: b.head,
					seed: i / 5,
				},
				{ rows: 14, sides: 4 },
			);
		}
	});
	for (let i = 0; i < 40; i++) {
		const z = 0.26 * (hash(i) - 0.5);
		s.leaf(
			{
				base: v(1.7 - 0.24 * hash(i + 7), 1.3, z),
				along: v(-0.35, -1, 1.2 * z),
				face: v(1, -0.3, 0),
				length: 0.2 + 0.14 * hash(i + 4),
				width: 0.032,
				bend: -0.25,
				rows: 7,
			},
			{
				color: flame,
				pattern: surface.hair,
				glow: (u) => 0.03 + 0.35 * u * u,
				sway: (u) => 0.03 * u * u,
				bone: b.jaw,
				seed: hash(i),
			},
		);
	}
}

/** The tail stands up in a bush of fire. */
function plume(s: Sculpt, b: SuanniBones) {
	const path = [
		[-1.4, 1.46],
		[-1.5, 1.66],
		[-1.55, 1.88],
		[-1.54, 2.06],
	];
	for (let i = 0; i < 170; i++) {
		const u = i / 170;
		const k = Math.min(2, Math.floor(u * 3));
		const f = u * 3 - k;
		const a = i * 2.4;
		const h = hash(i + 500);
		const x = path[k][0] + (path[k + 1][0] - path[k][0]) * f,
			y = path[k][1] + (path[k + 1][1] - path[k][1]) * f;
		const open = 1 - 0.55 * u;
		s.leaf(
			{
				base: v(x + 0.05 * Math.cos(a), y, 0.05 * Math.sin(a)),
				along: v(
					0.75 * open * Math.cos(a) - 0.25,
					0.75 + 0.3 * u,
					0.62 * open * Math.sin(a),
				),
				face: v(Math.cos(a), -0.2, Math.sin(a)),
				length: 0.36 + 0.36 * h * (1 - 0.3 * u),
				width: 0.046,
				bend: -0.3,
				curl: 0.45 * (hash(i + 19) - 0.5),
				rows: 9,
			},
			{
				color: flame,
				pattern: surface.hair,
				glow: (w) => 0.03 + 0.32 * w * w,
				sway: (w) => 0.06 * w * w,
				bone: k < 1 ? b.tail1 : k < 2 ? b.tail2 : b.tail3,
				seed: h,
			},
		);
	}
	for (let i = 0; i < 10; i++) {
		const a = (i / 10) * Math.PI * 2;
		const out = v(Math.cos(a), 0.1, Math.sin(a)).normalize();
		curl(s, {
			base: v(-1.45 + 0.07 * Math.cos(a), 1.5, 0.07 * Math.sin(a)),
			along: v(0.5 * Math.cos(a), 1, 0.5 * Math.sin(a)).normalize(),
			roll: out
				.clone()
				.multiplyScalar(0.9)
				.add(v(0, -0.45, 0))
				.normalize(),
			out: new Vector3().crossVectors(out, v(0, 1, 0)).normalize(),
			reach: 0.12,
			radius: 0.075,
			thick: 0.03,
			bone: b.tail1,
			seed: i / 10,
			rows: 16,
		});
	}
}
