import { Color, Vector3 } from "three";
import { hash } from "../ultimate-palette";
import type { Sculpt } from "./sculpt";
import { type Ring, ramp, surface } from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
const { sin, cos, abs, exp, PI } = Math;
export const smooth = (a: number, b: number, x: number) => {
	const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
	return u * u * (3 - 2 * u);
};
const bell = (x: number, width: number) => exp(-((x / width) ** 2));
/** Shortest way round from one angle to another. */
const apart = (a: number, b: number) => {
	const d = (a - b) % (2 * PI);
	return d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d;
};

/** The hollow looks at the viewer. Lightning has burnt the side behind it. */
const mouth = 1.18;
const burnt = [1.62, 4.15] as const;
const heart = 1.22;
const roots = Array.from({ length: 11 }, (_, i) => ({
	angle: (i / 11) * 2 * PI + 0.34 * (hash(i + 3) - 0.5),
	long: 1.35 + 0.95 * hash(i + 11),
	thick: 0.15 + 0.055 * hash(i + 19),
}));

/** Middle of the trunk at a height. It leans back and then towards the enemy. */
export const core = (y: number, out = v(0, 0)) =>
	out.set(
		-0.16 * sin(y * 1.35) + 0.05 * y * y * 0.55,
		y,
		0.07 * sin(y * 1.9 + 0.6),
	);

/** How far the bark stands out, 0 in a furrow and 1 on a ridge. */
let ridge = 0;
/** Place inside the hollow, 0 at its heart and 1 at its lip. */
let gap = 9;
function girth(a: number, y: number) {
	const low = Math.max(0, y);
	let r =
		0.47 +
		0.13 * bell(y - 2.45, 0.6) +
		0.27 * exp(-low / 0.34) -
		0.03 * sin(y * 2.6);
	for (const { angle, thick } of roots)
		r += (1.5 * thick + 0.1) * exp(-low / 0.42) * bell(apart(a, angle), 0.19);
	// The grain winds round the trunk, and the ridges split and join.
	const g = a + 0.42 * y;
	const fold = (n: number, wander: number, shift: number) =>
		1 - abs(sin(n * g + wander * sin(2.2 * y + shift) + shift));
	const coarse = fold(5, 0.75, 0.4) ** 1.4,
		middle = fold(9, 1.35, 1.9) ** 1.7,
		fine = fold(21, 2.1, 3.1);
	// Bark also cracks across the grain.
	const plate = 0.5 + 0.5 * sin(17 * y + 5 * sin(4 * g) + 3 * sin(9 * g));
	ridge = 0.46 * coarse + 0.32 * middle + 0.14 * fine + 0.08 * plate;
	r += 0.115 * coarse + 0.062 * middle + 0.024 * fine + 0.016 * plate;
	// Knots where old boughs fell.
	for (const [at, height, size] of [
		[-0.55, 1.62, 0.13],
		[0.3, 0.72, 0.1],
		[5.1, 1.1, 0.12],
		[0.62, 2.12, 0.09],
	]) {
		const d = Math.hypot(apart(a, at) * r, y - height) / size;
		r += 0.075 * bell(d - 0.75, 0.42) - 0.05 * bell(d, 0.42);
	}
	gap = Math.hypot((apart(a, mouth) * r) / 0.25, (y - heart) / 0.6);
	r += 0.075 * bell(gap - 1.14, 0.17);
	return r - 0.34 * (1 - smooth(0.62, 1.02, gap));
}
/** Height where the trunk ends. Splinters stand round the burnt side. */
function rim(a: number) {
	const dead = smooth(0, 0.35, a - burnt[0]) * smooth(0, 0.35, burnt[1] - a);
	const tooth = abs(sin(a * 7.3 + 1)) ** 2.4 + 0.5 * abs(sin(a * 17.1));
	return 2.62 + 0.12 * sin(a * 3) - dead * (0.62 - 0.5 * tooth);
}

/** A point of the bark by angle and height. */
export function bark(a: number, y: number, lift = 0, out = v(0, 0)) {
	const r = girth(a, y) + lift;
	core(y, out);
	out.x += r * cos(a);
	out.z += r * sin(a);
	return out;
}

const living = ramp(0x0a0604, 0x24160c, 0x5a3f24, 0xa8875a);
const charred = ramp(0xff3a08, 0x9a1c06, 0x2a201f, 0x4a4040);
const moss = new Color(0x3f9a3a),
	soot = new Color(0x0b0708);

