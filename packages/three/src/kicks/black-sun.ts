import { Color, Euler, Matrix4, Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { swarm } from "../summon/figure";
import { Sculpt } from "../summon/sculpt";
import { surface } from "../summon/sculpt-brush";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, kickLight, v } from "./kick-kit";
import { corona, maelstrom, umbra } from "./kick-marks";

const look: KickLook = {
	tint: 0x9a3cff,
	hot: 0xffd9a8,
	rim: 0xd9a8ff,
	petals: 9,
};
const grey = new Color(0x4a4258),
	pale = new Color(0x8f84a8),
	stone = new Color();

/** A broken piece of rock. */
function rockShape() {
	const s = new Sculpt();
	s.blob(
		v(0, 0, 0),
		v(0.2, 0.15, 0.17),
		{
			color: (u, w) =>
				stone.copy(grey).lerp(pale, 0.5 + 0.5 * sin(u * 19 + w * 23)),
			pattern: surface.vein,
			glow: 0.35,
			gloss: 0.2,
		},
		9,
		12,
		// Flat faces, as if it was split.
		(d) =>
			0.72 +
			0.28 * Math.max(Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)) +
			0.12 * sin(d.x * 9 + d.y * 7) * cos(d.z * 8),
	);
	return s.build();
}

/** A dead star around the ball. It swallows the light and drags stones, dust and grass along. */
export const blackSun: MakeForm = (stage) => {
	const { clouds, streams, mark, layer } = stage;
	const light = kickLight(stage, look);
	const disc = mark(maelstrom),
		ground = mark(maelstrom),
		rays = mark(corona, { flat: false }),
		core = mark(umbra, { flat: false, additive: false });
	const rocks = swarm(layer, stage.sculpted("black sun rock", rockShape), 48, {
		tint: look.tint,
		rim: look.rim,
	});
	const place = new Matrix4(),
		angles = new Euler();

	/** The star itself: `size` is its radius in metres. */
	function star(at: Vector3, size: number, power: number, clock: number) {
		core({ at, size: size * 1.6, strength: power, age: clock });
		rays({
			at,
			size: size * 3.4,
			strength: power,
			color: look.tint,
			age: clock,
		});
		disc({
			at,
			size: size * 2.9,
			strength: power,
			color: look.tint,
			spin: -clock * 2.6,
			age: 1,
		});
		for (let k = 0; k < 6; k++)
			// Light falls in from all sides.
			streams.add(
				Array.from({ length: 20 }, (_, i) => {
					const u = i / 19,
						a = k * 1.047 + u * 4.4 - clock * 4,
						r = size * (3.6 - 2.5 * u);
					return v(
						at.x + r * cos(a),
						at.y + (1 - u) * size * 0.9 * sin(k * 2.1 + clock),
						at.z + r * sin(a),
					);
				}),
				(u) => 0.05 + 0.12 * u,
				k % 3 ? look.tint : look.hot,
				0.7 * power,
				k / 6,
			);
	}
	function rock(i: number, at: Vector3, size: number, clock: number) {
		place.makeRotationFromEuler(
			angles.set(clock * 2 + i, i * 1.7, clock * 1.4 + i * 3),
		);
		rocks.add(place.scale(new Vector3(size, size, size)).setPosition(at));
	}

	return (moment) => {
		const { act, t, clock, at, way, path } = moment;
		light.gather(moment);
		rocks.begin();
		if (act === "gather") {
			// An eclipse rises behind the player. Then it falls into the ball.
			const power = bell(t, 0.02, 0.2, 0.88, 0.98),
				fall = step(t, 0.38, 0.66) ** 1.5;
			const from = beside(at, way, -2.4, 0.9 + 1.7 * step(t, 0, 0.3)),
				to = beside(at, way, 0.5, 0.3);
			const middle = from.lerp(to, fall),
				size = 1.15 * step(t, 0, 0.3) * (1 - 0.8 * fall) + 0.05;
			star(middle, size, power, clock);
			for (let i = 0; i < 26; i++) {
				const a = i * 2.4 - clock * (1.2 + hash(i)),
					r = size * (1.7 + 1.5 * hash(i + 4)) + 0.2;
				rock(
					i,
					v(
						middle.x + r * cos(a),
						Math.max(
							0.1,
							middle.y +
								size *
									1.5 *
									(hash(i + 8) - 0.5) *
									(1 + sin(clock * 2 + i) * 0.3),
						),
						middle.z + r * sin(a),
					),
					0.9 * power,
					clock,
				);
			}
			rocks.show({ clock, form: 1, opacity: 1 });
			return;
		}
		if (act === "burst") {
			// It falls into itself first and then flies apart.
			const shrink = 1 - step(t, 0, 0.2),
				blow = Math.max(0, (t - 0.16) / 0.84);
			const middle = at.clone().setY(Math.max(1.1, at.y));
			if (shrink > 0.02) star(middle, 1.5 * shrink, shrink, clock);
			if (blow > 0) light.burst(middle, blow, 4, { fire: 0.75, count: 44 });
			for (let i = 0; i < 40; i++) {
				const a = i * 2.4,
					r =
						blow > 0
							? 5 * (1 - (1 - blow) ** 2) * (0.3 + 0.7 * hash(i))
							: 1.6 * shrink;
				rock(
					i,
					v(
						middle.x + r * cos(a),
						Math.max(
							0.12,
							middle.y + 3.4 * hash(i + 3) * blow - 5 * blow * blow,
						),
						middle.z + r * sin(a),
					),
					1.2,
					clock * 2,
				);
			}
			rocks.show({ clock, form: 1, opacity: 1 - step(t, 0.65, 1) });
			return;
		}
		if (!path) return;
		const p = path(t),
			grown = step(t, 0, 0.3),
			size = 0.45 + 0.75 * grown,
			middle = p.clone().setY(Math.max(p.y, size * 0.95));
		star(
			middle,
			size * (1 + 0.04 * sin(clock * 30)),
			1 - step(t, 0.985, 1),
			clock,
		);
		ground({
			at: middle.clone().setY(0.04),
			size: 3.6 * size,
			strength: 0.65,
			color: look.tint,
			spin: -clock * 2,
			age: 0.6,
		});
		const far = path(0).distanceTo(path(1));
		// Stones leave the ground before it, circle it and fall behind.
		for (let i = 0; i < 40; i++) {
			const f = fract(hash(i) + clock * 0.7),
				a = i * 2.4 - clock * (3 + hash(i + 1)) - f * 5,
				r = size * (1.35 + 2.1 * (1 - f)),
				lift =
					0.12 +
					(middle.y + size * 0.8 * (hash(i + 5) - 0.3)) * step(f, 0, 0.5);
			rock(
				i,
				v(
					middle.x + r * cos(a) - way.x * 1.4 * (1 - f),
					Math.max(0.1, lift),
					middle.z + r * sin(a) - way.z * 1.4 * (1 - f),
				),
				(0.6 + 0.8 * hash(i + 9)) * step(f, 0, 0.12) * (1 - step(f, 0.85, 1)),
				clock,
			);
		}
		rocks.show({ clock, form: 1, opacity: 1 });
		for (let i = 0; i < 34; i++) {
			const back = (i + hash(i) + fract(clock * 8)) * 0.24,
				s = t - back / far;
			if (s < 0) break;
			const age = back / 8.4,
				a = i * 2.4 - clock * 3;
			clouds.add(
				beside(
					path(s).setY(middle.y),
					way,
					0,
					sin(a) * size * (0.5 + 0.5 * age),
					cos(a) * size * (0.5 + 0.6 * age),
				),
				size * (0.75 - 0.3 * age),
				i % 5 ? 0x6a22d8 : 0xff9a5a,
				0.55 * (1 - age),
				{ fire: 0.6, seed: hash(i + 2), spin: a },
			);
		}
		for (let i = 0; i < 10; i++) {
			const a = i * 0.628 + clock * 2;
			clouds.add(
				v(
					middle.x + 2.2 * size * cos(a),
					0.2 + 0.2 * hash(i),
					middle.z + 2.2 * size * sin(a),
				),
				0.5 + 0.3 * hash(i + 4),
				0xb9a58a,
				0.3,
				{ seed: hash(i), spin: a },
			);
		}
		for (let k = 0; k < 8; k++) {
			const a = (k * PI) / 4 + clock * 5;
			streams.add(
				Array.from({ length: 14 }, (_, i) => {
					const s = Math.max(0, t - (i * 0.42) / far),
						q = path(s).setY(middle.y),
						r = size * (1.1 + 0.05 * i);
					return beside(q, way, 0, r * sin(a - i * 0.3), r * cos(a - i * 0.3));
				}),
				(u) => 0.12 * (1 - u) + 0.01,
				k % 4 ? look.tint : look.hot,
				0.6,
				k / 8,
			);
		}
	};
};
