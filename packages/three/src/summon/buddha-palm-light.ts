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
import type { palmRig } from "./buddha-palm-body";
import { bagua, fissure, palmPrint } from "./seal-marks";
import type { Cast, SummonStage } from "./stage";

const gold = 0xffb630,
	pale = 0xffecb4,
	ember = 0xff7a1e,
	stone = 0x5a5046;

/** A gate of golden cloud in the sky, the weight of the falling hand and its print. */
export function palmLight({ mark, clouds, streams, fx }: SummonStage) {
	const gate = mark(bagua),
		aim = mark(bagua),
		print = mark(palmPrint),
		cracks = mark(fissure);

	/** Light climbs from the caster and opens the gate above the enemy. */
	function open({ t, source, foot, dir }: Cast) {
		const rise = step(t, 0.02, 0.22);
		const close = 1 - step(t, 0.56, 0.74);
		const sky = offset(foot, -dir * 0.7, 5.35);
		gate({
			at: sky,
			size: 3.1,
			strength: 0.85 * rise * close,
			age: step(t, 0.06, 0.26),
			color: gold,
		});
		aim({
			at: offset(foot, 0, 0.014),
			size: 1.95,
			strength: 0.9 * step(t, 0.24, 0.4) * (1 - step(t, 0.66, 0.7)),
			age: step(t, 0.24, 0.42),
			color: ember,
		});
		for (let i = 0; i < 74; i++) {
			const a = i * 2.4 + t * (1.6 + hash(i));
			const r = 1.55 + 1.65 * hash(i + 5);
			const f = 0.55 + 0.45 * sin(t * 9 + i);
			clouds.add(
				orbit(
					sky,
					a,
					r * (1.35 - 0.35 * rise),
					0.05 + 0.55 * (hash(i + 9) - 0.4),
				),
				0.62 + 0.5 * hash(i + 2),
				i % 4 === 0 ? pale : i % 3 ? 0xe0913a : 0xffc765,
				0.4 * rise * close * (0.7 + 0.3 * f),
				{ seed: hash(i), stretch: 0.62, fire: i % 6 ? 0 : 0.5 },
			);
		}
		// Prayers wind upwards from the casting hand.
		const call = step(t, 0.03, 0.12) * (1 - step(t, 0.36, 0.46));
		if (call > 0)
			for (let k = 0; k < 5; k++) {
				const line = Array.from({ length: 30 }, (_, i) => {
					const u = i / 29;
					const reach = Math.min(1, u * (0.3 + rise));
					const a = k * 1.2566 + reach * 6 + t * 16;
					const wide = 0.55 * sin(PI * reach) + 0.05;
					return offset(
						source.clone().lerp(sky, reach),
						wide * cos(a),
						0.9 * sin(PI * reach),
						wide * sin(a),
					);
				});
				streams.add(
					line,
					(u) => 0.075 * (1 - 0.5 * u),
					k % 2 ? gold : pale,
					call,
					k,
				);
			}
		// Shafts of light mark where the hand will land.
		const shaft = step(t, 0.24, 0.4) * (1 - step(t, 0.6, 0.68));
		for (let k = 0; k < 12; k++) {
			const p = orbit(
				foot,
				k * 0.5236 + t * 1.4,
				1.62 + 0.16 * sin(k * 5),
				0.02,
			);
			streams.add(
				Array.from({ length: 5 }, (_, i) => offset(p, 0, (i / 4) * 5.2, 0)),
				() => 0.085,
				k % 3 ? gold : pale,
				0.42 * shaft * (0.7 + 0.3 * sin(t * 40 + k * 2)),
				k / 12,
			);
		}
	}
	/** The arm reaches out of the clouds. They hide where it ends. */
	function shoulder({ t }: Cast, hand: ReturnType<typeof palmRig>) {
		const live = step(t, 0.14, 0.3) * (1 - step(t, 0.7, 0.8));
		if (live <= 0) return;
		for (let i = 0; i < 26; i++) {
			const p = hand.locate(
				"wrist",
				-1.12 - 0.4 * hash(i),
				0.34 * (hash(i + 3) - 0.5),
				0.5 * (hash(i + 5) - 0.5),
			);
			p.x += 0.12 * sin(t * 15 + i);
			clouds.add(
				p,
				0.55 + 0.5 * hash(i + 2),
				i % 3 ? 0xffc765 : pale,
				0.62 * live,
				{ seed: hash(i + 70), stretch: 0.8, fire: i % 5 ? 0 : 0.5 },
			);
		}
	}
	/** Air is squeezed out below the palm and torn along behind it. */
	function weight({ t, foot, dir }: Cast, at: Vector3) {
		const fall = step(t, 0.45, 0.56) * (1 - step(t, 0.68, 0.72));
		if (fall <= 0) return;
		const core = offset(at, dir * 1.1, -0.42);
		for (let k = 0; k < 4; k++) {
			const f = fract(k / 4 + t * 7);
			const y = core.y - f * Math.max(0, core.y - foot.y) * 0.75;
			const r = 1.35 + 0.95 * f;
			streams.add(
				Array.from({ length: 45 }, (_, i) => {
					const p = orbit(core, (i / 44) * PI * 2, r, 0);
					p.y = y + 0.06 * sin((i / 44) * PI * 8 + t * 60);
					return p;
				}),
				() => 0.12 * sin(PI * f) + 0.012,
				k % 2 ? gold : pale,
				fall * sin(PI * f),
				k,
			);
		}
		for (let k = 0; k < 26; k++) {
			const p = orbit(core, k * 2.4, 0.5 + 1.35 * hash(k + 2), 0);
			const long = 1.4 + 2.6 * hash(k + 6);
			const y = 0.55 + 0.9 * hash(k);
			streams.add(
				Array.from({ length: 6 }, (_, i) => offset(p, 0, y + (i / 5) * long)),
				(u) => 0.05 * (1 - 0.7 * u),
				k % 3 ? gold : 0xffffff,
				0.8 * fall,
				k / 26,
			);
		}
	}
	function impact({ t, foot, dir }: Cast) {
		const after = Math.max(0, (t - 0.685) / 0.315);
		const spread = 1 - (1 - after) ** 3;
		print({
			at: offset(foot, dir * 0.5, 0.03),
			size: 2.65,
			strength: 1.5,
			age: after * 0.6,
			spin: (-dir * PI) / 2,
			color: gold,
		});
		cracks({
			at: offset(foot, 0, 0.014),
			size: 3.5,
			strength: 1,
			age: after,
			color: ember,
		});
		for (let k = 0; k < 3; k++) {
			const age = Math.max(0, after - 0.08 * k) / (1 - 0.08 * k);
			if (age <= 0) continue;
			const r = (4.1 - 0.6 * k) * (1 - (1 - age) ** 2.6);
			streams.add(
				Array.from({ length: 65 }, (_, i) =>
					orbit(foot, (i / 64) * PI * 2, r, 0.12 + 0.24 * k * (1 - age)),
				),
				() => 0.34 * (1 - age) + 0.02,
				k ? gold : pale,
				1.05 * (1 - age),
				k,
			);
		}
		for (let i = 0; i < 90; i++) {
			const a = i * 2.4;
			const r = 1.1 + (1.1 + 2.3 * hash(i)) * spread;
			clouds.add(
				orbit(
					foot,
					a,
					r,
					0.16 + (0.3 + 1.05 * hash(i + 4)) * sin(PI * after) * 0.9,
				),
				(0.42 + 0.42 * hash(i + 2)) * (0.6 + 0.75 * spread),
				i % 3 ? 0xc78a4c : pale,
				0.42 * (1 - step(after, 0.16, 0.8)),
				{ seed: hash(i + 31), stretch: 0.8, fire: i % 7 ? 0 : 0.7 },
			);
		}
		for (let i = 0; i < 80; i++) {
			const a = i * 2.4;
			const r = 1.2 + (0.4 + 2.5 * hash(i + 3)) * spread;
			const y = (1.8 + 5 * hash(i + 5)) * after * (1 - after * 1.25);
			if (y < 0) continue;
			const p = orbit(foot, a, r, y);
			const s = (0.06 + 0.17 * hash(i + 8)) * (1 - step(after, 0.6, 0.95));
			const b = i + after * 9;
			fx.segment(
				p,
				offset(p, s * cos(b), s * sin(b), s * 0.4),
				s * 0.6,
				i % 4 ? stone : gold,
			);
		}
	}
	/** Petals of light drift where the hand breaks up. */
	function petals({ t, foot }: Cast, hand: ReturnType<typeof palmRig>) {
		const live = step(t, 0.7, 0.75) * (1 - step(t, 0.88, 1));
		if (live <= 0) return;
		for (let i = 0; i < 90; i++) {
			const p = hand.locate(
				"palm",
				-0.5 + 1.45 * hash(i),
				0.06,
				0.44 * (hash(i + 7) - 0.5),
			);
			const f = step(t, 0.7 + 0.06 * hash(i + 1), 1);
			p.y = Math.max(foot.y + 0.1, p.y) + 1.7 * f * (0.4 + hash(i + 3));
			p.x += 0.35 * sin(t * 24 + i);
			const s = 0.05 * live * (0.5 + hash(i + 4));
			fx.glow(p, offset(p, s * 2, s), s, i % 3 ? gold : pale, 0.9);
		}
	}
	return (cast: Cast, hand: ReturnType<typeof palmRig>, at: Vector3) => {
		open(cast);
		shoulder(cast, hand);
		weight(cast, at);
		if (!cast.miss && !cast.contested && cast.t >= 0.685) impact(cast);
		petals(cast, hand);
	};
}
