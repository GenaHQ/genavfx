// Palms that move air and water: geese, a river, a cloud and frost.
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
import { course } from "./course";
import { hues } from "./dragon-palm-kit";
import { river } from "./dragon-palm-marks";
import { geese, gooseShape, iceShape, waveShape } from "./dragon-palm-props";
import { gather, type PalmStyle, palm, places } from "./dragon-palm-style";
import { figure, sculpted, swarm } from "./figure";

const up = new Vector3(0, 1, 0);
const m = new Matrix4(),
	q = new Quaternion(),
	lean = new Quaternion(),
	size = new Vector3(),
	axis = new Vector3();

/** Wild geese rise step by step beside the dragon and break over the enemy. */
export const wildGoose: PalmStyle = {
	lines: [0, 0, 1, 0, 1, 1],
	hue: hues.dawn,
	dragons: 1,
	flights(cast) {
		const { c, t } = places(cast);
		return [
			{
				hue: hues.dawn,
				size: 0.46,
				points: [
					...gather(cast),
					c(1.35, 1.35, 0.2),
					c(1.8, 2.1, 0.05),
					t(-2.5, 1.0, -0.2),
					t(-2, 1.95, -0.1),
					t(-1.1, 1.75, 0.1),
					cast.target.clone(),
				],
				hit: 14,
				beats: [
					[0, 0.3],
					[0.42, palm],
					[0.68, 14],
					[0.86, 20],
				],
			},
		];
	},
	effects({ layer, clouds, streams }) {
		const flock = figure(layer, sculpted("geese", gooseShape), geese * 3, {
			tint: 0xffc85a,
			rim: 0xffffff,
			relief: 0.3,
		});
		const root = new Matrix4(),
			wing = new Matrix4(),
			turn = new Matrix4();
		const [ahead, side, top] = [new Vector3(), new Vector3(), new Vector3()];
		return (cast) => {
			const { t, dir, clock, opacity, contested } = cast;
			const { c, t: at } = places(cast);
			const path = course([
				c(-3.4, 0.6, -1.7),
				c(-1.3, 2.3, -1.2),
				c(0.9, 2.75, -0.7),
				at(-1.9, 1.75, -0.2),
				at(0, 0.45, 0),
				...(contested ? [] : [at(1.5, 1.3, 0.2), at(3.6, 3.6, 0.4)]),
			]);
			const lead =
				path.passes(4) * (0.05 + 0.95 * step(t, 0.1, 0.72) ** 1.15) +
				Math.max(0, t - 0.68) * 13;
			const leave = contested ? step(t, 0.66, 0.74) : step(t, 0.86, 0.97);
			const form = step(t, 0.12, 0.26) * (1 - leave);
			for (let g = 0; g < geese; g++) {
				const row = Math.ceil(g / 2),
					flank = g % 2 ? 1 : -1;
				const d = lead - 0.62 * row;
				const p = path.at(contested ? Math.min(d, path.passes(4) - 0.7) : d);
				path
					.at(d + 0.3, ahead)
					.sub(p)
					.normalize();
				side.crossVectors(ahead, up).normalize();
				top.crossVectors(side, ahead);
				// The skein opens after it has struck.
				const wide = 0.52 + 0.5 * step(t, 0.68, 0.9);
				p.addScaledVector(side, flank * wide * row);
				p.y += 0.07 * sin(clock * 3 + g * 1.7) + 0.08 * row;
				root.makeBasis(ahead, top, side).scale(size.setScalar(0.9));
				root.setPosition(p);
				flock.set(3 * g, root);
				const beat = 0.62 * sin(t * 62 + g * 1.1) + 0.12;
				for (const [k, s] of [1, -1].entries())
					flock.set(
						3 * g + 1 + k,
						wing
							.copy(root)
							.multiply(turn.makeTranslation(0, 0.03, 0.05 * s))
							.multiply(turn.makeRotationX(-beat * s))
							.multiply(turn.makeTranslation(0, -0.03, -0.05 * s)),
					);
				const trail = Array.from({ length: 10 }, (_, i) =>
					path
						.at(d - 0.35 - i * 0.16)
						.addScaledVector(side, flank * wide * row)
						.add(top.clone().multiplyScalar(0.03)),
				);
				streams.add(trail, (u) => 0.05 * (1 - u), hues.dawn.rim, 0.5 * form, g);
			}
			flock.show({ clock, form, opacity, spirit: 0.24, heat: 0.12 });
			// Down drifts where they broke.
			const after = Math.max(0, (t - 0.68) / 0.3);
			if (after && !cast.miss && !contested)
				for (let i = 0; i < 44; i++)
					clouds.add(
						offset(
							cast.target,
							(1.9 * hash(i) - 0.7) * after * dir + 0.3 * cos(i),
							1.2 * hash(i + 3) * Math.sqrt(after) - 0.5 * after,
							(hash(i + 6) - 0.5) * 2.2 * after,
						),
						0.06 + 0.07 * hash(i + 8),
						0xfff7e2,
						0.9 * (1 - after),
						{ seed: hash(i), stretch: 0.45, spin: i + 2 * after },
					);
		};
	},
};

