import {
	castBody,
	castHead,
	castLeg,
	patina,
	weathered,
} from "./bell-of-ages-dragon";
import { aim, type Sculpt } from "./sculpt";
import { type Ring, surface } from "./sculpt-brush";
import { box, grain, v } from "./six-realms-wheel-parts";

const { abs, cos, floor, max, min, sin, PI } = Math;
const tau = 2 * PI;

/** Heights at which the pieces meet, from the mouth to the crown. */
export const seam = {
	lip: 0.13,
	low: 0.44,
	high: 0.57,
	shoulder: 0.94,
	crown: 1.06,
};

const shape = [
	[0, 0.63],
	[0.05, 0.595],
	[0.13, 0.565],
	[0.3, 0.535],
	[0.57, 0.512],
	[0.78, 0.495],
	[0.94, 0.47],
	[1.06, 0.425],
	[1.14, 0.35],
	[1.2, 0.22],
	[1.225, 0.02],
] as const;
/** Radius of the bell at a height above its mouth. */
export function girth(y: number) {
	let i = 0;
	while (i < shape.length - 2 && y > shape[i + 1][0]) i++;
	const [a, p] = shape[i],
		[b, q] = shape[i + 1];
	const u = max(0, min(1, (y - a) / (b - a)));
	return p + (q - p) * u;
}

/** A place on the outside of the bell, lifted off the metal. */
export const on = (a: number, y: number, lift = 0) => {
	const r = girth(y) + lift;
	return v(r * cos(a), y, r * sin(a));
};
/** Frame of a relief: +X runs round the bell, +Y up and +Z outwards. */
export const stand = (a: number, y: number, size: number, lift = 0) =>
	aim(on(a, y, lift), v(sin(a), 0, -cos(a)), v(0, 1), size);

/** A raised cord round the bell. */
export function cord(
	s: Sculpt,
	y: number,
	thick: number,
	seed: number,
	twist = 0,
) {
	s.limb(
		Array.from({ length: 49 }, (_, i): Ring => {
			const p = on((i / 48) * tau, y, thick * 0.35);
			return [p.x, p.y, p.z, thick];
		}),
		weathered(0.88, seed, 0.7),
		{
			rows: twist ? 220 : 96,
			sides: twist ? 9 : 7,
			caps: [0, 0],
			up: v(0, 1),
			profile: twist
				? (u, a) => 1 + 0.2 * cos(2 * a + u * twist * tau)
				: undefined,
		},
	);
}

/** A spiral of cloud in low relief, with a tail. */
function scroll(s: Sculpt, side: number, seed: number) {
	const brush = weathered(0.9, seed, 0.7);
	s.limb(
		Array.from({ length: 15 }, (_, i): Ring => {
			const u = i / 14;
			const a = 1.6 + 8.2 * (1 - u);
			const r = 0.07 + 0.36 * (1 - u) ** 1.0;
			return [side * r * cos(a), r * sin(a), 0.03 + 0.05 * u, 0.05 + 0.035 * u];
		}),
		brush,
		{ rows: 26, sides: 7, up: v(0, 0, 1) },
	);
	s.limb(
		[
			[side * 0.36, -0.12, 0.02, 0.06],
			[side * 0.7, -0.24, 0.03, 0.055],
			[side * 1.05, -0.1, 0.02, 0.035],
			[side * 1.3, -0.16, 0, 0.004],
		],
		brush,
		{ rows: 12, sides: 7, up: v(0, 0, 1) },
	);
}

/** Bosses in the shape of coiled shells, three rows of three on every upper panel. */
export function bosses(s: Sculpt, a: number, wide: number) {
	for (let row = 0; row < 3; row++)
		for (let i = 0; i < 3; i++) {
			const b = a + (i - 1) * wide * 0.27;
			const y = 0.66 + row * 0.098;
			s.placed(stand(b, y, 0.052), () => {
				s.limb(
					[
						[0, 0, -0.1, 0.72],
						[0, 0, 0.14, 0.68],
						[0, 0, 0.5, 0.52],
						[0, 0, 0.92, 0.36],
						[0, 0, 1.22, 0.2],
						[0, 0, 1.36, 0.02],
					],
					{
						color: (u, w) =>
							patina(
								0.36 + 0.62 * u + 0.2 * (grain(w * 6, u * 5, i + row) - 0.5),
							),
						pattern: surface.metal,
						gloss: 0.7,
					},
					{
						rows: 13,
						sides: 14,
						caps: [0, 0],
						up: v(1, 0),
						profile: (u, t) => 1 + 0.13 * sin(t + u * 19),
					},
				);
			});
		}
}

/** Raised frame round a panel. It hides the joint with the next one. */
export function frame(
	s: Sculpt,
	a: number,
	wide: number,
	low: number,
	high: number,
) {
	for (const side of [1, -1]) {
		const b = a + side * wide * 0.44;
		s.limb(
			Array.from({ length: 7 }, (_, i): Ring => {
				const p = on(b, low + 0.02 + ((high - low - 0.04) * i) / 6, 0.004);
				return [p.x, p.y, p.z, 0.013];
			}),
			weathered(0.9, side + 2, 0.7),
			{ rows: 12, sides: 7, up: v(cos(b), 0, sin(b)) },
		);
	}
	for (const y of [low + 0.024, high - 0.024])
		s.limb(
			Array.from({ length: 7 }, (_, i): Ring => {
				const p = on(a + wide * 0.88 * (i / 6 - 0.5), y, 0.004);
				return [p.x, p.y, p.z, 0.011];
			}),
			weathered(0.9, 6, 0.7),
			{ rows: 10, sides: 7, up: v(0, 1) },
		);
}

