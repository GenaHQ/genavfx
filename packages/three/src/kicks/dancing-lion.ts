import { Matrix4, type Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { figure } from "../summon/figure";
import {
	cloth,
	legs,
	lionBones,
	lionCloth,
	lionHead,
	lionShape,
} from "./dancing-lion-body";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, heading, kickLight, level, stand, v } from "./kick-kit";
import { shock } from "./kick-marks";

const look: KickLook = {
	tint: 0xff4326,
	hot: 0xffd05a,
	rim: 0xffd9a0,
	petals: 12,
};
const silks = [0xff3b2a, 0xffc93d, 0xffffff, 0x25b572, 0x2f86e8];

/** A lion of silk and wool, such as dancers carry at the new year, hops over everybody in its way. */
export const dancingLion: MakeForm = (stage) => {
	const { clouds, streams, mark, layer } = stage;
	const lion = figure(
			layer,
			stage.sculpted("dancing lion", lionShape),
			lionBones,
			{
				tint: look.tint,
				rim: look.rim,
			},
		),
		head = lionHead(),
		back = lionCloth();
	const light = kickLight(stage, look),
		thud = mark(shock);
	const root = new Matrix4(),
		leg = new Matrix4(),
		tilt = new Matrix4();

	interface Pose {
		at: Vector3;
		way: Vector3;
		size: number;
		pitch: number;
		/** Mouth from 0, closed, to 1. */
		roar: number;
		/** How far the legs are drawn up. */
		tuck: number;
		/** Line of the back behind the head. */
		line: Vector3[];
		clock: number;
	}
	function pose({ at, way, size, pitch, roar, tuck, line, clock }: Pose) {
		head.reset();
		head.turn("head", 0, 0.16 * sin(clock * 6), 0.12 * sin(clock * 9));
		head.turn("jaw", -0.55 * roar);
		head.turn("lids", fract(clock * 0.9) > 0.86 ? 0.9 : 0);
		for (const [n, side] of [
			["R", 1],
			["L", -1],
		] as const)
			head.turn(
				`ear${n}`,
				0.2 * sin(clock * 14 + side),
				side * 0.25 * sin(clock * 11),
			);
		head.apply(stand(root, at, way, size, pitch), lion);
		back.lay(lion, line, () => size);
		for (let k = 0; k < 4; k++) {
			const side = k % 2 ? -1 : 1,
				p = line[k < 2 ? 1 : cloth.joints - 2];
			const swing =
				0.5 * sin(clock * 15 + k * 1.9) * (1 - tuck) +
				(k < 2 ? 0.95 : -0.75) * tuck;
			stand(
				leg,
				beside(p, way, 0, -0.16 * size, side * 0.26 * size),
				way,
				size,
				swing,
			).multiply(tilt.makeScale(1, 1 - 0.25 * tuck, 1));
			lion.set(legs + k, leg);
		}
	}
	/** Paper streamers and sparks of a string of crackers. */
	function crackers(
		at: Vector3,
		age: number,
		reach: number,
		seed: number,
		clock: number,
	) {
		if (age <= 0 || age >= 1) return;
		for (let i = 0; i < 30; i++) {
			const a = i * 2.4 + seed,
				r = reach * (0.2 + 0.8 * hash(i + seed)) * (1 - (1 - age) ** 2);
			clouds.add(
				v(
					at.x + r * cos(a),
					Math.max(
						0.05,
						at.y + (0.5 + 2.4 * hash(i + 5 + seed)) * age * (1.7 - 1.6 * age),
					),
					at.z + r * sin(a),
				),
				0.09 + 0.07 * hash(i + 2),
				silks[i % 5],
				0.95 * (1 - age ** 3),
				{ seed: hash(i + seed), spin: a + clock * 8, stretch: 0.5 },
			);
		}
	}

	return (moment) => {
		const { act, t, clock, at, way, path } = moment;
		light.gather(moment);
		if (act === "gather") {
			const form = bell(t, 0.03, 0.2, 0.47, 0.58);
			if (form > 0.01) {
				// It rises on its hind legs behind the player, shakes its head and claps its mouth.
				const rise = step(t, 0.02, 0.26),
					size = 1.45,
					bob = 0.12 * Math.abs(sin(clock * 9));
				const top = beside(
					at,
					way,
					-1.7,
					0.95 + 1.15 * rise + bob,
					0.3 * sin(clock * 3),
				);
				const line = Array.from({ length: cloth.joints }, (_, i) => {
					const u = i / (cloth.joints - 1);
					return beside(
						top,
						way,
						-0.35 - 2.3 * size * u * (1 - 0.35 * rise),
						-(top.y - 0.95) * u ** 1.3 - 0.08 * sin(u * PI),
						0.25 * sin(u * 5 + clock * 5) * u,
					);
				});
				pose({
					at: top,
					way,
					size,
					pitch: 0.12 * sin(clock * 7),
					roar: Math.abs(sin(clock * 9)),
					tuck: 0.6 * rise,
					line,
					clock,
				});
				lion.show({
					clock,
					form,
					opacity: 1,
					spirit: 0.45 * (1 - form) + 0.03,
					heat: 0.06,
				});
			}
			crackers(at, t / 0.6, 2.8, 1, clock);
			crackers(at, (t - 0.45) / 0.5, 2.2, 9, clock);
			return;
		}
		if (act === "burst") {
			light.burst(at.clone().setY(Math.max(0.7, at.y)), t, 2.4, {
				fire: 0.7,
				count: 22,
			});
			crackers(at, t, 3.8, 4, clock);
			crackers(at.clone().add(v(0, 0.8)), t * 0.8, 2.6, 15, clock);
			return;
		}
		if (!path) return;
		const p = path(t),
			flat = level(heading(path, t), way),
			climb = heading(path, t).y,
			air = step(p.y, 0.15, 0.9),
			size = 1.15 * (0.6 + 0.4 * step(t, 0, 0.1)),
			far = path(0).distanceTo(path(1)) || 1;
		const top = beside(p, flat, 0.75, 0.95 * size + 0.1);
		// The back runs after the head, over the same arc.
		const line = Array.from({ length: cloth.joints }, (_, i) => {
			const u = i / (cloth.joints - 1),
				lag = (cloth.long * size * u) / far;
			const s = t - lag,
				q = s >= 0 ? path(s) : beside(path(0), way, s * far);
			return beside(
				q,
				flat,
				0.4,
				0.88 * size + 0.12 * size * sin(u * PI * 2 + clock * 10),
				0.12 * sin(u * 6 - clock * 9) * u,
			);
		});
		pose({
			at: top,
			way: flat,
			size,
			pitch: 0.5 * climb,
			roar: 0.35 + 0.65 * air,
			tuck: air,
			line,
			clock,
		});
		lion.show({
			clock,
			form: step(t, -0.04, 0.08),
			opacity: 1 - step(t, 0.95, 1),
			spirit: 0.35 * (1 - step(t, 0, 0.1)) + 0.03,
			heat: 0.05,
		});
		// Dust and crackers wherever it lands.
		for (const [i, land] of [0, 1 / 3, 2 / 3].entries()) {
			const age = (t - land) / 0.3;
			if (age <= 0 || age >= 1) continue;
			const place = path(land + 0.001).setY(0);
			crackers(place, age, 2.4, i * 7, clock);
			if (t >= land && (i === 2 || t < (i + 1) / 3 + 0.02))
				thud({
					at: place.clone().setY(0.04),
					size: 2.6,
					strength: 1 - age,
					age,
					color: look.hot,
				});
			for (let k = 0; k < 9; k++) {
				const a = k * 0.7;
				clouds.add(
					v(
						place.x + (0.4 + 1.4 * age) * cos(a),
						0.2 + 0.3 * age,
						place.z + (0.4 + 1.4 * age) * sin(a),
					),
					0.35 + 0.5 * age,
					0xe8cfa2,
					0.35 * (1 - age),
					{ seed: hash(k + i), spin: a },
				);
			}
		}
		// Silk ribbons that it leaves in the air.
		for (let k = 0; k < 5; k++) {
			const wide = (k - 2) * 0.3;
			streams.add(
				Array.from({ length: 20 }, (_, i) => {
					const s = Math.max(0, t - (1.6 + i * 0.3) / far);
					return beside(
						path(s),
						flat,
						0,
						0.9 + 0.25 * sin(i * 0.5 + clock * 8 + k),
						wide + 0.2 * sin(i * 0.4 + k),
					);
				}),
				(u) => 0.12 * (1 - u) + 0.015,
				silks[k],
				0.7,
				k / 5,
			);
		}
	};
};
