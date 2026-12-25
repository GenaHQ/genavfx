// Palms whose way of flying makes the move.
import { Matrix4, Quaternion, Vector3 } from "three";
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
import { gate, palmFlash, swath } from "./dragon-palm-marks";
import { scaleShape } from "./dragon-palm-props";
import {
	gather,
	type PalmStyle,
	palm,
	places,
	screw,
} from "./dragon-palm-style";
import { sculpted, swarm } from "./figure";

const heaven = [1, 1, 1, 1, 1, 1] as const;

/** The dragon stops short of the enemy, and the strength that was held back follows it. */
export const repentantDragon: PalmStyle = {
	lines: heaven,
	hue: hues.gold,
	dragons: 2,
	flights(cast) {
		const { t } = places(cast);
		const first = {
			hue: hues.gold,
			size: 0.54,
			points: [
				...gather(cast),
				t(-2.7, 0.62, -0.25),
				t(-1.55, 0.14, 0.12),
				cast.target.clone(),
			],
			hit: 11,
			beats: [
				[0, 0.3],
				[0.42, palm],
				[0.54, 9.75],
				[0.635, 10.05],
				[0.68, 11],
				[0.88, 18],
			],
			seen: [0.02, 0.9],
		} as const;
		if (cast.contested) return [first];
		return [
			first,
			{
				hue: hues.noon,
				size: 0.86,
				points: [
					cast.source.clone(),
					t(-3, 1.15, 0.5),
					t(-1.2, 0.3, 0.05),
					cast.target.clone(),
					t(1.7, 0.35, 0.2),
					t(3.1, 1.7, -0.5),
					t(2.3, 3.4, -1.5),
				],
				hit: 3,
				beats: [
					[0.6, 0],
					[0.72, 0.9],
					[0.8, 3],
					[0.98, 6],
				],
				seen: [0.62, 0.985],
				through: true,
				spirit: 0.62,
			},
		];
	},
	effects({ mark, fx }) {
		const second = mark(palmFlash, { flat: false });
		return ({ t, target, dir, miss, contested }) => {
			// The air is pressed together before the held palm.
			const held = step(t, 0.54, 0.6) * (1 - step(t, 0.65, 0.69));
			for (let i = 0; i < 4; i++) {
				const f = fract(t * 9 + i / 4);
				fx.halo(
					offset(target, -dir * (0.9 - 0.25 * i), 0),
					0.25 + 0.85 * f,
					0.55 * held * (1 - f),
				);
			}
			if (miss || contested) return;
			const after = Math.max(0, (t - 0.8) / 0.2);
			second({
				at: offset(target, -dir * 0.2, 0.2, 0.3),
				size: 1.9 + 1.6 * after,
				strength: 1.2 * step(t, 0.785, 0.805),
				age: after * 1.1,
				color: hues.noon.tint,
			});
			if (t > 0.8)
				fx.halo(target, 0.4 + 3.2 * Math.sqrt(after), 0.9 * (1 - after));
		};
	},
};

/** Straight up into the sky, then down on the enemy from above. */
export const soaringDragon: PalmStyle = {
	lines: heaven,
	hue: hues.gold,
	dragons: 1,
	flights(cast) {
		const { c, t } = places(cast);
		return [
			{
				hue: hues.gold,
				size: 0.62,
				points: [
					...gather(cast),
					c(1.2, 3.1, 0.25),
					t(-2.5, 4.4, 0.5),
					t(-1.1, 5.4, -0.15),
					t(0, 4.7, -0.05),
					cast.target.clone(),
				],
				hit: 13,
				beats: [
					[0, 0.3],
					[0.42, palm],
					[0.545, 10.9],
					[0.61, 12],
					[0.68, 13],
					[0.86, 21],
				],
			},
		];
	},
	effects({ clouds, streams, fx }) {
		return ({ t, target, foot, contested }) => {
			const open = step(t, 0.36, 0.56) * (1 - step(t, 0.72, 0.9));
			const eye = offset(foot, 0, 5.5);
			// The clouds part in a ring where the dragon turns.
			for (let i = 0; i < 72; i++) {
				const a = i * 2.4 + t * 1.6,
					ring = i % 3;
				const r = (1.15 + 0.62 * ring + 0.4 * hash(i)) * (0.5 + 0.5 * open);
				clouds.add(
					orbit(eye, a, r, 0.35 * (hash(i + 4) - 0.5) - 0.14 * ring),
					0.45 + 0.35 * hash(i + 9),
					ring ? 0xf3d9a4 : 0xffe9bd,
					0.5 * open,
					{ seed: hash(i + 30), stretch: 0.55, spin: 0.3 * (hash(i) - 0.5) },
				);
			}
			const beam = step(t, 0.56, 0.66) * (1 - step(t, 0.7, 0.84));
			fx.glow(target, eye, 0.85 * beam, hues.gold.tint, 0.55);
			fx.glow(target, eye, 0.24 * beam, 0xfff2cc, 0.8);
			if (contested) return;
			for (let k = 0; k < 5; k++) {
				const line = Array.from({ length: 26 }, (_, i) => {
					const u = i / 25,
						a = u * 7 + (k * PI * 2) / 5 - t * 16;
					return orbit(foot, a, 0.35 + 0.5 * u, 5.2 * u);
				});
				streams.add(line, (u) => 0.1 * (1 - 0.5 * u), hues.gold.rim, beam, k);
			}
		};
	},
};

