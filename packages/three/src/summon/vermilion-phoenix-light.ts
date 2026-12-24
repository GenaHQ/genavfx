import type { Vector3 } from "three";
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
import { bagua, fissure } from "./seal-marks";
import type { Cast, SummonStage } from "./stage";
import type { phoenixRig } from "./vermilion-phoenix-body";

const flame = 0xff5312,
	gold = 0xffb52e;
type Bird = ReturnType<typeof phoenixRig>;

/** Fire of the phoenix: a nest to rise from, burning wings and a ring of flame on contact. */
export function phoenixLight({ mark, clouds, streams, fx }: SummonStage) {
	const seal = mark(bagua),
		cracks = mark(fissure);

	/** Flames lick back from the edge of both wings and along the train. */
	function burn({ t, dir }: Cast, bird: Bird, power: number) {
		const dive = step(t, 0.43, 0.54) * (1 - step(t, 0.74, 0.86));
		const edge = (side: 1 | -1, u: number): Vector3 => {
			const name = side > 0 ? "R" : "L";
			// Tips of the flight feathers in the resting shape.
			if (u < 0.35)
				return bird.locate(
					`shoulder${name}`,
					-0.62,
					0.14,
					side * (0.2 + 1.9 * u),
				);
			if (u < 0.68)
				return bird.locate(
					`elbow${name}`,
					-0.92,
					0.16,
					side * (0.88 + 2.7 * (u - 0.35)),
				);
			const a = (u - 0.68) / 0.32;
			return bird.locate(
				`wrist${name}`,
				-1.25 + 1.2 * a * a,
				0.16,
				side * (1.95 + 1.75 * a),
			);
		};
		for (const side of [1, -1] as const) {
			for (let i = 0; i < 34; i++) {
				const f = fract(hash(i + side) + t * 6.5);
				const p = edge(side, hash(i * 3 + 1));
				clouds.add(
					offset(p, -dir * f * (0.25 + 0.95 * dive), 0.4 * f * (1 - dive)),
					(0.2 + 0.17 * hash(i)) * (1.1 - 0.5 * f),
					i % 3 ? flame : gold,
					0.5 * (1 - f) * power,
					{ fire: 1, seed: hash(i + 7), spin: i, stretch: 1.25 },
				);
			}
			for (let k = 0; k < 3; k++) {
				const start = edge(side, 0.5 + 0.24 * k);
				const stream = Array.from({ length: 22 }, (_, i) => {
					const u = i / 21;
					return offset(
						start,
						-dir * u * (0.8 + 2.3 * dive),
						0.16 * sin(u * 7 - t * 34 + k * 2) * u + u * u * 0.75 * (1 - dive),
						0.14 * cos(u * 6 - t * 27 + k) * u,
					);
				});
				streams.add(
					stream,
					(u) => 0.14 * (1 - u),
					k ? flame : gold,
					0.85 * power,
					k / 3,
				);
			}
		}
		for (let i = 0; i < 5; i++) {
			const z = (i - 2) * 0.5;
			const line = (["rump", "tail1", "tail2", "tail3", "tail4"] as const).map(
				(name, j) => bird.locate(name, -0.6 - j * 1.05, 0.08, z * j * 0.28),
			);
			streams.add(
				line,
				(u) => 0.2 * u + 0.05,
				i % 2 ? gold : flame,
				0.5 * power,
				i,
			);
		}
	}
	/** A nest of fire under the rising bird. */
	function nest({ t, dir, caster }: Cast, charge: number) {
		const at = offset(caster, -dir * 1.45, 0.05, -1.15);
		const live = charge * (1 - step(t, 0.44, 0.66));
		seal({
			at,
			size: 1.85,
			strength: charge * (1 - step(t, 0.56, 0.74)),
			age: step(t, 0, 0.16),
			color: 0xff6a28,
		});
		for (let i = 0; i < 46; i++) {
			const f = fract(hash(i + 60) + t * 3.1);
			clouds.add(
				orbit(at, i * 2.4 + f * 1.6, 1.15 * (1 - 0.55 * f), 0.1 + 2.1 * f * f),
				0.3 + 0.24 * hash(i) - 0.16 * f,
				i % 4 ? flame : gold,
				0.4 * sin(f * PI) * live,
				{ fire: 1, seed: hash(i), stretch: 1.5 },
			);
		}
		for (let k = 0; k < 4; k++) {
			const spiral = Array.from({ length: 30 }, (_, i) => {
				const u = i / 29;
				return orbit(at, u * 5.2 + k * 1.57 + t * 13, 1.1 - 0.5 * u, u * 3.1);
			});
			streams.add(
				spiral,
				(u) => 0.12 * (1 - u * 0.6),
				k % 2 ? gold : flame,
				live * 0.8,
				k,
			);
		}
	}
	/** Wings of fire open from the point of contact. */
	function burst({ t, target: goal, foot }: Cast) {
		const after = Math.max(0, (t - 0.68) / 0.32);
		const spread = 1 - (1 - after) ** 3;
		cracks({
			at: offset(foot, 0, 0.012),
			size: 2.5,
			strength: 1,
			age: after,
			color: flame,
		});
		for (let i = 0; i < 58; i++) {
			const ring = i % 2;
			const a = i * 2.4;
			const r = (ring ? 2.3 : 0.9 + 0.6 * hash(i)) * spread;
			clouds.add(
				ring
					? orbit(foot, a, r, 0.16 + 0.5 * after * hash(i + 3))
					: offset(
							goal,
							r * cos(a),
							r * sin(a) * 0.9,
							0.5 * r * (hash(i) - 0.5),
						),
				(0.3 + 0.3 * hash(i + 2)) * (0.6 + 0.7 * spread),
				i % 5 ? flame : gold,
				0.42 * (1 - step(after, 0.14, 0.62 + 0.3 * hash(i))),
				{ fire: 1, seed: hash(i + 71), spin: ring ? 0 : a, stretch: 1.3 },
			);
		}
		// Embers drift up like shed feathers.
		for (let i = 0; i < 60; i++) {
			const a = i * 2.4;
			const p = orbit(
				goal,
				a + after * 2,
				(0.4 + 1.9 * hash(i)) * spread,
				(hash(i + 5) - 0.4) * 1.5 * spread + after * 1.1 * hash(i + 9),
			);
			fx.glow(
				p,
				offset(p, 0.05 * cos(a), 0.15 + 0.1 * hash(i), 0.05 * sin(a)),
				0.045,
				i % 3 ? gold : 0xfff0c8,
				(1 - after) * (0.6 + 0.6 * sin(after * 30 + i)),
			);
		}
	}
	return (cast: Cast, bird: Bird) => {
		const { t } = cast;
		const charge = step(t, 0, 0.26);
		nest(cast, charge);
		burn(cast, bird, step(t, 0.1, 0.28) * (1 - step(t, 0.82, 0.96)));
		if (!cast.miss && t >= 0.67) burst(cast);
	};
}
