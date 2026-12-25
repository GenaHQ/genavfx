// Palms that move the ground: grain, buried fire, a fence and thunder.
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
import { thunderRings } from "./dragon-palm-marks";
import { hurdleShape, slabShape, wheatShape } from "./dragon-palm-props";
import { gather, type PalmStyle, palm, places } from "./dragon-palm-style";
import { sculpted, swarm } from "./figure";
import { fissure } from "./seal-marks";
import type { Cast, SummonStage } from "./stage";

const heaven = [1, 1, 1, 1, 1, 1] as const;
const up = new Vector3(0, 1, 0);
const m = new Matrix4(),
	q = new Quaternion(),
	lean = new Quaternion(),
	size = new Vector3(),
	axis = new Vector3();

/** Slabs of ground that jump up round a point when `after` starts to run from 0 to 1. */
function rubble({ layer }: SummonStage) {
	const slabs = swarm(layer, sculpted("ground slab", slabShape), 34, {
		...hues.ember,
		relief: 0.3,
	});
	return (
		{ clock, opacity }: Cast,
		at: Vector3,
		after: number,
		reach: number,
		tint: number,
	) => {
		slabs.begin();
		if (after > 0 && after < 1)
			for (let i = 0; i < 34; i++) {
				const a = i * 2.4,
					r = reach * (0.25 + 0.75 * hash(i + 3)) * (0.6 + 0.6 * after);
				const y = (3.2 + 4 * hash(i)) * after - 7.4 * after * after;
				q.setFromAxisAngle(
					axis.set(sin(a), 0.3, cos(a)).normalize(),
					after * 5 * (hash(i + 7) - 0.3),
				);
				slabs.add(
					m.compose(
						orbit(at, a, r, Math.max(-0.35, y)),
						q,
						size.setScalar(
							(0.28 + 0.4 * hash(i + 12)) * (1 - step(after, 0.7, 1)),
						),
					),
				);
			}
		slabs.show({ clock, form: 1, opacity, tint, heat: 0.4 * (1 - after) });
	};
}

/** Low over a field of grain, which bows out of its way. */
export const fieldDragon: PalmStyle = {
	lines: heaven,
	hue: hues.field,
	dragons: 1,
	flights(cast) {
		const { c, t } = places(cast);
		return [
			{
				hue: hues.field,
				size: 0.54,
				points: [
					...gather(cast),
					c(1.55, 0.95, 0.3),
					c(2.3, 0.5, 0.15),
					t(-2, -0.62, -0.28),
					t(-1, -0.66, 0.2),
					t(-0.3, -0.42, 0),
					cast.target.clone(),
					...(cast.contested
						? []
						: [t(0.4, 1.5, 0), t(-0.2, 3, 0.5), t(-1.8, 3.6, 0)]),
				],
				hit: 14,
				beats: [
					[0, 0.3],
					[0.42, palm],
					[0.68, 14],
					[0.97, 17],
				],
				through: true,
			},
		];
	},
	effects(stage) {
		const { layer, mark, clouds } = stage;
		const wheat = swarm(layer, sculpted("wheat", wheatShape), 230, {
			...hues.wheat,
			relief: 0.2,
		});
		const furrows = [0, 1, 2].map(() => mark(fissure));
		return (cast, [dragon]) => {
			const { t, caster, foot, dir, clock, opacity } = cast;
			const nose = dragon.line[0];
			const long = Math.abs(foot.x - caster.x);
			const fade = 1 - step(t, 0.82, 0.97);
			wheat.begin();
			for (let i = 0; i < 230; i++) {
				const x = 0.75 + (long + (cast.contested ? -0.9 : 0.6)) * hash(i + 2);
				const z = (hash(i + 40) - 0.5) * 3.4;
				const p = offset(caster, dir * x, foot.y - caster.y - 0.02, z);
				const grown = step(t, 0.06 + 0.16 * hash(i), 0.26 + 0.16 * hash(i));
				if (!grown) continue;
				// The bow travels with the head and swings back after it.
				const past = dir * (nose.x - p.x),
					close = Math.exp(-(((p.z - nose.z) / 0.95) ** 2));
				const bow =
					t < 0.4
						? 0
						: close * step(past, -0.7, 0.25) * (1 - 0.65 * step(past, 1, 5));
				const wind = 0.13 * sin(clock * 2.2 + p.x * 1.4 + p.z);
				lean.setFromAxisAngle(
					axis.set(-Math.sign(p.z - nose.z || 1) * 0.75, 0, dir * -0.8),
					-1.15 * bow,
				);
				q.setFromAxisAngle(up, i * 2.4).premultiply(lean);
				q.premultiply(
					lean.setFromAxisAngle(axis.set(0, 0, 1), -dir * (0.1 + wind)),
				);
				wheat.add(
					m.compose(
						p,
						q,
						size.setScalar((0.62 + 0.32 * hash(i + 9)) * grown * fade),
					),
				);
			}
			wheat.show({ clock, form: 1, opacity, spirit: 0.12 });
			for (const [i, furrow] of furrows.entries()) {
				const at = 0.42 + 0.075 * i;
				furrow({
					at: offset(caster, dir * (1.9 + 1.15 * i), foot.y - caster.y + 0.016),
					size: 0.95,
					strength: 0.75 * step(t, at, at + 0.03),
					age: Math.max(0, (t - at) / 0.5),
					color: hues.wheat.tint,
				});
			}
			for (let i = 0; i < 40; i++) {
				const f = fract(hash(i) + t * 2.8);
				const p = dragon.line[(i * 3) % 24];
				if (p.y > 1) continue;
				clouds.add(
					offset(p, -dir * 0.4 * f, 0.5 * f - 0.25, (hash(i + 5) - 0.5) * 1.1),
					0.2 + 0.4 * f,
					i % 3 ? 0xe2c473 : 0xfff3c0,
					0.4 * sin(f * PI) * step(t, 0.42, 0.48) * fade,
					{ seed: hash(i + 9), stretch: 0.7 },
				);
			}
		};
	},
};