/** The dragon crosses on the crest of a great river. */
export const riverDragon: PalmStyle = {
	lines: [1, 1, 1, 0, 1, 0],
	hue: hues.water,
	dragons: 1,
	flights(cast) {
		const { c, t } = places(cast);
		return [
			{
				hue: hues.water,
				size: 0.58,
				points: [
					...gather(cast),
					c(1.7, 1.55, 0.35),
					t(-2.5, 0.05, -0.4),
					t(-1.35, 0.3, 0.3),
					cast.target.clone(),
				],
				hit: 12,
				beats: [
					[0, 0.3],
					[0.42, palm],
					[0.68, 12],
					[0.88, 19],
				],
			},
		];
	},
	effects({ layer, clouds, streams, mark }) {
		const bed = mark(river, { additive: false });
		const waves = swarm(layer, sculpted("river wave", waveShape), 9, {
			...hues.water,
			relief: 0.4,
		});
		return ({ t, caster, foot, dir, clock, opacity, miss, contested }) => {
			const long = Math.abs(foot.x - caster.x);
			const swell = step(t, 0.3, 0.5),
				fall = 1 - step(t, 0.74, 0.9);
			const end = contested ? long - 0.8 : long + 1.9;
			const front = 0.5 + (end - 0.5) * step(t, 0.36, 0.76);
			bed({
				at: offset(
					caster,
					dir * (0.5 * (long + 2.4) + 0.2),
					foot.y - caster.y + 0.02,
				),
				size: 0.5 * (long + 2.4),
				strength: swell * fall,
				age: Math.min(1, (front + 0.5) / (long + 2.4)),
				spin: dir > 0 ? 0 : PI,
				color: hues.water.tint,
			});
			waves.begin();
			for (let row = 0; row < 9; row++) {
				// The rows follow each other, and the first is the highest.
				const x = front - row * 0.5;
				if (x < 0.35) continue;
				const tall =
					(1.5 - 0.1 * row + 0.14 * sin(clock * 4 + row * 2)) *
					swell *
					fall *
					step(x, 0.35, 1.4);
				q.setFromAxisAngle(up, (dir > 0 ? 0 : PI) + 0.09 * sin(row * 2.4));
				waves.add(
					m.compose(
						offset(
							caster,
							dir * x,
							foot.y - caster.y - 0.05,
							0.3 * sin(row * 2.1 + clock),
						),
						q,
						size.set(
							1.3,
							Math.max(0.001, tall),
							(row % 2 ? -1 : 1) * (2.9 + 0.3 * sin(row)),
						),
					),
				);
			}
			waves.show({ clock, form: 1, opacity: opacity * 0.8, spirit: 0.34 });
			for (let k = 0; k < 9; k++) {
				const z = (k - 4) * 0.34;
				const line = Array.from({ length: 26 }, (_, i) => {
					const x = Math.max(0.3, front - (i / 25) * 4.4);
					return offset(
						caster,
						dir * x,
						foot.y -
							caster.y +
							(0.5 + 0.28 * sin(x * 2.6 - clock * 5 + k)) * swell * fall,
						z + 0.16 * sin(x * 1.7 + k + clock * 2),
					);
				});
				streams.add(
					line,
					() => 0.085,
					k % 3 ? hues.water.tint : hues.water.rim,
					0.7 * swell * fall,
					k,
				);
			}
			for (let i = 0; i < 80; i++) {
				const f = fract(hash(i) + t * 3);
				const x = front + 0.35 - 3.6 * hash(i + 3) ** 2;
				if (x < 0.4) continue;
				clouds.add(
					offset(
						caster,
						dir * x,
						foot.y - caster.y + 0.55 + 0.7 * f,
						(hash(i + 8) - 0.5) * 2.7,
					),
					0.15 + 0.3 * f,
					i % 4 ? 0xe6f8ff : 0x9ad9ff,
					0.5 * sin(f * PI) * swell * fall,
					{ seed: hash(i + 1), stretch: 0.75 },
				);
			}
			const after = Math.max(0, (t - 0.68) / 0.3);
			if (!after || miss || contested) return;
			for (let i = 0; i < 54; i++) {
				const a = i * 2.4,
					r = (0.4 + 1.3 * hash(i + 2)) * Math.sqrt(after);
				clouds.add(
					orbit(
						foot,
						a,
						r,
						(2 + 4.4 * hash(i)) * after * (1 - after) * 1.7 + 0.1,
					),
					0.25 + 0.4 * after,
					i % 3 ? 0xdff5ff : 0xffffff,
					0.6 * (1 - after),
					{ seed: hash(i + 6) },
				);
			}
		};
	},
};

