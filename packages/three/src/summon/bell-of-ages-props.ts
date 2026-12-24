import { Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { weathered } from "./bell-of-ages-dragon";
import { aim, Sculpt } from "./sculpt";
import { ramp, surface } from "./sculpt-brush";
import { rune, v } from "./six-realms-wheel-parts";

const { cos, sin, PI } = Math;
const tau = 2 * PI;

/** A shard of frozen time: a crystal, long in +X. */
export function shardShape() {
	const s = new Sculpt();
	s.limb(
		[
			[-0.75, 0, 0, 0.004],
			[-0.3, 0.02, 0, 0.21, 0.13],
			[0.35, -0.02, 0, 0.17, 0.1],
			[1, 0, 0, 0.004],
		],
		{
			color: (u) => ice(0.2 + 0.7 * u),
			glow: 0.55,
			gloss: 1,
			pattern: surface.smooth,
		},
		{
			rows: 7,
			sides: 6,
			caps: [0, 0],
			profile: (_, a) => 1 + 0.16 * cos(3 * a),
		},
	);
	return s.build();
}
const ice = ramp(0xb87a1e, 0xffe2a0, 0xe8fbff);

/** One of the signs that build the bell and that it becomes again. */
export const signShape = (seed: number) => () => {
	const s = new Sculpt();
	rune(s, seed, { color: 0xffd98a, glow: 1.1, gloss: 0.6 }, 0.07);
	return s.build();
};

/** A beam of light with rings of bronze that strikes the bell, long in +X. */
export function strikerShape() {
	const s = new Sculpt();
	s.limb(
		[
			[-1.5, 0, 0, 0.1],
			[-1.44, 0, 0, 0.15],
			[0.86, 0, 0, 0.17],
			[0.97, 0, 0, 0.15],
			[1, 0, 0, 0.1],
		],
		{
			color: (u) => glowing(0.2 + 0.8 * u),
			pattern: surface.horn,
			glow: (u) => 0.35 + 0.9 * u ** 3,
			gloss: 0.6,
		},
		{ rows: 40, sides: 20, caps: [0.02, 0.02] },
	);
	for (const x of [-1.25, -0.5, 0.35, 0.82])
		s.limb(
			[
				[x - 0.05, 0, 0, 0.185],
				[x, 0, 0, 0.205],
				[x + 0.05, 0, 0, 0.185],
			],
			weathered(0.95, x, 0.8),
			{ rows: 5, sides: 24, caps: [0, 0] },
		);
	for (let i = 0; i < 12; i++) {
		const a = (i / 12) * tau;
		const out = new Vector3(0, cos(a), sin(a));
		for (const x of [-0.15, 0.62])
			s.placed(
				aim(out.clone().multiplyScalar(0.165).setX(x), v(1, 0), out, 0.1),
				() =>
					s.placed(aim(v(0, 0, 0), v(1, 0), v(0, 0, -1)), () =>
						rune(
							s,
							i + x * 9 + 5 * hash(i),
							{ color: 0xfff0c0, glow: 1.4 },
							0.12,
						),
					),
			);
	}
	return s.build();
}
const glowing = ramp(0xc2761c, 0xffc860, 0xfff6d8);