/** Nothing but a glow under the ground, until the dragon breaks out below the enemy. */
export const hiddenDragon: PalmStyle = {
	lines: heaven,
	hue: hues.ember,
	dragons: 1,
	flights(cast) {
		const { c, t } = places(cast);
		return [
			{
				hue: hues.ember,
				size: 0.68,
				points: [
					...gather(cast).slice(0, palm),
					c(0.95, 1.1, 0.3),
					c(1.5, -1.4, 0.1),
					t(-1.9, -4.4, 0),
					t(-0.35, -4.6, 0),
					t(-0.02, -2.4, 0),
					cast.target.clone(),
					...(cast.contested
						? []
						: [t(0.1, 2.1, 0), t(-0.6, 3.9, 0.35), t(-2.1, 4.2, 0)]),
				],
				hit: 13,
				beats: [
					[0, 0.6],
					[0.33, 7.4],
					[0.43, 9],
					[0.6, 11.2],
					[0.68, 13],
					[0.97, 16],
				],
				through: true,
			},
		];
	},
	effects(stage) {
		const { mark, clouds, fx } = stage;
		const trail = [0, 1, 2, 3].map(() => mark(fissure));
		const stones = rubble(stage);
		return (cast) => {
			const { t, caster, foot, dir, miss } = cast;
			const from = offset(caster, dir * 1.35, foot.y - caster.y);
			const run = step(t, 0.41, 0.655);
			for (const [i, crack] of trail.entries()) {
				const own = i / 3.4;
				crack({
					at: offset(from.clone().lerp(foot, own), 0, 0.018),
					size: 0.85 + 0.2 * i,
					strength: step(run, own - 0.05, own + 0.05),
					age:
						Math.max(0, 0.15 + 0.8 * (run - own)) * 0.55 +
						0.4 * step(t, 0.7, 1),
					color: hues.ember.tint,
				});
			}
			// The ground heaves above the back of the dragon.
			const nose = from.clone().lerp(foot, run);
			const hidden = step(t, 0.4, 0.45) * (1 - step(t, 0.64, 0.68));
			fx.aura(offset(nose, 0, 0.1), 0.7 + 0.2 * sin(t * 90), hidden);
			for (let i = 0; i < 34; i++) {
				const f = fract(hash(i) + t * 3);
				const p = nose.clone().lerp(from, 0.4 * hash(i + 3) * run);
				clouds.add(
					offset(
						p,
						0.4 * (hash(i + 5) - 0.5),
						0.08 + 0.6 * f,
						hash(i + 9) - 0.5,
					),
					0.18 + 0.4 * f,
					i % 3 ? 0x9a6a45 : hues.ember.tint,
					0.55 * sin(f * PI) * hidden,
					{ fire: i % 3 ? 0 : 1, seed: hash(i + 1) },
				);
			}
			if (miss) {
				stones(cast, foot, 0, 1, hues.ember.tint);
				return;
			}
			const after = Math.max(0, (t - 0.655) / 0.33);
			stones(cast, foot, after, 1.5, hues.ember.tint);
			if (!after || cast.contested) return;
			for (let i = 0; i < 60; i++) {
				const f = fract(hash(i + 2) + t * 2.4);
				clouds.add(
					orbit(foot, i * 2.4, 0.3 + 0.75 * f, 3.4 * f * step(after, 0, 0.3)),
					0.3 + 0.45 * f,
					i % 4 ? hues.ember.tint : hues.gold.tint,
					0.6 * sin(f * PI) * (1 - step(after, 0.4, 0.85)),
					{ fire: 1, seed: hash(i + 4), stretch: 1.4 },
				);
			}
		};
	},
};