/** A bank of cloud gathers and never rains. It sinks on the enemy with the dragon inside. */
export const cloudDragon: PalmStyle = {
	lines: [1, 1, 1, 0, 1, 1],
	hue: hues.cloud,
	dragons: 1,
	flights(cast) {
		const { c, t } = places(cast);
		return [
			{
				hue: hues.cloud,
				size: 0.62,
				points: [
					...gather(cast),
					c(1.0, 3.2, 0.35),
					t(-2.3, 3.7, 0.9),
					t(-0.9, 3.5, -1),
					t(1, 3.4, -0.5),
					t(0.8, 3.1, 0.9),
					t(-0.6, 2.8, 0.7),
					t(-0.1, 1.7, 0.1),
					cast.target.clone(),
				],
				hit: 16,
				beats: [
					[0, 0.3],
					[0.42, palm],
					[0.63, 14.2],
					[0.68, 16],
					[0.86, 24],
				],
			},
		];
	},
	effects({ clouds, streams, fx }) {
		return ({ t, foot, contested, miss }) => {
			const full = step(t, 0.12, 0.42);
			const press = step(t, 0.6, 0.7) * (contested ? 0.4 : 1);
			const after = Math.max(0, (t - 0.69) / 0.3);
			const fade = 1 - step(t, 0.78, 0.95);
			const height = 4.35 - 3.1 * press;
			for (let i = 0; i < 190; i++) {
				const a = i * 2.4,
					u = Math.sqrt((i + 0.5) / 190);
				const r = u * (2.6 + 1.1 * after) * (0.45 + 0.55 * full);
				const thick = (1 - u * u) * 0.75 + 0.12;
				const p = orbit(
					foot,
					a + 0.5 * t,
					r,
					height + thick * (hash(i + 3) * 2 - 1) * (1 - 0.55 * press),
				);
				// The bank is darkest below and in the middle.
				const low = hash(i + 3) < 0.45;
				clouds.add(
					p,
					(0.55 + 0.4 * hash(i + 9)) * (0.4 + 0.6 * full),
					low ? 0x565f7e : i % 3 ? 0x99a6c6 : 0xdbe4f6,
					0.62 * full * fade,
					{ seed: hash(i + 30), stretch: 0.62, spin: 0.5 * (hash(i) - 0.5) },
				);
			}
			// Light without thunder runs through it.
			for (let i = 0; i < 9; i++) {
				const beat = Math.floor(t * 34) + i * 13;
				const lit = hash(beat) > 0.62 ? 1 - fract(t * 34) : 0;
				const p = orbit(foot, hash(beat + 1) * 6.3, 2 * hash(beat + 2), height);
				fx.aura(p, 0.9, 0.95 * lit * full * fade);
				if (!lit) continue;
				const line = Array.from({ length: 8 }, (_, k) =>
					offset(
						p,
						(k - 3.5) * 0.24,
						0.3 * (hash(beat + k * 3) - 0.5),
						0.3 * (hash(beat + k * 5) - 0.5),
					),
				);
				streams.add(line, () => 0.05, 0xeaf0ff, 1.1 * lit * full * fade, i);
			}
			if (!after || miss || contested) return;
			for (let i = 0; i < 60; i++) {
				const a = i * 2.4;
				clouds.add(
					orbit(
						foot,
						a,
						0.7 + (2 + 1.5 * hash(i)) * Math.sqrt(after),
						0.16 + 0.5 * hash(i + 4) * after,
					),
					0.4 + 0.5 * after,
					i % 3 ? 0xc3cde4 : 0xffffff,
					0.5 * (1 - after),
					{ seed: hash(i + 2), stretch: 0.5 },
				);
			}
		};
	},
};

