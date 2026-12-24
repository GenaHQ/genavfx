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
import { bagua, claws, fissure } from "./seal-marks";
import type { Cast, SummonStage } from "./stage";
import type { tigerRig } from "./white-tiger-body";

const ice = 0x7cc6ff,
	snow = 0xe8f6ff,
	steel = 0xb9d2ee;

/** Moonlight, wind and steel round the tiger, and the marks its claws leave in the air. */
export function tigerLight({ mark, clouds, streams, fx }: SummonStage) {
	const seal = mark(bagua),
		cracks = mark(fissure);
	const rake = mark(claws, { flat: false }),
		cross = mark(claws, { flat: false });

	/** Mist rises from the circle and gathers into the body. */
	function gather({ t, dir, caster }: Cast, charge: number) {
		const den = offset(caster, -dir * 0.95, 0.05, -1.1);
		seal({
			at: den,
			size: 2.15,
			strength: charge * (1 - step(t, 0.52, 0.7)),
			age: step(t, 0, 0.16),
			color: ice,
		});
		const live = charge * (1 - step(t, 0.42, 0.6));
		for (let i = 0; i < 34; i++) {
			const f = fract(hash(i + 60) + t * 1.7);
			clouds.add(
				orbit(den, i * 2.4 + f, 1.9 * (1 - 0.4 * f), 0.12 + 0.75 * f * hash(i)),
				0.42 + 0.35 * hash(i + 2),
				i % 3 ? 0x9cc9ee : snow,
				0.34 * sin(f * PI) * live,
				{ seed: hash(i), stretch: 0.6 },
			);
		}
	}
	/** Rings of sound leave the open mouth. */
	function roar({ t, dir }: Cast, tiger: ReturnType<typeof tigerRig>) {
		const mouth = tiger.locate("head", 1.74, 1.4, 0);
		for (let k = 0; k < 4; k++) {
			const f = (t - 0.215 - k * 0.032) / 0.11;
			if (f <= 0 || f >= 1) continue;
			const ring = Array.from({ length: 41 }, (_, i) => {
				const a = (i / 40) * PI * 2;
				const r = 0.12 + 1.15 * f;
				return offset(
					mouth,
					dir * (0.1 + 1.25 * f),
					r * cos(a) * 0.95 + 0.22 * f,
					r * sin(a),
				);
			});
			streams.add(
				ring,
				() => 0.13 * (1 - f) + 0.03,
				k % 2 ? snow : ice,
				1.1 * (1 - f),
				k,
			);
		}
	}
	/** Wind and splinters of steel race alongside the jump. */
	function rush({ t, dir }: Cast, at: Vector3) {
		const fly = step(t, 0.42, 0.5) * (1 - step(t, 0.67, 0.78));
		if (fly <= 0) return;
		for (let k = 0; k < 16; k++) {
			const [y, z] = [0.35 + 2.3 * hash(k + 3), (hash(k + 8) - 0.5) * 2.5];
			const long = 1.7 + 2.2 * hash(k);
			const slide = fract(hash(k + 21) + t * 5);
			const line = Array.from({ length: 14 }, (_, i) => {
				const u = i / 13;
				return offset(
					at,
					dir * (1.6 - slide * 1.3 - u * long),
					y + 0.1 * sin(u * 5 + k + t * 20),
					z + 0.1 * cos(u * 4 + k),
				);
			});
			streams.add(
				line,
				(u) => 0.055 * (1 - u * 0.6),
				k % 3 ? ice : snow,
				fly * sin(PI * slide) * 0.95,
				k / 16,
			);
		}
		for (let i = 0; i < 44; i++) {
			const f = fract(hash(i) + t * 4.2);
			const p = offset(
				at,
				dir * (1.5 - 4.4 * f),
				0.25 + 2.5 * hash(i + 5),
				(hash(i + 6) - 0.5) * 2.7,
			);
			const s = sin(PI * f) * fly;
			fx.segment(
				p,
				offset(p, -dir * (0.1 + 0.22 * hash(i)), 0.03),
				0.018 * s,
				steel,
			);
		}
	}
	function strike({ t, target: goal, foot, dir }: Cast) {
		const after = Math.max(0, (t - 0.68) / 0.32);
		const first = Math.max(0, (t - 0.655) / 0.3),
			second = Math.max(0, (t - 0.675) / 0.3);
		rake({
			at: offset(goal, 0, 0.1, 0.35),
			size: 1.95,
			strength: first > 0 ? 1 : 0,
			age: Math.min(1, first),
			spin: dir * -0.72,
			color: ice,
		});
		cross({
			at: offset(goal, 0, 0.1, 0.4),
			size: 1.75,
			strength: second > 0 ? 0.85 : 0,
			age: Math.min(1, second),
			spin: PI + dir * 0.72,
			color: snow,
		});
		cracks({
			at: offset(foot, 0, 0.012),
			size: 2.3,
			strength: 0.9,
			age: after,
			color: ice,
		});
		const spread = 1 - (1 - after) ** 3;
		for (let i = 0; i < 44; i++) {
			const a = i * 2.4;
			const r = (0.7 + 2 * hash(i)) * spread;
			clouds.add(
				orbit(foot, a, r, 0.18 + 0.55 * hash(i + 4) * spread),
				(0.35 + 0.35 * hash(i + 2)) * (0.6 + 0.8 * spread),
				i % 3 ? 0xa9cdec : snow,
				0.42 * (1 - step(after, 0.15, 0.75)),
				{ seed: hash(i + 31), stretch: 0.7 },
			);
		}
		// Slivers of steel are torn out along both cuts.
		for (let i = 0; i < 70; i++) {
			const side = i % 2 ? 1 : -1;
			const a = side * 0.72 * dir + (hash(i) - 0.5) * 0.9;
			const reach =
				(0.4 + 2.5 * hash(i + 3)) * spread * (hash(i + 8) > 0.5 ? 1 : -1);
			const p = offset(
				goal,
				reach * cos(a),
				reach * sin(a) + 0.2 - 1.7 * after * after,
				(hash(i + 5) - 0.5) * 1.4 * spread + 0.3,
			);
			const long = 0.1 + 0.25 * hash(i + 9);
			const q = offset(p, long * cos(a + after * 6), long * sin(a + after * 6));
			fx.segment(p, q, 0.024 * (1 - after), i % 3 ? steel : 0xffffff);
			fx.glow(p, q, 0.06 * (1 - after), ice, 0.8);
		}
	}
	return (cast: Cast, tiger: ReturnType<typeof tigerRig>, at: Vector3) => {
		const { t } = cast;
		gather(cast, step(t, 0, 0.26));
		roar(cast, tiger);
		rush(cast, at);
		if (!cast.miss && t >= 0.655) strike(cast);
	};
}
