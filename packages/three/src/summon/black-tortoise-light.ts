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
import type { tortoiseRig } from "./black-tortoise-body";
import { bagua, fissure, tortoiseWave } from "./seal-marks";
import type { Cast, SummonStage } from "./stage";

const jade = 0x2ce0ab,
	foam = 0xd9fff3,
	deep = 0x0f7f86,
	stone = 0x3a4a48;

/** A foot of the beast, on the ground when `y` is 0. */
interface Tread {
	at: Vector3;
	x: number;
	y: number;
	front: boolean;
}

/** Dark water and broken stone: the ground opens, then waves run out from the stamp. */
export function tortoiseLight({ mark, clouds, streams, fx }: SummonStage) {
	const seal = mark(bagua),
		wound = mark(fissure),
		wave = mark(tortoiseWave),
		echo = mark(tortoiseWave),
		cracks = mark(fissure);

	/** The ground breaks open where the shell comes up. */
	function emerge({ t }: Cast, at: Vector3) {
		const open = step(t, 0, 0.1);
		const settle = 1 - step(t, 0.5, 0.68);
		seal({
			at: offset(at, 0, 0.014),
			size: 2.75,
			strength: open * settle,
			age: step(t, 0, 0.17),
			color: jade,
		});
		wound({
			at: offset(at, 0, 0.022),
			size: 2.5,
			strength: open * settle,
			age: 0.03 + 0.5 * step(t, 0.02, 0.45),
			color: 0x2affc4,
		});
		const burst = step(t, 0.05, 0.12) * (1 - step(t, 0.3, 0.42));
		if (burst <= 0) return;
		// Slabs of stone fly up and tumble back.
		for (let i = 0; i < 56; i++) {
			const f = fract((t - 0.05) / 0.3 + 0.35 * hash(i));
			const r = 0.9 + 1.5 * hash(i + 3) * (0.4 + f);
			const y = 4.6 * f * (1 - f) * (0.35 + 0.65 * hash(i + 7));
			const p = orbit(at, i * 2.4, r, y);
			const s = (0.07 + 0.13 * hash(i + 11)) * burst;
			const a = i + f * 7;
			fx.segment(
				p,
				offset(p, s * cos(a), s * sin(a), s * 0.5),
				s * 0.6,
				i % 4 ? stone : jade,
			);
		}
		for (let i = 0; i < 40; i++) {
			const f = fract(hash(i + 60) + t * 3.4);
			clouds.add(
				orbit(at, i * 2.4, 1.2 + 1.1 * f, 0.12 + 1.25 * f * hash(i + 2)),
				0.4 + 0.42 * f,
				i % 3 ? 0x5f8f8a : foam,
				0.42 * sin(f * PI) * burst,
				{ seed: hash(i), stretch: 0.8 },
			);
		}
	}
	/** Dust and a ripple of light round every foot that stands on the ground. */
	function steps({ t }: Cast, feet: readonly Tread[]) {
		const going = step(t, 0.24, 0.27) * (1 - step(t, 0.45, 0.5));
		const again = step(t, 0.77, 0.79) * (1 - step(t, 0.86, 0.92));
		const strength = Math.max(going, again);
		if (strength <= 0) return;
		for (const [k, { at, x, y }] of feet.entries()) {
			// Just after it came down, a foot is far ahead of its place at rest.
			const fresh = (1 - step(y, 0, 0.06)) * step(x, -0.1, 0.16);
			const ground = offset(at, 0, 0.05 - at.y);
			for (let i = 0; i < 9; i++) {
				const spread = 0.34 + 0.55 * (1 - step(x, -0.12, 0.17)) * hash(i + k);
				clouds.add(
					orbit(ground, i * 0.7 + k, spread, 0.05 + 0.16 * hash(i + 4 * k)),
					0.24 + 0.2 * hash(i + 9 * k),
					i % 3 ? 0x6d8f88 : foam,
					0.36 * strength * (0.25 + 0.75 * fresh),
					{ seed: hash(i + 31 * k), stretch: 0.6 },
				);
			}
			const ring = Array.from({ length: 25 }, (_, i) =>
				orbit(ground, (i / 24) * PI * 2, 0.36 + 0.4 * (0.2 - x), 0),
			);
			streams.add(ring, () => 0.07, jade, 0.9 * strength * fresh, k);
		}
	}
	/** Water circles the raised shell before the stamp. */
	function gather({ t }: Cast, beast: ReturnType<typeof tortoiseRig>) {
		const power = step(t, 0.38, 0.54) * (1 - step(t, 0.64, 0.69));
		if (power <= 0) return;
		const heart = beast.locate("shell", 0, 1.2, 0);
		for (let k = 0; k < 6; k++) {
			const line = Array.from({ length: 30 }, (_, i) => {
				const u = i / 29;
				const a = (k * PI) / 3 + u * 3.4 + t * 19;
				return orbit(
					heart,
					a,
					1.75 + 0.35 * sin(u * 6 + k) - 0.45 * power * u,
					-0.95 + 0.42 * k * 0.8 + 0.3 * sin(a * 2),
				);
			});
			streams.add(
				line,
				(u) => 0.15 * sin(PI * u),
				k % 2 ? jade : 0x57c6ff,
				0.75 * power,
				k / 6,
			);
		}
	}
	/** The stamp: rings of hexagons, a crown of water and falling stone. */
	function stamp({ t, foot }: Cast) {
		const after = Math.max(0, (t - 0.68) / 0.32);
		const spread = 1 - (1 - after) ** 3;
		wave({
			at: offset(foot, 0, 0.02),
			size: 4.3,
			strength: 1.15,
			age: after,
			color: jade,
		});
		echo({
			at: offset(foot, 0, 0.03),
			size: 2.9,
			strength: after > 0.14 ? 0.9 : 0,
			age: Math.max(0, (after - 0.14) / 0.86),
			color: 0x57c6ff,
		});
		cracks({
			at: offset(foot, 0, 0.012),
			size: 2.9,
			strength: 1,
			age: after,
			color: jade,
		});
		for (let k = 0; k < 3; k++) {
			const age = Math.max(0, after - k * 0.09) / (1 - k * 0.09);
			if (age <= 0) continue;
			const r = (3.7 - k * 0.7) * (1 - (1 - age) ** 2.4);
			// A wall of water rides on every ring.
			const crest = 1.15 * sin(PI * Math.min(1, age * 1.7)) * (1 - 0.25 * k);
			for (const y of [0.15, 0.55, 0.95]) {
				const ring = Array.from({ length: 57 }, (_, i) => {
					const a = (i / 56) * PI * 2;
					return orbit(
						foot,
						a,
						r + 0.07 * sin(a * 9 + t * 40),
						Math.max(0.03, crest * y + 0.09 * sin(a * 13 - t * 50 + k)),
					);
				});
				streams.add(
					ring,
					() => 0.24 * crest * (1.1 - y * 0.6) + 0.02,
					y > 0.8 ? foam : k % 2 ? 0x3aa6e8 : jade,
					0.8 * (1 - step(age, 0.35, 0.95)),
					k + y,
				);
			}
		}
		for (let i = 0; i < 60; i++) {
			const a = i * 2.4;
			const r = (0.8 + 2.7 * hash(i)) * spread;
			clouds.add(
				orbit(foot, a, r, 0.15 + (0.35 + 0.95 * hash(i + 4)) * sin(PI * after)),
				(0.36 + 0.36 * hash(i + 2)) * (0.6 + 0.7 * spread),
				i % 3 ? deep : foam,
				0.4 * (1 - step(after, 0.2, 0.8)),
				{ seed: hash(i + 31), stretch: 0.85 },
			);
		}
		// Hexagonal shards of the ground are thrown up.
		for (let i = 0; i < 74; i++) {
			const a = i * 2.4;
			const r = (0.5 + 2.6 * hash(i + 3)) * (0.25 + 0.75 * spread);
			const y = (1.4 + 4.4 * hash(i + 5)) * after * (1 - after * 1.2);
			if (y < 0) continue;
			const p = orbit(foot, a, r, y);
			const s = (0.06 + 0.16 * hash(i + 8)) * (1 - step(after, 0.6, 0.95));
			const b = i + after * 9;
			fx.segment(
				p,
				offset(p, s * cos(b), s * sin(b), s * 0.4),
				s * 0.55,
				i % 5 ? stone : jade,
			);
		}
	}
	return (
		cast: Cast,
		beast: ReturnType<typeof tortoiseRig>,
		den: Vector3,
		feet: readonly Tread[],
	) => {
		emerge(cast, den);
		steps(cast, feet);
		gather(cast, beast);
		if (!cast.miss && cast.t >= 0.675) stamp(cast);
	};
}
