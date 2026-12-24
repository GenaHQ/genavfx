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

const sky = 0x6fc0ff,
	white = 0xeaf6ff,
	violet = 0x9c8bff;

/** Sword light: the array on the ground, the wheel, the river and the cut. */
export function swordLight({ mark, clouds, streams, fx }: SummonStage) {
	const seal = mark(bagua),
		cut = mark(claws, { flat: false }),
		cracks = mark(fissure);

	function array(cast: Cast, center: Vector3) {
		const { t, caster, dir } = cast;
		const live = step(t, 0, 0.12) * (1 - step(t, 0.6, 0.78));
		seal({
			at: offset(caster, 0, 0.014),
			size: 2.75,
			strength: live,
			age: step(t, 0, 0.15),
			color: sky,
		});
		// Beams follow the swords out of the ground.
		const birth = step(t, 0.02, 0.07) * (1 - step(t, 0.18, 0.28));
		for (let k = 0; k < 24; k++) {
			const p = orbit(caster, k * 2.4, 0.55 + 1.9 * hash(k + 517), 0.02);
			const high = (1.2 + 2.6 * hash(k)) * step(t, 0.02, 0.14);
			streams.add(
				Array.from({ length: 5 }, (_, i) => offset(p, 0, (i / 4) * high)),
				() => 0.06,
				k % 3 ? sky : white,
				0.8 * birth,
				k / 24,
			);
		}
		const wheel = step(t, 0.18, 0.34) * (1 - step(t, 0.5, 0.62));
		for (const [k, r] of [0.72, 1.36, 1.92, 2.48, 3.08].entries()) {
			const open = r * (0.4 + 0.6 * step(t, 0.18, 0.36));
			streams.add(
				Array.from({ length: 65 }, (_, i) => {
					const a = (i / 64) * PI * 2;
					return offset(
						center,
						-dir * 0.72 * open * sin(a),
						open * cos(a),
						0.69 * open * sin(a),
					);
				}),
				() => (k === 4 ? 0.085 : 0.045),
				k % 2 ? violet : sky,
				0.85 * wheel,
				k,
			);
		}
		for (let i = 0; i < 26; i++) {
			const f = fract(hash(i) + t * 1.3);
			clouds.add(
				orbit(caster, i * 2.4 + f, 0.9 + 1.5 * hash(i + 3), 0.12 + 0.6 * f),
				0.4 + 0.35 * hash(i + 2),
				i % 3 ? 0x8fbce8 : white,
				0.3 * sin(f * PI) * live,
				{ seed: hash(i), stretch: 0.6 },
			);
		}
	}
	/** Ropes of light wind round the river of swords. */
	function river({ t, caster, target: goal, dir }: Cast, center: Vector3) {
		const flow = step(t, 0.47, 0.55) * (1 - step(t, 0.76, 0.86));
		if (flow <= 0) return;
		const gate = offset(caster, dir * 0.75, 2.35, -0.1);
		const head = step(t, 0.46, 0.67);
		for (let k = 0; k < 12; k++) {
			const line = Array.from({ length: 32 }, (_, i) => {
				const g = (i / 31) * head;
				const n = 1 - g;
				const r =
					(0.22 + 0.4 * hash(k)) * sin(PI * Math.min(1, g * 1.1)) + 0.04;
				const a = k * 0.5236 + g * 9 - t * 34;
				const p = center
					.clone()
					.multiplyScalar(n * n)
					.addScaledVector(gate, 2 * n * g)
					.addScaledVector(goal, g * g);
				return offset(p, 0, r * cos(a), r * sin(a));
			});
			streams.add(
				line,
				(u) => 0.03 + 0.08 * u,
				[sky, white, violet][k % 3],
				0.42 * flow,
				k / 12,
			);
		}
		for (let i = 0; i < 40; i++) {
			const g = fract(hash(i) + t * 6);
			const n = 1 - g;
			const p = center
				.clone()
				.multiplyScalar(n * n)
				.addScaledVector(gate, 2 * n * g)
				.addScaledVector(goal, g * g);
			p.y += 0.9 * (hash(i + 4) - 0.5);
			p.z += 0.9 * (hash(i + 6) - 0.5);
			const s = 0.03 * flow * sin(PI * g);
			fx.segment(p, offset(p, -dir * 9 * s, 0), s * 0.5, i % 2 ? white : sky);
		}
	}
	/** The great sword drags a cone of torn air. */
	function edge(
		{ t }: Cast,
		{ at, heading, long }: { at: Vector3; heading: Vector3; long: number },
	) {
		const fly = step(t, 0.47, 0.55) * (1 - step(t, 0.68, 0.74));
		if (fly <= 0) return;
		const tip = at.clone().addScaledVector(heading, long * 0.76);
		for (let k = 0; k < 10; k++) {
			const a = k * 0.628 + t * 20;
			streams.add(
				Array.from({ length: 14 }, (_, i) => {
					const u = i / 13;
					const r = 0.03 + 0.55 * u ** 0.8;
					return tip
						.clone()
						.addScaledVector(heading, -u * 3.1)
						.add(offset(tip, 0, r * cos(a + u), r * sin(a + u)).sub(tip));
				}),
				(u) => 0.08 * (1 - 0.6 * u),
				k % 2 ? white : sky,
				0.9 * fly,
				k / 10,
			);
		}
	}
	function impact({ t, target: goal, foot, dir }: Cast) {
		const after = Math.max(0, (t - 0.68) / 0.32);
		const spread = 1 - (1 - after) ** 3;
		cut({
			at: offset(goal, 0, 0.1, 0.4),
			size: 2.1,
			strength: 0.55,
			age: after,
			spin: dir * -0.5,
			color: sky,
		});
		cracks({
			at: offset(foot, 0, 0.012),
			size: 3,
			strength: 1,
			age: after * 0.9,
			color: sky,
		});
		for (let k = 0; k < 3; k++) {
			const age = Math.max(0, after * 1.3 - 0.12 * k);
			if (age <= 0 || age >= 1) continue;
			const r = (3.6 - 0.6 * k) * (1 - (1 - age) ** 2.5);
			streams.add(
				Array.from({ length: 57 }, (_, i) =>
					orbit(foot, (i / 56) * PI * 2, r, 0.1 + 0.2 * k),
				),
				() => 0.24 * (1 - age) + 0.015,
				k ? sky : white,
				1 - age,
				k,
			);
		}
		// Straight cuts flash across the enemy while the river pours in.
		for (let k = 0; k < 18; k++) {
			const born = 0.675 + 0.0095 * k;
			const f = (t - born) / 0.045;
			if (f <= 0 || f >= 1) continue;
			const a = hash(k + 3) * PI;
			const long = 1.5 + 1.2 * hash(k + 9);
			const way = new Array(6).fill(0).map((_, i) => {
				const u = (i / 5 - 0.5) * 2 * long * Math.min(1, f * 3);
				return offset(
					goal,
					u * cos(a),
					u * sin(a) * 0.8 + 0.1,
					0.5 * (hash(k) - 0.3),
				);
			});
			streams.add(
				way,
				() => 0.085 * (1 - f),
				k % 3 ? white : violet,
				1.3 * (1 - f),
				k,
			);
		}
		for (let i = 0; i < 40; i++) {
			const a = i * 2.4;
			clouds.add(
				orbit(
					foot,
					a,
					(0.6 + 2.2 * hash(i)) * spread,
					0.16 + 0.6 * hash(i + 4) * spread,
				),
				(0.34 + 0.34 * hash(i + 2)) * (0.6 + 0.8 * spread),
				i % 3 ? 0x86b2de : white,
				0.34 * (1 - step(after, 0.2, 0.8)),
				{ seed: hash(i + 31), stretch: 0.75 },
			);
		}
		for (let i = 0; i < 70; i++) {
			const a = i * 2.4;
			const r = (0.4 + 2.6 * hash(i + 3)) * spread;
			const p = offset(
				goal,
				r * cos(a),
				r * sin(a) * 0.8 - 1.5 * after * after,
				1.2 * (hash(i + 5) - 0.5) * spread,
			);
			const s = (0.1 + 0.2 * hash(i + 8)) * (1 - after);
			fx.segment(
				p,
				offset(p, s * cos(a), s * sin(a)),
				0.02 * (1 - after),
				i % 3 ? white : sky,
			);
		}
	}
	return (
		cast: Cast,
		center: Vector3,
		great: { at: Vector3; heading: Vector3; long: number },
	) => {
		array(cast, center);
		river(cast, center);
		edge(cast, great);
		if (!cast.miss && !cast.contested && cast.t >= 0.675) impact(cast);
	};
}