/** Height of a cast landscape: three ranges of mountains behind one another, over waves. */
export function ranges(x: number, y: number, seed: number) {
	let lift = 0;
	for (let k = 0; k < 3; k++) {
		const crag =
			0.62 * abs(2 * fract(x * (1.15 + 0.4 * k) + seed * 0.37 + k * 0.41) - 1) +
			0.2 * grain(x * 9 + k * 7, seed) +
			0.1 * grain(x * 23, seed + k);
		const crest = 0.2 + (0.74 - 0.2 * k) * crag;
		// Every range stands before the last one. Folds run down from its crest.
		if (y < crest) {
			const fold =
				sin(x * 34 + 14 * (crest - y) + k * 2) * min(1, 5 * (crest - y));
			lift =
				0.007 + 0.006 * k - 0.007 * min(1, (crest - y) * 2) + 0.0022 * fold;
			if (crest - y < 0.035) lift += 0.004;
		}
	}
	if (y < 0.2) {
		const wave = fract(x * 7 + (floor(y * 14) % 2) * 0.5) - 0.5;
		const arc = Math.hypot(wave, (fract(y * 14) - 0.1) * 0.7);
		lift = 0.015 + 0.005 * sin(arc * 34);
	}
	return lift;
}
const fract = (n: number) => n - floor(n);

/** A sun and clouds over the mountains. */
export function sky(s: Sculpt, a: number, seed: number) {
	s.placed(stand(a, 0.29, 0.15, 0.002), () => {
		s.blob(
			v(0.52, 0.6, 0.02),
			v(0.17, 0.17, 0.07),
			{ ...weathered(1, seed, 0.8), glow: 0.3 },
			8,
			18,
		);
		for (const [i, [x, y, size, side]] of [
			[-0.45, 0.56, 0.46, 1],
			[0.12, 0.7, 0.32, -1],
			[0.6, 0.2, 0.34, 1],
		].entries())
			s.placed(aim(v(x, y, 0.06), v(1, 0), v(0, 1), size), () =>
				scroll(s, side, i + seed),
			);
	});
}

/** Two dragons chase two pearls round the waist of the bell. */
export function chase(s: Sculpt) {
	const middle = (seam.low + seam.high) / 2;
	for (const turn of [0, PI]) {
		const at = (u: number, lift = 0.022) =>
			on(
				turn + 2.5 * (1 - u),
				middle + 0.028 * sin(u * 15) * (0.4 + 0.6 * sin(u * PI)),
				lift,
			);
		castBody(s, {
			line: Array.from({ length: 22 }, (_, i) => at(i / 21)),
			thick: 0.026,
			back: () => v(0, 1, 0),
			rows: 96,
			sides: 10,
			girth: (u) => 0.12 + 1.0 * min(1, u * 2.4) * (1 - 0.3 * max(0, u - 0.7)),
			fins: 30,
			scales: 48,
		});
		const face = turn - 0.04;
		s.placed(
			aim(
				on(face, middle, 0.03),
				v(sin(face), 0.05, -cos(face)),
				v(0, 1),
				0.13,
			),
			() => castHead(s, 0.5),
		);
		for (const [i, u] of [0.36, 0.48, 0.74, 0.84].entries()) {
			const a = turn + 2.5 * (1 - u);
			s.placed(stand(a, middle, 0.05, 0.02), () =>
				castLeg(
					s,
					aim(v(0, 0), v(0.7, i % 2 ? 0.8 : -0.8, 0.15), v(0, 0, 1)),
					0.5,
				),
			);
		}
		s.blob(
			on(turn - 0.38, middle, 0.02),
			v(0.034, 0.034, 0.034),
			{ color: 0xffd98a, glow: 1.3, gloss: 1 },
			9,
			12,
		);
		for (let i = 0; i < 5; i++)
			s.placed(
				stand(turn - 0.3 - 0.05 * i, middle + 0.02 * (i - 2), 0.04, 0.008),
				() =>
					s.leaf(
						{
							base: v(0, 0),
							along: v(1, 0.5 * (i - 2), 0.1),
							face: v(0, 0, 1),
							length: 1,
							width: 0.18,
							curl: 0.4,
							rows: 5,
						},
						weathered(1, i, 0.8),
					),
			);
	}
}

/** Eight signs of three bars each on the lip, over the lobes that the striker hits. */
export function trigrams(s: Sculpt) {
	for (let i = 0; i < 8; i++)
		s.placed(stand((i / 8) * tau, 0.088, 0.075, 0.004), () => {
			for (let k = 0; k < 3; k++) {
				const y = (k - 1) * 0.27;
				const bright = { ...weathered(1, k, 0.8), glow: 0.25 };
				if ((i >> k) & 1) box(s, v(0, y), v(0.46, 0.075, 0.12), bright);
				else
					for (const side of [1, -1])
						box(s, v(0.27 * side, y), v(0.19, 0.075, 0.12), bright);
			}
		});
}
