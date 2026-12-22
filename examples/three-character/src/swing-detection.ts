// Find the swings in the path of a followed point, and tell how long ago the
// latest one began. Plain arithmetic: no engine imports.
import type { Point } from "@genavfx/combat";

/** How many times a second a clip is sampled when it is scanned for swings. */
export const sampleRate = 60;

/**
 * Times, in seconds, at which a swing begins along a path sampled `rate` times
 * a second. A swing begins when the point moves faster than `speed` units a
 * second, and it ends once the point is slower than half of that. The lower
 * bound keeps one uneven stroke from counting as several swings.
 */
export function swingStarts(
	path: readonly Point[],
	rate: number,
	speed: number,
): number[] {
	const starts: number[] = [];
	let swinging = false;
	for (let i = 1; i < path.length; i++) {
		const from = path[i - 1];
		const to = path[i];
		const pace =
			Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) * rate;
		if (!swinging && pace > speed) {
			swinging = true;
			starts.push((i - 1) / rate);
		} else if (swinging && pace < speed / 2) swinging = false;
	}
	return starts;
}

/**
 * Seconds since the latest swing began, at `time` in a clip that repeats every
 * `length` seconds. Before the first swing of a pass, the last swing of the
 * pass before it counts. Undefined when that is `pass` seconds ago or more,
 * which is when an effect that lasts `pass` seconds has finished.
 */
export function sinceSwing(
	starts: readonly number[],
	time: number,
	length: number,
	pass: number,
): number | undefined {
	if (!starts.length) return undefined;
	let since = time + length - starts[starts.length - 1];
	for (const start of starts) if (start <= time) since = time - start;
	return since < pass ? since : undefined;
}