function trunk(s: Sculpt, ash: Sculpt) {
	const wall = 0.86;
	const side = (from: number, to: number) => {
		return (u: number, w: number, out: Vector3) => {
			const a = from + (to - from) * w;
			const top = rim(a);
			if (u <= wall) return bark(a, -0.3 + (top + 0.3) * (u / wall), 0, out);
			// Over the rim and down into the broken heart of the stump.
			const down = (u - wall) / (1 - wall);
			const r = girth(a, top) * (1 - down) ** 0.8;
			const y = top - 0.62 * down ** 0.7;
			core(y, out);
			out.x += r * cos(a);
			out.z += r * sin(a);
			ridge *= 0.4;
		};
	};
	const [from, to] = burnt;
	s.patch(140, 100, side(to - 2 * PI, from), {
		color: (u, w) => {
			const color = living(0.06 + 1.05 * ridge);
			const a = to - 2 * PI + (from - to + 2 * PI) * w;
			const damp = 0.5 + 0.5 * sin(a * 3 + 9 * u) * sin(a * 7 - 5 * u + 2);
			if (u < wall)
				color.lerp(moss, 0.72 * damp * smooth(0.42, 0.85, ridge) * (1 - u));
			return color.lerp(soot, 0.94 * (1 - smooth(0.5, 1.2, gap)));
		},
		pattern: surface.fur,
		cells: [7, 5],
		gloss: 0.04,
	});
	ash.patch(140, 76, side(from, to), {
		color: () => charred(0.12 + 1.5 * ridge),
		pattern: surface.vein,
		gloss: 0.3,
		glow: (u) => 0.55 + 0.5 * smooth(0.6, 0.9, u),
	});
	// Fire still lives in the hollow.
	ash.patch(
		30,
		26,
		(u, w, out) => {
			const a = w * 2 * PI,
				r = 0.93 * u;
			const y = heart + 0.6 * r * sin(a);
			const at = mouth + (0.25 / 0.52) * r * cos(a);
			bark(
				at,
				y,
				0.02 - 0.09 * (1 - r) * (0.6 + 0.4 * sin(9 * a + 14 * r)),
				out,
			);
		},
		{
			color: (u) => charred(0.75 * u * u),
			pattern: surface.vein,
			gloss: 0.25,
			glow: (u) => 2.4 - 1.9 * u,
		},
		true,
	);
	// Splinters of the shattered top.
	for (let i = 0; i < 44; i++) {
		const a = from + 0.1 + ((to - from - 0.2) * (i + 0.6 * hash(i))) / 44;
		const base = bark(a, rim(a) - 0.12, -0.03 - 0.09 * hash(i + 5));
		const tall = 0.16 + 0.5 * hash(i + 9) ** 2;
		ash.limb(
			[
				[base.x, base.y, base.z, 0.045, 0.02],
				[
					base.x + 0.05 * cos(a),
					base.y + tall * 0.5,
					base.z + 0.05 * sin(a),
					0.034,
					0.014,
				],
				[
					base.x + 0.11 * (hash(i + 2) - 0.3) * cos(a),
					base.y + tall,
					base.z + 0.1 * sin(a) * hash(i + 4),
					0.003,
				],
			],
			{
				color: (u) => charred(0.95 - 0.8 * u * hash(i + 6)),
				pattern: surface.vein,
				glow: 0.7,
			},
			{ rows: 8, sides: 6, caps: [0, 0], up: v(cos(a), 0, sin(a)) },
		);
	}
	// Sap of light climbs the living side in the furrows.
	for (let i = 0; i < 9; i++) {
		const start = burnt[1] - 2 * PI + 0.25 + (i / 9) * 3.45;
		const line = Array.from({ length: 34 }, (_, k): Ring => {
			const y = 0.12 + (2.35 * k) / 33;
			const a = start + 0.24 * sin(y * 2.3 + i) - 0.4 * y + 0.08 * sin(7 * y);
			const p = bark(a, y, -0.004);
			return [p.x, p.y, p.z, 0.004 + 0.007 * abs(sin(k * 0.45 + i))];
		});
		s.limb(
			line,
			{ color: 0x35e07c, glow: 0.8, gloss: 0.6 },
			{ rows: 66, sides: 5, caps: [0.02, 0.05], up: v(1, 0, 0) },
		);
	}
}