/** With lowered horns against a fence: once, twice, and through. */
export const ramHorn: PalmStyle = {
	lines: [1, 1, 1, 1, 0, 0],
	hue: hues.ember,
	dragons: 1,
	flights(cast) {
		const { t } = places(cast);
		return [
			{
				hue: hues.ember,
				size: 0.6,
				points: [
					...gather(cast),
					t(-3.3, 0.35, 0.15),
					t(-2, -0.1, 0),
					t(-1.1, -0.1, 0),
					cast.target.clone(),
				],
				hit: 12,
				beats: [
					[0, 0.6],
					[0.4, palm],
					[0.49, 10],
					[0.54, 9.35],
					[0.59, 10],
					[0.63, 9.2],
					[0.68, 12],
					[0.88, 19],
				],
			},
		];
	},
	effects({ layer, clouds, streams, fx }) {
		const fence = swarm(layer, sculpted("hurdle", hurdleShape), 9, {
			...hues.ember,
			relief: 0.25,
		});
		return (cast, [dragon]) => {
			const { t, foot, dir, clock, opacity } = cast;
			const wall = places(cast).t(-1.25, 0);
			wall.y = foot.y;
			const burst = Math.max(0, (t - 0.652) / 0.3);
			const knock =
				Math.exp(-(((t - 0.495) * 60) ** 2)) +
				Math.exp(-(((t - 0.595) * 60) ** 2));
			fence.begin();
			for (let i = 0; i < 9; i++) {
				const k = i - 4,
					bow = 0.055 * k * k;
				const rise = step(
					t,
					0.12 + 0.02 * Math.abs(k),
					0.3 + 0.02 * Math.abs(k),
				);
				if (!rise) continue;
				const near = Math.exp(-k * k * 0.5);
				const p = offset(
					wall,
					-dir * bow + dir * 0.16 * knock * near,
					-1.3 * (1 - rise),
					k * 0.94,
				);
				q.setFromAxisAngle(up, -dir * k * 0.115);
				q.premultiply(
					lean.setFromAxisAngle(axis.set(0, 0, 1), -dir * 0.22 * knock * near),
				);
				let s = 1.05;
				if (burst > 0) {
					// The middle flies towards the enemy, the ends fall aside.
					const far = burst * (1.1 + 2.3 * near) * (cast.contested ? 0.25 : 1);
					p.x += dir * far;
					p.y +=
						(2.6 + 2.4 * hash(i)) * burst * (0.3 + near) - 4.6 * burst ** 2;
					p.z += (k * 0.5 + hash(i + 3) - 0.5) * burst;
					q.premultiply(
						lean.setFromAxisAngle(
							axis.set(hash(i) - 0.5, 0.2, -dir).normalize(),
							burst * (3 + 5 * hash(i + 5)),
						),
					);
					s *= 1 - step(burst, 0.5, 0.95);
				}
				if (s > 0.01) fence.add(m.compose(p, q, size.setScalar(s)));
			}
			fence.show({
				clock,
				form: 1,
				opacity,
				heat: 0.55 * Math.min(1, knock),
				flash: 0.7 * Math.min(1, knock),
			});
			// Horns of light curl round the brow.
			const skull = dragon.nodes[0];
			const [along, top, side] = [0, 1, 2].map((n) =>
				new Vector3().setFromMatrixColumn(skull, n).normalize(),
			);
			const power =
				dragon.form * step(t, 0.3, 0.44) * (1 - step(t, 0.68, 0.72));
			for (const s of [1, -1]) {
				const horn = Array.from({ length: 24 }, (_, i) => {
					const u = i / 23,
						a = 2.2 - u * 5.6,
						r = 0.34 * (1 - 0.6 * u);
					return dragon.line[0]
						.clone()
						.addScaledVector(along, r * cos(a) - 0.12)
						.addScaledVector(top, 0.2 + r * sin(a))
						.addScaledVector(side, s * (0.16 + 0.34 * u));
				});
				streams.add(
					horn,
					(u) => 0.12 * (1 - 0.8 * u),
					hues.gold.tint,
					power,
					s,
				);
				streams.add(horn, (u) => 0.06 * (1 - u), 0xfff0c8, power, s + 3);
			}
			const brow = offset(wall, -dir * 0.1, 1.05);
			fx.halo(brow, 0.3 + 1.2 * (1 - knock), 0.8 * Math.min(1, knock));
			fx.aura(brow, 0.8, 1.2 * Math.min(1, knock));
			for (let i = 0; i < 36; i++) {
				const f = fract(hash(i) + t * 3.2);
				clouds.add(
					offset(
						wall,
						dir * (0.5 * f - 0.1),
						0.1 + 0.8 * f,
						(hash(i + 3) - 0.5) * 3.4,
					),
					0.2 + 0.45 * f,
					i % 3 ? 0xb98a5c : hues.ember.tint,
					0.5 * sin(f * PI) * step(t, 0.47, 0.5) * (1 - step(t, 0.76, 0.9)),
					{ fire: i % 3 ? 0 : 1, seed: hash(i + 7) },
				);
			}
		};
	},
};

