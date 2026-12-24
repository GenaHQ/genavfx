import { Vector3 } from "three";
import { cos, fract, hash, offset, PI, sin, step } from "../ultimate-palette";
import { course } from "./course";
import {
	fieldDragon,
	hiddenDragon,
	quakingDragon,
	ramHorn,
} from "./dragon-palm-earth";
import { kitOf } from "./dragon-palm-kit";
import {
	coilingDragon,
	repentantDragon,
	soaringDragon,
	suddenDragon,
	tailSweep,
	waningDragon,
} from "./dragon-palm-lone";
import {
	abyssDragon,
	sixDragons,
	twinDragons,
	warringDragons,
} from "./dragon-palm-many";
import { hexagram, palmFlash } from "./dragon-palm-marks";
import { type Drawn, type PalmStyle, pace } from "./dragon-palm-style";
import {
	cloudDragon,
	frostDragon,
	riverDragon,
	wildGoose,
} from "./dragon-palm-weather";
import { length } from "./imperial-dragon-body";
import { fissure } from "./seal-marks";
import type { Cast, Summon, SummonStage } from "./stage";

/** In the order of the ultimates. */
const styles: readonly PalmStyle[] = [
	repentantDragon,
	soaringDragon,
	fieldDragon,
	wildGoose,
	hiddenDragon,
	riverDragon,
	coilingDragon,
	abyssDragon,
	twinDragons,
	tailSweep,
	suddenDragon,
	sixDragons,
	cloudDragon,
	waningDragon,
	warringDragons,
	frostDragon,
	ramHorn,
	quakingDragon,
];

/** Marks that every palm has. They are drawn by all of them, so the stage holds them once. */
const commons = new WeakMap<SummonStage, ReturnType<typeof commonLight>>();
function commonLight(stage: SummonStage) {
	const { mark, clouds, streams, fx } = stage;
	const seal = mark(hexagram),
		cracks = mark(fissure),
		flash = mark(palmFlash, { flat: false });

	/** The body drags sheets of light behind it, wound round it like silk. */
	function wake(
		{ t }: Cast,
		{ line, nodes, flight, form, head, start, end }: Drawn,
		order: number,
	) {
		const { hue, size } = flight;
		// Only as much of the body as has come out.
		const joint = (line.length - 1) / (length * size);
		const out = Math.min(line.length, Math.floor((head - start) * joint));
		const gone = Math.max(0, Math.ceil((head - end) * joint));
		if (out - gone < 6) return;
		const up = new Vector3(),
			side = new Vector3();
		for (let j = 0; j < 2; j++) {
			const wound = line.slice(gone, out).map((p, k) => {
				const i = k + gone;
				const a = i * 0.34 - t * 22 + j * PI + order;
				const r =
					size * (0.5 + 0.12 * sin(i * 0.5 + j)) * (1 - 0.6 * (i / out));
				up.setFromMatrixColumn(nodes[i], 1).normalize();
				side.setFromMatrixColumn(nodes[i], 2).normalize();
				return p
					.clone()
					.addScaledVector(up, r * cos(a))
					.addScaledVector(side, r * sin(a));
			});
			streams.add(
				wound,
				(u) => 0.13 * size * (1 - 0.6 * u),
				j ? hue.rim : hue.tint,
				0.5 * form,
				hash(j + order * 3),
			);
		}
	}
	/** Energy pours into the hand, which strikes out and lets the dragon go. */
	function charge({ t, dir, caster, source }: Cast, style: PalmStyle) {
		const grown = step(t, 0, 0.3);
		seal({
			at: offset(caster, 0, 0.035),
			size: 1.55,
			strength: grown * (1 - step(t, 0.6, 0.8)),
			age: step(t, 0, 0.18),
			color: style.hue.tint,
			kind: style.lines.reduce((sum, whole, j) => sum + whole * 2 ** j, 0),
		});
		const out = step(t, 0.4, 0.5);
		const at = offset(source, dir * (0.3 + 1.15 * out), 0.1 + 0.2 * out, 0.1);
		const power = step(t, 0.24, 0.38) * (1 - step(t, 0.5, 0.6));
		flash({
			at: offset(at, dir * 0.25, 0, -0.1),
			size: 1 + 2.2 * step(t, 0.41, 0.56),
			strength: 0.7 * step(t, 0.4, 0.43) * (1 - step(t, 0.46, 0.58)),
			age: step(t, 0.41, 0.58),
			color: style.hue.tint,
		});
		for (let i = 0; i < 16; i++) {
			const f = fract(hash(i + 7) + t * 3.4),
				a = i * 2.4;
			const r = 1.25 * (1 - f);
			clouds.add(
				offset(at, -dir * 0.7 * (1 - f), r * sin(a), r * cos(a)),
				0.12 + 0.12 * f,
				i % 3 ? style.hue.tint : style.hue.rim,
				0.3 * sin(f * PI) * power,
				{ fire: 0.9, seed: hash(i), spin: a },
			);
		}
		return { at, power, size: 1.05 + 1.25 * out };
	}
	function burst({ t, target, foot, dir }: Cast, { hue }: PalmStyle) {
		const after = Math.max(0, (t - 0.68) / 0.32);
		if (t < 0.665) return;
		flash({
			at: offset(target, -dir * 0.12, 0.3, 0.3),
			size: 1.75 + 1.1 * after,
			strength: 1.35,
			age: after * 1.4,
			color: hue.tint,
		});
		cracks({
			at: offset(foot, 0, 0.014),
			size: 2.1,
			strength: 0.9,
			age: after,
			color: hue.tint,
		});
		const spread = 1 - (1 - after) ** 3;
		for (let i = 0; i < 30; i++) {
			const a = i * 2.4,
				r = (0.3 + 1.2 * hash(i + 14)) * spread;
			clouds.add(
				offset(
					target,
					r * cos(a),
					r * (hash(i + 33) * 1.8 - 0.6) + 0.7 * after * after,
					r * sin(a),
				),
				(0.28 + 0.32 * hash(i + 2)) * (0.6 + 0.8 * spread),
				hue.tint,
				0.32 * (1 - step(after, 0.1, 0.55 + 0.3 * hash(i))),
				{ fire: 0.9, seed: hash(i + 71), spin: a },
			);
		}
		fx.aura(target, 0.9 + 0.8 * after, 0.5 * (1 - step(after, 0, 0.4)));
	}
	return { wake, charge, burst };
}