/** Knotted roots climb over the ground, fork and dive into it. */
function grip(sound: Sculpt, ash: Sculpt) {
	const cover = (scorched: boolean) => ({
		color: (u: number, a: number) =>
			scorched
				? charred(0.75 + 0.3 * sin(u * 23 + a * 19))
				: living(
						0.4 + 0.34 * cos((a - 0.5) * 6.283) + 0.24 * sin(a * 31 + u * 9),
					),
		pattern: scorched ? surface.vein : surface.fur,
		cells: [9, 2.2] as const,
		gloss: 0.05,
		glow: scorched ? 0.4 : 0,
	});
	for (const [i, { angle, long, thick }] of roots.entries()) {
		const scorched = angle > burnt[0] && angle < burnt[1] - 0.2;
		const place = (u: number, bend: number, reach: number, rise: number) => {
			const a = angle + bend * u * u + 0.2 * sin(u * 5 + i * 2) * u;
			const d = 0.2 + reach * u;
			const arch = 0.3 * (1 - u) ** 2 + rise * sin(u * 8 + i) * (1 - u);
			return v(d * cos(a), arch - 0.34 * u ** 4 + 0.015, d * sin(a));
		};
		const limb = (
			from: number,
			bend: number,
			reach: number,
			r: number,
			rows: number,
		) => {
			const rings = Array.from({ length: 11 }, (_, k): Ring => {
				const u = k / 10;
				const base = place(from, 0, long, 0.05);
				const p = from
					? base
							.clone()
							.lerp(place(from + (1 - from) * u, 0, long, 0.05), 1)
							.add(v(-sin(angle), 0, cos(angle)).multiplyScalar(bend * u))
					: place(u, bend, reach, 0.05);
				if (from) p.y -= 0.12 * u * u;
				const w = r * (1 - 0.82 * u) * (1 + 0.16 * sin(u * 17 + i * 3));
				return [p.x, p.y, p.z, w * 1.12, w];
			});
			(scorched ? ash : sound).limb(rings, cover(scorched), {
				rows,
				sides: from ? 10 : 18,
				caps: [0.05, 0.06],
				profile: (u, a) =>
					1 + 0.26 * abs(sin(2.5 * a + 5 * u + i)) + 0.07 * sin(7 * a + 11 * u),
			});
		};
		limb(0, 0.16 * (hash(i) - 0.5), long, thick, 38);
		for (const [k, from] of [0.24, 0.42, 0.6].entries())
			limb(
				from,
				(k % 2 ? 1 : -1) * (0.34 + 0.4 * hash(i * 5 + k)),
				long,
				thick * (0.62 - 0.14 * k),
				20,
			);
	}
}

/** What is left of the boughs that burnt. */
function ruins(s: Sculpt) {
	for (let i = 0; i < 4; i++) {
		const a = burnt[0] + 0.45 + i * 0.52;
		const base = bark(a, 1.9 + 0.12 * (i % 2), -0.14);
		const long = 0.75 + 0.55 * hash(i + 31);
		const at = (u: number) =>
			v(
				base.x + long * u * cos(a) * (0.75 - 0.2 * u) + 0.06 * sin(u * 9 + i),
				base.y + long * u * (0.7 + 0.3 * hash(i)) + 0.05 * sin(u * 13),
				base.z + long * u * sin(a) * 0.7 + 0.05 * sin(u * 11 + 2 * i),
			);
		const wood = {
			color: (u: number, w: number) =>
				charred(0.62 + 0.4 * sin(w * 25 + 7 * u)),
			pattern: surface.vein,
			gloss: 0.3,
			glow: (u: number) => 0.4 + 0.9 * u,
		};
		s.limb(
			Array.from({ length: 8 }, (_, k): Ring => {
				const p = at(k / 7);
				return [p.x, p.y, p.z, 0.13 * (1 - 0.72 * (k / 7))];
			}),
			wood,
			{
				rows: 24,
				sides: 12,
				caps: [0, 0],
				up: v(1, 0, 0),
				profile: (u, w) => 1 + 0.16 * abs(sin(3 * w + 4 * u)),
			},
		);
		for (let k = 0; k < 5; k++) {
			const p = at(0.35 + 0.15 * k);
			const b = a + (k % 2 ? 1 : -1) * (0.6 + 0.5 * hash(i * 7 + k));
			const reach = 0.2 + 0.24 * hash(i + k * 3);
			s.limb(
				[
					[p.x, p.y, p.z, 0.034],
					[
						p.x + reach * 0.5 * cos(b),
						p.y + reach * 0.55,
						p.z + reach * 0.5 * sin(b),
						0.02,
					],
					[
						p.x + reach * 0.8 * cos(b + 0.4),
						p.y + reach * 0.85,
						p.z + reach * 0.8 * sin(b + 0.4),
						0.003,
					],
				],
				wood,
				{ rows: 8, sides: 6, caps: [0, 0], up: v(1, 0, 0) },
			);
		}
	}
}

/** The old trunk: the living side in one sculpture and the burnt one in another, which glows
 * in another colour. `roots` and `trunk` are the bones of its foot and of the wood above. */
export function oldWood(
	sound: Sculpt,
	ash: Sculpt,
	bones: { roots: number; trunk: number },
) {
	sound.bound(bones.trunk, () =>
		ash.bound(bones.trunk, () => {
			trunk(sound, ash);
			ruins(ash);
		}),
	);
	sound.bound(bones.roots, () =>
		ash.bound(bones.roots, () => grip(sound, ash)),
	);
}
