// Palms of several dragons that strike together.
import {
	cos,
	fract,
	hash,
	offset,
	orbit,
	PI,
	sin,
	step,
} from "../ultimate-palette";
import { hues } from "./dragon-palm-kit";
import { whirlpool } from "./dragon-palm-marks";
import {
	gather,
	type PalmStyle,
	palm,
	places,
	screw,
} from "./dragon-palm-style";

const heaven = [1, 1, 1, 1, 1, 1] as const;

/** One dragon dives into a whirlpool, and a greater one leaps out of it. */
export const abyssDragon: PalmStyle = {
	lines: heaven,
	hue: hues.abyss,
	dragons: 2,
	flights(cast) {
		const { c, t } = places(cast);
		return [
			{
				hue: hues.gold,
				size: 0.36,
				points: [
					...gather(cast),
					c(1.5, 2.05, 0.2),
					t(-2.35, 0.5, 0.35),
					t(-2.1, -1.4, 0.3),
				],
				hit: 11,
				beats: [
					[0, 0.6],
					[0.28, palm],
					[0.42, 11],
					[0.56, 17],
				],
				seen: [0.02, 0.62],
			},
			{
				hue: hues.abyss,
				size: 0.66,
				points: [
					t(-2, -11, 0.3),
					t(-2, -1.5, 0.3),
					t(-2.2, 1.3, 0.25),
					t(-1.7, 3.1, 0.05),
					t(-0.75, 3.5, -0.1),
					t(-0.12, 2.1, 0),
					cast.target.clone(),
				],
				hit: 6,
				beats: [
					[0.4, 0.95],
					[0.55, 3.2],
					[0.68, 6],
					[0.88, 14],
				],
				seen: [0.36, 0.93],
			},
		];
	},
	effects({ mark, clouds, streams, fx }) {
		const pool = mark(whirlpool);
		return (cast) => {
			const { t, foot } = cast;
			const mouth = places(cast).t(-2.05, 0, 0.3);
			mouth.y = foot.y;
			const open = step(t, 0.12, 0.34),
				power = open * (1 - step(t, 0.72, 0.88));
			pool({
				at: offset(mouth, 0, 0.03),
				size: 1.7,
				strength: 1.2 * power,
				age: open,
				color: hues.abyss.tint,
			});
			const spout = step(t, 0.4, 0.5) * (1 - step(t, 0.62, 0.76));
			for (let k = 0; k < 8; k++) {
				const line = Array.from({ length: 22 }, (_, i) => {
					const u = i / 21,
						a = u * 6 + (k * PI) / 4 - t * 19;
					return orbit(
						mouth,
						a,
						(0.95 - 0.45 * u) * (1 + 0.15 * sin(k + u * 8)),
						2.7 * u * spout,
					);
				});
				streams.add(
					line,
					(u) => 0.12 * (1 - 0.6 * u),
					k % 2 ? hues.water.rim : hues.abyss.tint,
					0.9 * spout,
					k,
				);
			}
			// Drops leave the pool with the dragon and fall back.
			for (let i = 0; i < 90; i++) {
				const f = (t - 0.41 - 0.09 * hash(i)) / 0.26;
				if (f <= 0 || f >= 1) continue;
				const p = orbit(
					mouth,
					i * 2.4,
					0.5 + 1.25 * f * hash(i + 5),
					(1.6 + 2.6 * hash(i + 8)) * f * (1 - f) * 2.6,
				);
				fx.glow(
					p,
					offset(p, 0, 0.16 * (1 - 2 * f)),
					0.05,
					0x9fdcff,
					1.1 * (1 - f),
				);
			}
			for (let i = 0; i < 26; i++) {
				const f = fract(hash(i) + t * 2.2);
				clouds.add(
					orbit(mouth, i * 2.4 + t * 5, 1.1 + 0.45 * f, 0.1 + 0.35 * f),
					0.3 + 0.3 * f,
					0xd4efff,
					0.42 * sin(f * PI) * power,
					{ seed: hash(i), stretch: 0.6 },
				);
			}
		};
	},
};