function dragonPalm(style: PalmStyle) {
	return (stage: SummonStage): Summon => {
		const kit = kitOf(stage);
		kit.breed(style.dragons);
		let light = commons.get(stage);
		if (!light) {
			light = commonLight(stage);
			commons.set(stage, light);
		}
		const { wake, charge, burst } = light;
		const effects = style.effects?.(stage);
		let key = "";
		let ways: { path: ReturnType<typeof course>; beats: [number, number][] }[] =
			[];

		return (cast) => {
			const { t, source, caster, target, dir, contested } = cast;
			const flights = style.flights(cast);
			const next = [...source, ...caster, ...target, dir, contested].join();
			if (next !== key) {
				key = next;
				ways = flights.map(({ points, beats }) => {
					const path = course(points);
					const last = points.length - 1;
					return {
						path,
						beats: beats.map(([time, place]) => [
							time,
							path.passes(Math.min(place, last)) + Math.max(0, place - last),
						]),
					};
				});
			}
			const drawn = flights.map((flight, i): Drawn => {
				const { path, beats } = ways[i];
				const { size: full, hue, from, through } = flight;
				const [born, gone] = flight.seen ?? [0.02, 0.95];
				const size = full * (flight.grow?.(t) ?? 1);
				const hit = path.passes(flight.hit);
				const stop = hit - 0.75 * size;
				const until =
					contested || !through
						? path.passes(flight.until ?? flight.hit)
						: undefined;
				let head = pace(beats, t);
				if (contested) head = Math.min(head, Math.max(stop, 0));
				const leave = contested
					? step(t, 0.68, 0.76)
					: step(t, gone - 0.12, gone);
				const form = step(t, born, born + 0.12) * (1 - leave);
				const near = step(head, hit - 3.4, hit - 1.2);
				const swim = kit.fly(i, cast, {
					path,
					head,
					size,
					hue,
					form,
					from: from === undefined ? undefined : path.passes(from),
					until,
					bend: flight.bend,
					// It opens its jaws as it nears the enemy and closes them on contact.
					gape:
						0.14 +
						0.42 * step(t, 0.24, 0.34) * (1 - step(t, 0.38, 0.44)) +
						0.8 * near * (1 - step(head, hit - 0.5, hit + 0.4)),
					strike: near * (1 - step(head, hit + 0.6, hit + 2.4)),
					spirit:
						(flight.spirit ?? 0.26) +
						0.5 * (1 - step(t, born, born + 0.2)) +
						0.4 * step(t, gone - 0.2, gone),
					heat: 0.4 * near,
					flash: 0.3 * step(t, 0.66, 0.68) * (1 - step(t, 0.68, 0.76)),
				});
				const result = {
					...swim,
					flight,
					head,
					start: from === undefined ? 0 : path.passes(from),
					end: until ?? Number.POSITIVE_INFINITY,
					hit,
					form,
				};
				wake(cast, result, i);
				return result;
			});
			const { at, power, size } = charge(cast, style);
			kit.push(cast, at, size, power, style.hue);
			effects?.(cast, drawn);
			if (!cast.miss) burst(cast, style);
		};
	};
}

export const dragonPalms = styles.map(dragonPalm);