/** Frost creeps ahead. Where it has gone, ice breaks out of the ground. */
export const frostDragon: PalmStyle = {
	lines: [0, 0, 0, 0, 0, 0],
	hue: hues.ice,
	dragons: 1,
	flights(cast) {
		const { c, t } = places(cast);
		return [
			{
				hue: hues.ice,
				size: 0.56,
				points: [
					...gather(cast),
					c(1.65, 1.35, 0.35),
					t(-2.4, 0.05, -0.35),
					t(-1.25, -0.05, 0.3),
					cast.target.clone(),
				],
				hit: 12,
				beats: [
					[0, 0.3],
					[0.42, palm],
					[0.68, 12],
					[0.88, 19],
				],
			},
		];
	},
	effects({ layer, clouds, fx }) {
		const ice = swarm(layer, sculpted("ice cluster", iceShape), 84, {
			...hues.ice,
			relief: 0.2,
		});
		return ({ t, caster, foot, dir, clock, opacity, contested, miss }) => {
			const long = Math.abs(foot.x - caster.x);
			const creep = step(t, 0.3, 0.66),
				melt = 1 - step(t, 0.84, 0.97);
			for (let i = 0; i < 4; i++) {
				const u = (i + 0.6) / 4;
				fx.snow(
					offset(caster, dir * long * u, foot.y - caster.y + 0.012 + 0.002 * i),
					0.5 + 0.75 * step(creep, u - 0.2, u + 0.1),
					0.7 * step(creep, u - 0.2, u + 0.05) * melt,
				);
			}
			ice.begin();
			for (let i = 0; i < 84; i++) {
				const crown = i >= 56;
				let p: Vector3, grown: number, tall: number;
				const a = i * 2.4;
				if (crown) {
					// The last teeth close round the enemy.
					if (contested || miss) break;
					const k = i - 56,
						b = (k / 28) * PI * 2;
					p = orbit(foot, b, 1.05 + 0.4 * (k % 2) + 0.15 * hash(i), 0);
					grown = step(t, 0.655 + 0.02 * hash(i), 0.7 + 0.03 * hash(i));
					tall = 0.95 + 1.15 * hash(i + 3);
				} else {
					const x = 0.8 + (long - 1.5) * hash(i + 2),
						z = (hash(i + 21) - 0.5) * 2.3;
					p = offset(caster, dir * x, foot.y - caster.y, z);
					const own = 0.34 + 0.32 * (x / long);
					grown = step(t, own, own + 0.05);
					tall = 0.35 + 0.65 * hash(i + 3) * (0.5 + Math.abs(z));
				}
				if (!grown) continue;
				// All lean the way the attack goes, or away from the enemy in the middle.
				axis.set(
					crown ? sin((i - 56) * 0.2244) : 0,
					0,
					crown ? -cos((i - 56) * 0.2244) : -dir,
				);
				q.setFromAxisAngle(axis.normalize(), crown ? 0.38 : 0.3).multiply(
					lean.setFromAxisAngle(up, a),
				);
				const s = tall * grown;
				ice.add(m.compose(p, q, size.set(0.55 * s + 0.2, s, 0.55 * s + 0.2)));
			}
			ice.show({
				clock,
				form: melt,
				opacity: opacity * 0.93,
				spirit: 0.12,
				flash: 0.5 * step(t, 0.66, 0.69) * (1 - step(t, 0.7, 0.8)),
			});
			for (let i = 0; i < 70; i++) {
				const f = fract(hash(i) + t * 1.7);
				const x = long * creep * hash(i + 3) + 0.4;
				clouds.add(
					offset(
						caster,
						dir * x,
						foot.y - caster.y + 0.1 + 0.5 * f,
						(hash(i + 5) - 0.5) * 2.8,
					),
					0.3 + 0.4 * f,
					i % 3 ? 0xcfeaff : 0xffffff,
					0.32 * sin(f * PI) * step(t, 0.3, 0.42) * melt,
					{ seed: hash(i + 8), stretch: 0.45 },
				);
			}
			for (let i = 0; i < 90; i++) {
				const f = fract(hash(i + 50) + t * 1.2);
				const p = offset(
					caster,
					dir * long * creep * hash(i + 60),
					foot.y - caster.y + 2.4 * (1 - f),
					(hash(i + 70) - 0.5) * 3,
				);
				fx.glow(
					p,
					offset(p, 0.03, 0.05),
					0.03,
					0xe8f7ff,
					1.1 * sin(f * PI) * melt * step(t, 0.32, 0.44),
				);
			}
		};
	},
};