/** Wound up like a spring in front of the hand, then humped over the ground as it leaps. */
export const coilingDragon: PalmStyle = {
	lines: [0, 0, 1, 1, 1, 0],
	hue: hues.jade,
	dragons: 1,
	flights(cast) {
		const { t } = places(cast);
		const { source, dir } = cast;
		const spring = screw(
			offset(source, dir * 0.25, 0),
			offset(source, dir * 1.65, -0.05),
			20,
			3.2,
			0.6,
			(u) => 0.62 + 0.12 * sin(u * PI),
		);
		return [
			{
				hue: hues.jade,
				size: 0.5,
				points: [
					...gather(cast),
					...spring,
					t(-2.25, 1.35, 0.1),
					t(-1.6, -0.35, 0),
					t(-0.85, 1.05, -0.05),
					cast.target.clone(),
				],
				hit: palm + 24,
				beats: [
					[0, 0.6],
					[0.3, palm],
					[0.42, palm + 9],
					[0.535, palm + 19],
					[0.68, palm + 24],
					[0.86, palm + 31],
				],
			},
		];
	},
	effects({ streams, fx }) {
		return ({ t, source, dir }) => {
			const wound = step(t, 0.32, 0.46) * (1 - step(t, 0.54, 0.63));
			const long = 1.5 + 1.8 * step(t, 0.535, 0.62);
			for (let k = 0; k < 4; k++) {
				const line = Array.from({ length: 40 }, (_, i) => {
					const u = i / 39,
						a = u * 15 + (k * PI) / 2 - t * 30;
					const r = 0.95 + 0.1 * sin(u * 9 + k);
					return offset(
						source,
						dir * (0.15 + long * u),
						r * sin(a),
						r * cos(a),
					);
				});
				streams.add(
					line,
					() => 0.06,
					k % 2 ? hues.jade.rim : hues.gold.tint,
					0.85 * wound,
					k,
				);
			}
			for (let i = 0; i < 5; i++)
				fx.halo(
					offset(source, dir * (0.3 + 0.32 * i), 0),
					0.75,
					0.35 * wound * (0.5 + 0.5 * sin(t * 60 - i * 1.4)),
				);
		};
	},
};

