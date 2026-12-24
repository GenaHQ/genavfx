import { type Matrix4, Vector3 } from "three";
import {
	cos,
	fract,
	hash,
	offset,
	orbit,
	sin,
	step,
} from "../ultimate-palette";
import { bagua, fissure } from "./seal-marks";
import type { Cast, SummonStage } from "./stage";

const gold = 0xffc23d,
	ember = 0xff5a14;

/** Everything about the dragon that is not its body: the seal, the pearl, clouds and fire. */
export function dragonLight({ mark, clouds, streams, fx }: SummonStage) {
	const seal = mark(bagua),
		cracks = mark(fissure);

	/** The flaming pearl leads the dragon and bursts on the target. */
	function pearl(t: number, at: Vector3, power: number) {
		if (power <= 0) return;
		fx.aura(at, 0.34 + 0.06 * sin(t * 50), power);
		for (let i = 0; i < 12; i++) {
			const f = fract(hash(i) + t * 5);
			const a = i * 2.4;
			clouds.add(
				offset(at, 0.1 * cos(a) * f, 0.05 + 0.34 * f, 0.1 * sin(a) * f),
				0.17 * (1 - f * 0.6) * power,
				ember,
				0.85 * (1 - f),
				{ fire: 1, seed: hash(i + 5), spin: i },
			);
		}
	}
	/** Streams of light wind round the body. */
	function wind(
		t: number,
		line: readonly Vector3[],
		nodes: readonly Matrix4[],
		turn: number,
		power: number,
	) {
		for (let k = 0; k < 3; k++) {
			const wound = line.slice(0, 30).map((p, i) => {
				const a = i * 0.52 - t * 24 + (k * turn) / 3;
				const r = 0.42 + 0.16 * sin(i * 0.7 + k);
				const up = new Vector3().setFromMatrixColumn(nodes[i], 1).normalize();
				const side = new Vector3().setFromMatrixColumn(nodes[i], 2).normalize();
				return p
					.clone()
					.addScaledVector(up, r * cos(a))
					.addScaledVector(side, r * sin(a));
			});
			streams.add(
				wound,
				(u) => 0.115 * (1 - 0.5 * u),
				k ? gold : ember,
				0.62 * power,
				k / 3,
			);
		}
	}
	/** Propitious clouds gather round the coils and tear away in the dive. */
	function drift(cast: Cast, line: readonly Vector3[], power: number) {
		for (let i = 0; i < 40; i++) {
			const p = line[(i * 5) % line.length];
			if (p.y < 0.1) continue;
			const f = fract(hash(i) + cast.t * 1.5);
			clouds.add(
				offset(
					p,
					(hash(i + 8) - 0.5) * 0.9 - cast.dir * f * 0.4,
					(hash(i + 9) - 0.6) * 0.5,
					(hash(i + 10) - 0.5) * 0.9 - 0.2,
				),
				(0.32 + 0.4 * hash(i + 3)) * power * (0.6 + f * 0.7),
				i % 3 ? 0xffb35c : 0xfff0d8,
				0.36 * sin(f * Math.PI) * power,
				{ seed: hash(i + 20), stretch: 0.62, spin: 0.4 * (hash(i) - 0.5) },
			);
		}
	}
	/** The pearl bursts in a ball of fire that rolls upwards. */
	function burst({ target, foot }: Cast, after: number) {
		cracks({
			at: offset(foot, 0, 0.012),
			size: 2.35,
			strength: 1,
			age: after,
			color: ember,
		});
		const spread = 1 - (1 - after) ** 3;
		for (let i = 0; i < 46; i++) {
			const a = i * 2.4;
			const r = (0.35 + 1.25 * hash(i + 14)) * spread;
			const rise = r * (hash(i + 33) * 2 - 0.7) * 0.8 + after * after * 0.9;
			clouds.add(
				offset(target, r * cos(a), rise, r * sin(a)),
				(0.34 + 0.4 * hash(i + 2)) * (0.6 + spread * 0.8),
				i % 4 ? ember : gold,
				0.62 * (1 - step(after, 0.12, 0.6 + 0.3 * hash(i))),
				{ fire: 1, seed: hash(i + 71), spin: a },
			);
		}
	}
	return (
		cast: Cast,
		line: readonly Vector3[],
		nodes: readonly Matrix4[],
		mouth: Vector3,
		turn: number,
	) => {
		const { t, dir, caster } = cast;
		const charge = step(t, 0, 0.3);
		const power = charge * (1 - step(t, 0.86, 1));
		pearl(t, mouth, charge * (1 - step(t, 0.68, 0.7)));
		wind(t, line, nodes, turn, power);
		drift(cast, line, power);
		const gate = offset(caster, -dir * 1.4, 0.05, -1.45);
		seal({
			at: gate,
			size: 1.75,
			strength: charge * (1 - step(t, 0.6, 0.78)),
			age: step(t, 0, 0.16),
			color: 0xffa02a,
		});
		for (let i = 0; i < 16; i++) {
			const f = fract(hash(i + 60) + t * 2.6);
			clouds.add(
				orbit(gate, i * 2.4, 0.5 + 0.75 * f, 0.12 + 0.85 * f),
				0.28 + 0.3 * f,
				ember,
				0.7 * sin(f * Math.PI) * charge * (1 - step(t, 0.4, 0.56)),
				{ fire: 1, seed: hash(i), stretch: 1.3 },
			);
		}
		if (!cast.miss && t >= 0.67) burst(cast, Math.max(0, (t - 0.68) / 0.32));
	};
}