/** Two dragons take the enemy between them and draw a pillar of water up with them. */
export const twinDragons: PalmStyle = {
	lines: [0, 1, 0, 0, 1, 0],
	hue: hues.jade,
	dragons: 2,
	flights(cast) {
		const { t } = places(cast);
		return [1, -1].map((side) => ({
			hue: side > 0 ? hues.gold : hues.water,
			size: 0.46,
			points: [
				...gather(cast, side),
				...screw(
					cast.source,
					cast.target,
					9,
					1.25,
					side > 0 ? 0 : PI,
					(u) => 1.35 * sin(u * PI) ** 0.8,
				),
				cast.target.clone(),
				...(cast.contested
					? []
					: [0, 1, 2, 3, 4, 5].map((i) => {
							const a = i * 1.35 + (side > 0 ? 0.4 : 0.4 + PI);
							return t(0.95 * cos(a), 0.2 + 0.66 * i, 0.95 * sin(a));
						})),
			],
			hit: palm + 10,
			beats: [
				[0, 0.3],
				[0.42, palm],
				[0.68, palm + 10],
				[0.98, palm + 16],
			],
			through: true,
			seen: [0.02, 0.985],
		}));
	},
	effects({ clouds, streams }) {
		return ({ t, foot, miss, contested }) => {
			if (miss || contested) return;
			const up = step(t, 0.665, 0.8),
				power = up * (1 - step(t, 0.86, 0.98));
			for (let k = 0; k < 9; k++) {
				const line = Array.from({ length: 24 }, (_, i) => {
					const u = i / 23,
						a = u * 5.4 + (k * PI * 2) / 9 - t * 15;
					return orbit(
						foot,
						a,
						0.4 + 0.24 * sin(u * 7 + k) + 0.55 * u * u,
						4.3 * u * up,
					);
				});
				streams.add(
					line,
					(u) => 0.16 * (1 - 0.4 * u),
					k % 3 ? hues.water.tint : hues.water.rim,
					0.8 * power,
					k,
				);
			}
			for (let i = 0; i < 46; i++) {
				const f = fract(hash(i) + t * 2.6);
				clouds.add(
					orbit(foot, i * 2.4, 0.5 + 0.9 * f * f, 4.4 * up * f),
					0.3 + 0.35 * f,
					i % 3 ? 0xbfeaff : 0xffffff,
					0.4 * sin(f * PI) * power,
					{ seed: hash(i + 3), stretch: 1.25 },
				);
			}
		};
	},
};

/** Six dragons rise from the corners of a hexagon, open like a flower and close on the enemy. */
export const sixDragons: PalmStyle = {
	lines: heaven,
	hue: hues.gold,
	dragons: 6,
	flights(cast) {
		const { caster, source, target } = cast;
		return Array.from({ length: 6 }, (_, i) => {
			const a = (i * PI) / 3 + 0.3;
			const round = (turn: number, r: number, y: number) =>
				orbit(caster, a + turn, r, y);
			const petal = (u: number, r: number) => {
				const p = source.clone().lerp(target, u);
				p.y = Math.max(0.35, p.y + r * sin(a) + 0.25);
				p.z += r * cos(a);
				return p;
			};
			return {
				hue: [hues.gold, hues.ember, hues.noon][i % 3],
				size: 0.33,
				points: [
					round(0, 1.25, -1),
					round(0.3, 1.3, 0.5),
					round(1.3, 1.2, 1.4),
					round(2.4, 0.8, 2.15),
					petal(0.06, 0.95),
					petal(0.36, 2.05),
					petal(0.72, 1.7),
					target.clone(),
					...(cast.contested ? [] : [petal(1.35, 1.2), petal(1.6, 2.4)]),
				],
				hit: 7,
				beats: [
					[0, 0.2],
					[0.42, 4],
					[0.68, 7],
					[0.95, 9],
				] as const,
				through: true,
				seen: [0.02 + 0.02 * i, 0.95] as const,
			};
		});
	},
	effects({ streams }) {
		return ({ t, source, target, clock }) => {
			const power = step(t, 0.4, 0.5) * (1 - step(t, 0.66, 0.74));
			for (let k = 0; k < 6; k++) {
				const a = (k * PI) / 3 + 0.3;
				const line = Array.from({ length: 24 }, (_, i) => {
					const u = i / 23,
						r = 2 * sin(PI * u) ** 0.7;
					const p = source.clone().lerp(target, u);
					p.y = Math.max(0.2, p.y + r * sin(a + 0.1 * sin(clock * 5 + u * 6)));
					p.z += r * cos(a);
					return p;
				});
				streams.add(line, () => 0.07, hues.gold.rim, 0.7 * power, k);
			}
		};
	},
};

