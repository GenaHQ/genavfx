import type { Vector3 } from "three";
import { cos, offset, sin } from "../ultimate-palette";
import type { Hue } from "./dragon-palm-kit";
import type { DragonSwim } from "./dragon-swim";
import type { Cast, SummonStage } from "./stage";

/** The way of one dragon through a palm. */
export interface Flight {
	hue: Hue;
	/** World size of one unit of the resting shape. A dragon is about 13 units long. */
	size: number;
	points: readonly Vector3[];
	/** Index in `points` of the point of contact. */
	hit: number;
	/**
	 * Times and the place of the head at each: an index in `points`, with fractions between two of
	 * them. Past the last point the rest is a distance.
	 */
	beats: readonly (readonly [time: number, place: number])[];
	/** The body leaves a gate here. */
	from?: number;
	/** The body vanishes here. At the point of contact unless the flight goes `through`. */
	until?: number;
	through?: boolean;
	/** Times when the body condenses and when it has gone. */
	seen?: readonly [number, number];
	/** Changes the size over time. */
	grow?: (t: number) => number;
	bend?: (u: number, p: Vector3) => void;
	spirit?: number;
}
/** A dragon as it was drawn in this frame. */
export interface Drawn {
	line: DragonSwim["line"];
	nodes: DragonSwim["nodes"];
	flight: Flight;
	/** Distances from the start of the way: the head, the two gates and the point of contact. */
	head: number;
	start: number;
	end: number;
	hit: number;
	form: number;
}
export interface PalmStyle {
	/** Six lines from the bottom up, 1 for a whole line. The seal under the caster shows them. */
	lines: readonly [number, number, number, number, number, number];
	hue: Hue;
	dragons: number;
	flights: (cast: Cast) => Flight[];
	/** Everything that only this palm has. */
	effects?: (stage: SummonStage) => (cast: Cast, drawn: Drawn[]) => void;
}

/** Points relative to the caster's feet and to the point of contact. +X is the way of the attack. */
export function places({ caster, target, dir }: Cast) {
	return {
		c: (x: number, y: number, z = 0) => offset(caster, dir * x, y, z),
		t: (x: number, y: number, z = 0) => offset(target, dir * x, y, z),
	};
}

/** Up out of the ground and round the caster into the open hand. The hand is point 8. */
export function gather(cast: Cast, side = 1): Vector3[] {
	const { c } = places(cast);
	return [
		c(-0.9, -1.2, 0.35 * side),
		c(-0.35, 0.1, 0.98 * side),
		c(0.72, 0.5, 0.66 * side),
		c(0.78, 0.92, -0.46 * side),
		c(-0.22, 1.25, -0.94 * side),
		c(-0.96, 1.6, 0.02 * side),
		c(-0.34, 1.95, 0.76 * side),
		c(0.36, 1.8, 0.42 * side),
		cast.source.clone(),
	];
}
export const palm = 8;

/** Points of a screw from `a` to `b`. `wide` is its radius along the way. */
export function screw(
	a: Vector3,
	b: Vector3,
	count: number,
	turns: number,
	phase: number,
	wide: (u: number) => number,
) {
	return Array.from({ length: count }, (_, i) => {
		const u = (i + 1) / (count + 1),
			w = phase + turns * u * Math.PI * 2;
		const p = a.clone().lerp(b, u);
		p.y += wide(u) * sin(w);
		p.z += wide(u) * cos(w);
		return p;
	});
}

/**
 * Value at `t` of a curve through the beats. It rests where the direction changes and never
 * overshoots, so a dragon can pause, draw back and charge again.
 */
export function pace(
	beats: readonly (readonly [number, number])[],
	t: number,
): number {
	const last = beats.length - 1;
	if (t <= beats[0][0]) return beats[0][1];
	if (t >= beats[last][0]) return beats[last][1];
	let i = 0;
	while (beats[i + 1][0] < t) i++;
	const slope = (k: number) =>
		(beats[k + 1][1] - beats[k][1]) / (beats[k + 1][0] - beats[k][0]);
	const lean = (k: number) => {
		if (k === 0) return slope(0);
		if (k === last) return slope(last - 1);
		const [a, b] = [slope(k - 1), slope(k)];
		return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
	};
	const [t0, y0] = beats[i],
		[t1, y1] = beats[i + 1];
	const h = t1 - t0,
		u = (t - t0) / h;
	const [u2, u3] = [u * u, u * u * u];
	return (
		(2 * u3 - 3 * u2 + 1) * y0 +
		(u3 - 2 * u2 + u) * h * lean(i) +
		(3 * u2 - 2 * u3) * y1 +
		(u3 - u2) * h * lean(i + 1)
	);
}