/** The dragon wheels round the enemy, and its tail comes in behind it like a whip. */
export const tailSweep: PalmStyle = {
	lines: [1, 1, 0, 1, 1, 1],
	hue: hues.ember,
	dragons: 1,
	flights(cast) {
		const { c, t } = places(cast);
		if (cast.contested)
			return [
				{
					hue: hues.ember,
					size: 0.58,
					points: [
						...gather(cast),
						c(1.6, 1.5, 0.9),
						t(-1.7, 0.9, 0.9),
						cast.target.clone(),
					],
					hit: 11,
					beats: [
						[0, 0.3],
						[0.42, palm],
						[0.68, 11],
					],
				},
			];
		// The body turns about a point behind the enemy, and the tail swings over the top.
		const swing =
			cast.t < 0.68
				? 0.62 + 3.4 * Math.max(0, (cast.t - 0.56) / 0.12) ** 2
				: 4.02 + 1.15 * step(cast.t, 0.68, 0.78);
		const lash = step(cast.t, 0.53, 0.6) * (1 - step(cast.t, 0.84, 0.97));
		const reach = Math.hypot(1.25, 1.5);
		return [
			{
				hue: hues.ember,
				size: 0.62,
				points: [
					...gather(cast),
					c(1.6, 2.1, 0.8),
					t(-1.7, 1.9, 0.75),
					t(-0.3, 2.35, 0.35),
					t(1.25, 1.75, -0.1),
					t(2.3, 0.4, -0.5),
					t(1.7, -0.45, -1.1),
					t(-0.4, 0.2, -1.7),
					t(-1.9, 1.7, -1.3),
					t(-1.5, 3.1, -0.2),
				],
				hit: 13,
				beats: [
					[0, 0.3],
					[0.42, palm],
					[0.68, 13],
					[0.97, 17],
				],
				through: true,
				bend(u, p) {
					const w = Math.max(0, (u - 0.36) / 0.64);
					const a = swing - 1.5 * (1 - w) * (1 - w);
					const r = reach * (0.12 + 0.95 * w);
					p.lerp(
						t(1.25 + r * cos(a), 1.5 + r * sin(a), -0.1),
						lash * step(w, 0, 0.45),
					);
				},
			},
		];
	},
	effects({ mark, clouds, streams }) {
		const cut = mark(swath);
		return ({ t, foot, target, dir, contested }) => {
			if (contested) return;
			const turn = step(t, 0.64, 0.8),
				fade = 1 - step(t, 0.8, 0.95);
			cut({
				at: offset(foot, 0, 0.03),
				size: 2.7,
				strength: 1.1 * step(t, 0.63, 0.67) * fade,
				age: turn,
				spin: dir > 0 ? PI / 2 : -PI / 2,
				color: hues.ember.tint,
			});
			// Arcs of light follow the tip of the tail.
			for (let k = 0; k < 5; k++) {
				const tip =
					t < 0.68 ? 0.62 + 3.4 * Math.max(0, (t - 0.56) / 0.12) ** 2 : 4.02;
				const r = 1.95 - 0.2 * k;
				const line = Array.from({ length: 32 }, (_, i) => {
					const a = tip - (i / 31) * Math.min(tip - 0.6, 2.6);
					return offset(
						target,
						dir * (1.25 + r * cos(a)),
						1.5 + r * sin(a),
						0.12 * k - 0.2,
					);
				});
				streams.add(
					line,
					(u) => (0.26 - 0.03 * k) * (1 - u) + 0.03,
					k % 2 ? hues.ember.rim : hues.ember.tint,
					1.1 * step(t, 0.585, 0.62) * (1 - step(t, 0.7, 0.8)),
					k,
				);
			}
			for (let i = 0; i < 48; i++) {
				const own = hash(i),
					late = Math.max(0, turn - own);
				if (!late) continue;
				const a = PI / 2 + 1.1 - own * 4.6;
				clouds.add(
					offset(
						foot,
						dir * (2.1 + late) * cos(a),
						0.12 + 0.7 * late,
						(2.1 + late) * sin(a),
					),
					0.28 + 0.6 * late,
					0xd9a679,
					0.5 * (1 - late) * fade,
					{ seed: own, stretch: 0.7 },
				);
			}
		};
	},
};

/** Into one gate, and out of another where nobody looks. */
export const suddenDragon: PalmStyle = {
	lines: [1, 0, 1, 1, 0, 1],
	hue: hues.flare,
	dragons: 2,
	flights(cast) {
		const { c, t } = places(cast);
		const behind = cast.contested ? -1 : 1;
		return [
			{
				hue: hues.flare,
				size: 0.46,
				points: [...gather(cast), c(1.5, 1.55, 0.1)],
				hit: 9,
				beats: [
					[0, 0.3],
					[0.38, palm],
					[0.43, 9],
					[0.56, 16],
				],
				seen: [0.02, 0.62],
			},
			{
				hue: hues.flare,
				size: 0.64,
				points: [
					t(behind * 7, 6.6, -4.4),
					t(behind * 1.35, 1.35, -0.85),
					t(behind * 0.62, 0.5, -0.35),
					cast.target.clone(),
					...(cast.contested
						? []
						: [
								t(-1.3, -0.4, 0.55),
								t(-2.3, 0.7, 1.2),
								t(-1.6, 2.4, 1.3),
								t(0.3, 3.5, 0.7),
							]),
				],
				hit: 3,
				from: 1,
				through: true,
				beats: [
					[0.55, 0.98],
					[0.6, 1.25],
					[0.68, 3],
					[0.98, 7],
				],
				seen: [0.5, 0.985],
			},
		];
	},
	effects({ mark, fx }) {
		const enter = mark(gate, { flat: false, additive: false }),
			leave = mark(gate, { flat: false, additive: false });
		return (cast) => {
			const { t, dir, contested } = cast;
			const { c, t: at } = places(cast);
			const first = step(t, 0.3, 0.4) * (1 - step(t, 0.52, 0.6));
			enter({
				at: c(1.55, 1.55, 0.1),
				size: 1.15,
				strength: first,
				age: first,
				color: hues.flare.tint,
			});
			const second = step(t, 0.5, 0.56) * (1 - step(t, 0.78, 0.88));
			const door = at((contested ? -1 : 1) * 1.4, 1.4, -0.9);
			leave({
				at: door,
				size: 1.45,
				strength: second,
				age: second,
				color: hues.flare.tint,
			});
			// Sparks burst out of the gate as it opens.
			const f = Math.max(0, Math.min(1, (t - 0.53) / 0.14));
			if (f > 0 && f < 1)
				for (let i = 0; i < 44; i++) {
					const a = i * 2.4,
						r = (0.9 + 1.4 * hash(i)) * Math.sqrt(f);
					const p = offset(
						door,
						r * cos(a),
						r * sin(a),
						0.4 * (hash(i + 5) - 0.3),
					);
					fx.glow(
						p,
						offset(p, 0.22 * cos(a) * dir * dir, 0.22 * sin(a)),
						0.05,
						i % 3 ? hues.flare.tint : 0xffffff,
						1.5 * (1 - f),
					);
				}
		};
	},
};

