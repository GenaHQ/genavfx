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
import { fissure } from "./seal-marks";
import {
	blackHole,
	maelstrom,
	shockShell,
	sixfold,
} from "./six-realms-wheel-marks";
import { realms } from "./six-realms-wheel-worlds";
import type { Cast, SummonStage } from "./stage";

/** A world in one frame. */
export interface Realm {
	/** Middle of its black hole. */
	eye: Vector3;
	/** Size of the quad that shows the hole. */
	size: number;
	strength: number;
}

const violet = 0x9a6bff,
	pale = 0xe9dcff;
const tau = PI * 2;

/** Where the six worlds meet. Two rival forms stop at the point between them. */
export const heartOf = ({ target, dir, contested }: Cast) =>
	contested ? offset(target, -dir * 1.15, 0, 0) : target;

/** The holes, the seal below the wheel, everything they swallow and the burst. */
export function wheelLight({ mark, clouds, streams, fx }: SummonStage) {
	const seal = mark(sixfold),
		cracks = mark(fissure),
		swirl = mark(maelstrom),
		shell = mark(shockShell, { flat: false }),
		echo = mark(shockShell, { flat: false });
	const eyes = realms.map(() =>
		mark(blackHole, { flat: false, additive: false }),
	);
	const heart = mark(blackHole, { flat: false, additive: false });

	/** Dust, light and splinters fall into a hole along spirals. */
	function feed({ t }: Cast, i: number, { eye, size, strength }: Realm) {
		if (strength < 0.05) return;
		const { tint } = realms[i];
		for (let k = 0; k < 13; k++) {
			const seed = hash(k + i * 17);
			const f = fract(seed + t * (2.4 + seed));
			const r = size * (1.25 * (1 - f) + 0.2);
			const a = k * 2.4 + 5 * f * f + t * 4;
			const flat = 0.24 * (1 - f) * (seed - 0.3);
			const p = offset(eye, r * cos(a), r * flat, r * sin(a) * 0.8);
			const b = a + 0.16 + 0.24 * f;
			const q = offset(
				eye,
				r * 0.94 * cos(b),
				r * 0.94 * flat,
				r * 0.94 * sin(b) * 0.8,
			);
			const live = strength * sin(f * PI);
			if (k % 4 === 0) fx.segment(p, q, 0.018 * size, 0x3a3240, live);
			else fx.glow(p, q, 0.042 * size, k % 3 ? tint : pale, 1.5 * live);
		}
		clouds.add(eye, size * 1.5, tint, 0.1 * strength, {
			seed: hash(i),
			spin: t * 3 + i,
			fire: 0.6,
		});
	}

	/** The circle under the wheel, with mist that rises where the worlds come up. */
	function gate({ t, caster, dir }: Cast, charge: number) {
		const at = offset(caster, -dir * 0.5, 0.04, -0.9);
		const live = charge * (1 - step(t, 0.5, 0.66));
		seal({
			at,
			size: 2.7,
			strength: live,
			age: step(t, 0, 0.22),
			color: violet,
		});
		for (let i = 0; i < 26; i++) {
			const f = fract(hash(i + 40) + t * 1.9);
			clouds.add(
				orbit(at, (i % 6) * (PI / 3) + 0.3 * hash(i) + f, 1.9, 0.1 + 1.1 * f),
				0.24 + 0.3 * f,
				violet,
				0.11 * sin(f * PI) * live,
				{ seed: hash(i), fire: 0.5, stretch: 1.3 },
			);
		}
	}

	/** Bands of light that the worlds leave on their way, and that they pour into the heart. */
	function wake(
		cast: Cast,
		trail: (i: number, t: number) => Vector3,
		power: number,
		hunger: number,
	) {
		const { t } = cast;
		const target = heartOf(cast);
		for (const [i, { tint }] of realms.entries()) {
			if (power > 0.01) {
				const line = Array.from({ length: 22 }, (_, k) =>
					trail(i, t - (21 - k) * 0.0042),
				);
				for (let n = 0; n < 2; n++)
					streams.add(
						line.map((p) => offset(p, 0, n * 0.12 - 0.05, n * 0.05)),
						(u) => (n ? 0.07 : 0.2) * u,
						n ? pale : tint,
						(n ? 0.5 : 0.85) * power,
						i / 6 + n * 0.3,
					);
			}
			if (hunger > 0.01) {
				const from = trail(i, t);
				streams.add(
					Array.from({ length: 20 }, (_, k) => {
						const u = k / 19;
						const a = 2.6 * u * u;
						const x = (from.x - target.x) * (1 - u),
							y = (from.y - target.y) * (1 - u),
							z = (from.z - target.z) * (1 - u);
						return offset(
							target,
							x * cos(a) - z * sin(a),
							y,
							x * sin(a) + z * cos(a),
						);
					}),
					(u) => 0.11 * (1 - 0.6 * u),
					tint,
					0.9 * hunger,
					i / 6,
				);
			}
		}
	}

	/** All that was swallowed comes out again, in the six colours. */
	function burst({ t, target, foot }: Cast) {
		const after = Math.max(0, (t - 0.68) / 0.32);
		const spread = 1 - (1 - after) ** 3;
		shell({
			at: target,
			size: 3.5,
			strength: 0.75,
			age: Math.min(1, after * 1.35),
			color: violet,
		});
		echo({
			at: target,
			size: 2.3,
			strength: 0.5,
			age: Math.max(0, Math.min(1, after * 1.35 - 0.12)),
			color: 0xffd9a0,
		});
		swirl({ at: offset(foot, 0, 0.015), size: 3, strength: 0.85, age: after });
		cracks({
			at: offset(foot, 0, 0.012),
			size: 2.7,
			strength: 0.9,
			age: after,
			color: violet,
		});
		const cool = 1 - step(after, 0.25, 0.85);
		for (let i = 0; i < 12; i++) {
			const { tint } = realms[i % 6];
			const lift = (hash(i + 3) - 0.32) * 1.5;
			streams.add(
				Array.from({ length: 22 }, (_, k) => {
					const u = k / 21;
					const r = (0.55 + 2.7 * u) * spread;
					const a = (i * tau) / 12 + 1.9 * u - 1.2 * after;
					const x = r * cos(a);
					return offset(
						target,
						x,
						Math.max(foot.y - target.y + 0.05, r * lift * (1 - 0.3 * u)),
						r * sin(a),
					);
				}),
				(u) => 0.15 * Math.sin(PI * Math.min(1, 0.12 + u)) * (1 - 0.6 * after),
				tint,
				0.8 * cool,
				i / 12,
			);
		}
		for (let i = 0; i < 30; i++) {
			const a = i * 2.4;
			const r = (0.9 + 1.4 * hash(i + 14)) * spread;
			const x = r * cos(a);
			clouds.add(
				offset(
					target,
					x,
					r * (hash(i + 33) * 1.8 - 0.7) + 0.5 * after * after,
					r * sin(a),
				),
				(0.3 + 0.4 * hash(i + 2)) * (0.7 + spread),
				realms[i % 6].tint,
				0.15 * (1 - step(after, 0.1, 0.55 + 0.35 * hash(i))),
				{ fire: i % 4 ? 0.9 : 0, seed: hash(i + 71), spin: a },
			);
		}
	}

	return (
		cast: Cast,
		worlds: readonly Realm[],
		trail: (i: number, t: number) => Vector3,
	) => {
		const { t, miss, contested } = cast;
		const target = heartOf(cast);
		gate(cast, step(t, 0, 0.12));
		for (const [i, world] of worlds.entries()) {
			eyes[i]({
				at: world.eye,
				size: world.size,
				strength: world.strength,
				age: hash(i + 2),
				spin: 0.5 * sin(i * 2.1) + 0.12 * sin(t * 11 + i),
				color: realms[i].tint,
			});
			feed(cast, i, world);
		}
		const flight = step(t, 0.43, 0.5) * (1 - step(t, 0.64, 0.68));
		wake(cast, trail, flight, step(t, 0.52, 0.6) * (1 - step(t, 0.655, 0.675)));
		// The six become one, which closes round the enemy and falls in on itself.
		const grown = step(t, 0.52, 0.664);
		const shut = 1 - step(t, 0.672, 0.7);
		heart({
			// Its near side covers the enemy.
			at: offset(target, 0, 0, 1.15),
			size:
				(contested ? 0.6 : 1) *
				(0.35 + 2.15 * grown ** 1.6) *
				(0.25 + 0.75 * shut),
			strength: step(t, 0.52, 0.56) * step(shut, 0, 0.25),
			age: 0.61,
			spin: -0.24,
			color: violet,
			kind: 1,
		});
		if (!miss && !contested && t >= 0.68) burst(cast);
	};
}