/** A bright and a dark dragon fight in the air and fall on the enemy together. */
export const warringDragons: PalmStyle = {
	lines: [0, 0, 0, 0, 0, 0],
	hue: hues.dark,
	dragons: 2,
	flights(cast) {
		const middle = cast.source.clone().lerp(cast.target, 0.5);
		middle.y = 3;
		return [1, -1].map((side) => {
			const loop = Array.from({ length: 9 }, (_, i) => {
				const a = (side > 0 ? PI : 0) + i * 0.95;
				return offset(
					middle,
					cast.dir * 1.35 * cos(a),
					1.05 * sin(a),
					0.55 * side * cos(a * 0.7 + 0.6),
				);
			});
			return {
				hue: side > 0 ? hues.gold : hues.dark,
				size: 0.5,
				points: [
					...gather(cast, side),
					...loop,
					offset(cast.target, -cast.dir * 0.55, 0.95, 0.7 * side),
					cast.target.clone(),
				],
				hit: palm + 11,
				beats: [
					[0, 0.6],
					[0.36, palm],
					[0.6, palm + 9],
					[0.68, palm + 11],
					[0.86, palm + 18],
				] as const,
			};
		});
	},
	effects({ clouds, streams, fx }) {
		return ({ t, dir, source, target }) => {
			const middle = source.clone().lerp(target, 0.5);
			middle.y = 3;
			const fight = step(t, 0.42, 0.5) * (1 - step(t, 0.61, 0.68));
			fx.aura(middle, 0.7 + 0.2 * sin(t * 70), 0.9 * fight);
			for (let i = 0; i < 60; i++) {
				const f = fract(hash(i) + t * 3.4),
					a = i * 2.4;
				const p = offset(
					middle,
					dir * (0.4 + 1.5 * f) * cos(a),
					(0.3 + 1.1 * f) * sin(a) - 0.9 * f * f,
					0.8 * (hash(i + 3) - 0.5),
				);
				if (i % 2)
					clouds.add(
						p,
						0.22 + 0.4 * f,
						i % 4 === 1 ? 0x3b1670 : 0xc88a1e,
						0.55 * sin(f * PI) * fight,
						{ fire: i % 4 === 1 ? 0.25 : 0.8, seed: hash(i), spin: a },
					);
				else
					fx.glow(
						p,
						offset(p, 0.24 * cos(a) * dir, 0.24 * sin(a)),
						0.05,
						i % 4 ? hues.dark.rim : hues.gold.rim,
						1.5 * (1 - f) * fight,
					);
			}
			// Jagged light jumps between the two.
			for (let k = 0; k < 6; k++) {
				const beat = Math.floor(t * 60) + k * 17;
				if (hash(beat) < 0.35) continue;
				const a = hash(beat + 1) * PI * 2;
				const line = Array.from({ length: 9 }, (_, i) => {
					const x = (i / 8) * 2 - 1;
					return offset(
						middle,
						1.35 * x * cos(a) + 0.24 * (hash(beat + i * 3) - 0.5),
						1.05 * x * sin(a) + 0.24 * (hash(beat + i * 5) - 0.5),
						0.4 * (hash(beat + i * 7) - 0.5),
					);
				});
				streams.add(line, () => 0.045, 0xe9d2ff, 1.2 * fight, k);
			}
		};
	},
};