/** It throws itself down, and the ground carries the thunder far away. */
export const quakingDragon: PalmStyle = {
	lines: [1, 0, 0, 1, 0, 0],
	hue: hues.thunder,
	dragons: 1,
	flights(cast) {
		const { c, t } = places(cast);
		return [
			{
				hue: hues.thunder,
				size: 0.7,
				points: [
					...gather(cast),
					c(1.35, 3, 0.45),
					t(-2, 3.9, 0.5),
					t(-0.85, 3.9, -0.1),
					t(-0.2, 2.2, 0),
					cast.target.clone(),
					...(cast.contested ? [] : [t(0.05, -2.2, 0)]),
				],
				hit: 13,
				until: cast.contested ? 13 : 13.4,
				beats: [
					[0, 0.6],
					[0.42, palm],
					[0.57, 11],
					[0.68, 13],
					[0.86, cast.contested ? 21 : 22],
				],
			},
		];
	},
	effects(stage) {
		const { mark, streams, fx } = stage;
		const rings = mark(thunderRings),
			drum = mark(thunderRings);
		const stones = rubble(stage);
		return (cast) => {
			const { t, caster, foot, miss, contested } = cast;
			const roll = fract(t * 7.5);
			drum({
				at: offset(caster, 0, 0.02),
				size: 2.1,
				strength: 0.75 * step(t, 0.08, 0.2) * (1 - step(t, 0.4, 0.5)),
				age: roll,
				color: hues.thunder.tint,
			});
			const after = Math.max(0, (t - 0.68) / 0.31);
			const alive = !miss && !contested;
			stones(cast, foot, alive ? after : 0, 2.9, hues.thunder.tint);
			if (!alive || !after) return;
			rings({
				at: offset(foot, 0, 0.024),
				size: 5,
				strength: 1.35,
				age: after,
				color: hues.thunder.tint,
			});
			for (let i = 0; i < 3; i++) {
				const own = Math.max(0, after - 0.12 * i);
				fx.ripple(
					foot,
					0.4 + 4.6 * Math.sqrt(own),
					0.9 * step(own, 0, 0.02) * (1 - own),
				);
			}
			// Bolts run over the ground and up into the air.
			for (let k = 0; k < 14; k++) {
				const beat = Math.floor(t * 46) + k * 31;
				if (hash(beat) < 0.3) continue;
				const a = (k / 14) * PI * 2 + 0.3 * hash(k),
					far = (1.4 + 2.8 * hash(k + 5)) * Math.min(1, after * 5);
				const rise = k % 3 === 0 ? 2.6 : 0.12;
				const line = Array.from({ length: 12 }, (_, i) => {
					const u = i / 11;
					return orbit(
						foot,
						a + 0.5 * (hash(beat + i * 3) - 0.5) * u,
						0.2 + far * u,
						0.06 + rise * u * (0.7 + 0.5 * hash(beat + i * 7)),
					);
				});
				streams.add(
					line,
					(u) => 0.075 * (1 - 0.6 * u),
					k % 2 ? 0xfff6c8 : 0xbfd8ff,
					1.5 * (1 - step(after, 0.35, 0.8)),
					k,
				);
			}
		};
	},
};
