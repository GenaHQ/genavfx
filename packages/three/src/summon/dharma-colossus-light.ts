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
import type { colossusRig } from "./dharma-colossus-body";
import { bagua, fissure, glory, palmPrint } from "./seal-marks";
import type { Cast, SummonStage } from "./stage";

const gold = 0xffb630,
	pale = 0xffefbe,
	rose = 0xff8fa0,
	ember = 0xff7a1e;
type Rig = ReturnType<typeof colossusRig>;

/** Glory behind the deity, incense and falling petals, then the wake of the palm. */
export function colossusLight({ mark, clouds, streams, fx }: SummonStage) {
	const seal = mark(bagua),
		rays = mark(glory, { flat: false }),
		brand = mark(palmPrint, { flat: false }),
		cracks = mark(fissure);

	function shrine({ t }: Cast, deity: Rig, at: Vector3) {
		const live = step(t, 0, 0.16) * (1 - step(t, 0.82, 0.96));
		seal({
			at: offset(at, 0, 0.012),
			size: 2.7,
			strength: live,
			age: step(t, 0, 0.17),
			color: gold,
		});
		const heart = deity.locate("chest", -0.9, 3.6, 0);
		rays({
			at: heart,
			size: 5.2,
			strength: 0.62 * step(t, 0.12, 0.34) * (1 - step(t, 0.8, 0.94)),
			age: step(t, 0.12, 0.4),
			color: gold,
		});
		for (let i = 0; i < 44; i++) {
			const f = fract(hash(i + 60) + t * 1.1);
			clouds.add(
				orbit(at, i * 2.4 + 0.6 * f, 1.15 + 0.85 * hash(i + 4), 0.1 + 0.5 * f),
				0.48 + 0.42 * hash(i + 2),
				i % 5 === 0 ? rose : i % 2 ? 0xffd9a0 : pale,
				0.36 * sin(f * PI) * live,
				{ seed: hash(i), stretch: 0.6 },
			);
		}
		// Petals of light rain round the deity.
		for (let i = 0; i < 60; i++) {
			const f = fract(hash(i + 7) + t * 0.95);
			const p = orbit(
				at,
				i * 2.4 + 1.2 * f,
				0.7 + 2.3 * hash(i + 1),
				5 * (1 - f),
			);
			const s = 0.055 * live * sin(f * PI);
			const a = t * 22 + i;
			fx.segment(
				p,
				offset(p, 1.7 * s * cos(a), 0.7 * s, 1.7 * s * sin(a)),
				s * 0.7,
				i % 3 ? rose : gold,
			);
		}
	}
	/** Breath gathers in the drawn hand. */
	function gather({ t }: Cast, deity: Rig) {
		const power = step(t, 0.28, 0.4) * (1 - step(t, 0.43, 0.46));
		if (power <= 0) return;
		const core = deity.locate("wristR", 1.5, 3.68, 0.6);
		for (let k = 0; k < 9; k++) {
			const line = Array.from({ length: 22 }, (_, i) => {
				const u = i / 21;
				const a = k * 0.698 + u * 5 + t * 26;
				const r = 1.35 * (1 - u) * power + 0.04;
				return offset(core, r * cos(a) * 0.8, r * sin(a), r * cos(a * 1.3 + k));
			});
			streams.add(
				line,
				(u) => 0.03 + 0.07 * u,
				k % 3 ? gold : pale,
				power,
				k / 9,
			);
		}
		clouds.add(core, 0.5 * power, pale, 0.8 * power, { fire: 1, seed: 0.3 });
	}
	/** Rings and torn air trail the great palm. */
	function wake({ t, dir }: Cast, palm: Vector3, live: number) {
		if (live <= 0.01) return;
		for (let k = 0; k < 6; k++) {
			const f = fract(k / 6 + t * 6);
			const back = 0.25 + 2.6 * f;
			const r = 0.55 + 0.75 * f;
			streams.add(
				Array.from({ length: 41 }, (_, i) => {
					const a = (i / 40) * PI * 2;
					return offset(palm, -dir * back, r * cos(a), r * sin(a));
				}),
				() => 0.09 * (1 - f) + 0.012,
				k % 2 ? gold : pale,
				0.95 * live * sin(PI * f),
				k,
			);
		}
		for (let k = 0; k < 14; k++) {
			const a = k * 2.4;
			const r = 0.25 + 0.75 * hash(k);
			const long = 1.4 + 2.4 * hash(k + 5);
			streams.add(
				Array.from({ length: 16 }, (_, i) => {
					const u = i / 15;
					const turn = a + u * 1.6 + t * 12;
					return offset(
						palm,
						-dir * (0.1 + u * long),
						r * (1 - 0.4 * u) * cos(turn),
						r * (1 - 0.4 * u) * sin(turn),
					);
				}),
				(u) => 0.07 * (1 - 0.7 * u),
				k % 3 ? gold : ember,
				0.85 * live,
				k / 14,
			);
		}
		for (let i = 0; i < 16; i++) {
			const f = fract(hash(i) + t * 5);
			clouds.add(
				offset(
					palm,
					-dir * (0.3 + 2.1 * f),
					0.7 * (hash(i + 2) - 0.5),
					0.7 * (hash(i + 4) - 0.5),
				),
				0.32 + 0.3 * hash(i + 6),
				ember,
				0.4 * live * (1 - f),
				{ fire: 1, seed: hash(i + 8) },
			);
		}
	}
	function impact({ t, target: goal, foot, dir }: Cast) {
		const after = Math.max(0, (t - 0.68) / 0.32);
		const spread = 1 - (1 - after) ** 3;
		brand({
			at: offset(goal, dir * 0.1, 0.1, 0.5),
			size: 1.2 + 1.1 * spread,
			strength: 0.55 * (1 - step(after, 0.2, 0.75)),
			age: 0.1 + after * 0.7,
			color: gold,
		});
		cracks({
			at: offset(foot, 0, 0.012),
			size: 2.8,
			strength: 1,
			age: after,
			color: ember,
		});
		// Rings of pressure burst through the enemy and out behind.
		for (let k = 0; k < 5; k++) {
			const age = Math.max(0, after * 1.5 - 0.1 * k);
			if (age <= 0 || age >= 1) continue;
			const r = (0.5 + 2.1 * (1 - (1 - age) ** 2.4)) * (1 - 0.1 * k);
			streams.add(
				Array.from({ length: 57 }, (_, i) => {
					const a = (i / 56) * PI * 2;
					return offset(
						goal,
						dir * (0.1 + 0.62 * k * age),
						Math.max(-goal.y + foot.y + 0.03, r * cos(a)),
						r * sin(a),
					);
				}),
				() => 0.3 * (1 - age) + 0.015,
				k % 2 ? gold : pale,
				1.05 * (1 - age),
				k,
			);
		}
		for (let i = 0; i < 64; i++) {
			const a = i * 2.4;
			const r = (0.5 + 1.8 * hash(i)) * spread;
			const p = orbit(foot, a, r, 0.18 + 1.4 * hash(i + 4) * spread);
			p.x += dir * 1.3 * spread * hash(i + 6);
			clouds.add(
				p,
				(0.34 + 0.4 * hash(i + 2)) * (0.6 + 0.8 * spread),
				i % 3 ? 0xd79a50 : pale,
				0.4 * (1 - step(after, 0.15, 0.75)),
				{ seed: hash(i + 31), fire: i % 5 ? 0 : 0.8, stretch: 0.85 },
			);
		}
		for (let i = 0; i < 80; i++) {
			const a = i * 2.4;
			const r = (0.4 + 2.2 * hash(i + 3)) * spread;
			const p = offset(
				goal,
				dir * (0.2 + 3.2 * hash(i + 5)) * spread,
				r * cos(a) - 1.4 * after * after,
				r * sin(a),
			);
			const s = (0.08 + 0.2 * hash(i + 8)) * (1 - after);
			fx.segment(
				p,
				offset(p, dir * s, s * 0.3 * cos(a)),
				s * 0.22,
				i % 4 ? gold : 0xffffff,
			);
			if (i % 2) fx.glow(p, offset(p, dir * s, 0), s * 0.4, ember, 0.7);
		}
	}
	return (
		cast: Cast,
		deity: Rig,
		at: Vector3,
		palm: { at: Vector3; live: number },
	) => {
		shrine(cast, deity, at);
		gather(cast, deity);
		wake(cast, palm.at, palm.live);
		if (!cast.miss && cast.t >= 0.68) impact(cast);
	};
}