/** The dragon gives its scales away on its flight, and the pearl in front of it takes them in. */
export const waningDragon: PalmStyle = {
	lines: [1, 1, 0, 0, 0, 1],
	hue: hues.noon,
	dragons: 1,
	flights(cast) {
		const { t } = places(cast);
		return [
			{
				hue: hues.gold,
				size: 0.68,
				points: [
					...gather(cast),
					t(-2.9, 0.9, 0.5),
					t(-1.7, 0.35, -0.35),
					t(-0.7, 0.1, 0.05),
					cast.target.clone(),
				],
				hit: 12,
				beats: [
					[0, 0.6],
					[0.42, palm],
					[0.68, 12],
					[0.8, 15],
				],
				grow: (time) => 1 - 0.74 * step(time, 0.43, 0.665),
				seen: [0.02, 0.82],
			},
		];
	},
	effects({ layer, clouds, fx }) {
		const scales = swarm(layer, sculpted("cast scale", scaleShape), 190, {
			...hues.gold,
			relief: 0.1,
		});
		const m = new Matrix4(),
			q = new Quaternion(),
			axis = new Vector3(),
			size = new Vector3();
		return (cast, [dragon]) => {
			const { t, dir, miss, contested, clock, opacity } = cast;
			const face = dragon.line[0];
			const grown = step(t, 0.43, 0.67);
			const pearl = offset(face, dir * (0.5 + 0.3 * grown), 0.02);
			if (t > 0.68) pearl.copy(cast.target);
			scales.begin();
			for (let i = 0; i < 190; i++) {
				// Each scale leaves the body, swings out and streams into the pearl.
				const start = 0.42 + 0.17 * hash(i),
					f = Math.max(0, Math.min(1, (t - start) / 0.13));
				const after = miss || contested ? 0 : Math.max(0, (t - 0.68) / 0.3);
				if ((f <= 0 || f >= 1) && !after) continue;
				const a = i * 2.4;
				let p: Vector3;
				if (after) {
					const d = new Vector3(
						cos(a),
						1.5 * hash(i + 4) - 0.4,
						sin(a),
					).multiplyScalar((0.6 + 2.6 * hash(i + 6)) * Math.sqrt(after));
					p = cast.target.clone().add(d);
					p.y = Math.max(0.05, p.y - 1.4 * after * after);
				} else {
					const home = dragon.line[3 + (i % 28)];
					p = home.clone().lerp(pearl, f * f);
					const out = 0.75 * sin(f * PI);
					p.y += out * sin(a);
					p.z += out * cos(a);
				}
				q.setFromAxisAngle(
					axis.set(cos(a), 0.6, sin(a)).normalize(),
					i + 14 * t * (1 + hash(i)),
				);
				const s =
					(0.13 + 0.1 * hash(i + 11)) *
					(after ? 1 - step(after, 0.35, 0.95) : 1);
				scales.add(m.compose(p, q, size.setScalar(s)));
			}
			scales.show({ clock, form: 1, opacity, spirit: 0.35, heat: 0.3 });
			const power = grown * (1 - step(t, 0.68, 0.72));
			fx.aura(pearl, 0.3 + 0.95 * grown, 1.3 * power);
			for (let i = 0; i < 34; i++) {
				const f = fract(hash(i) + t * 4),
					a = i * 2.4 + t * 9;
				const r = (0.12 + 0.5 * grown) * (1 - 0.6 * f);
				clouds.add(
					offset(pearl, r * cos(a) * cos(i), r * sin(a), r * cos(a) * sin(i)),
					0.16 + 0.32 * grown,
					i % 3 ? hues.noon.tint : 0xffffff,
					0.7 * sin(f * PI) * power,
					{ fire: 1, seed: hash(i + 2), spin: a },
				);
			}
		};
	},
};
