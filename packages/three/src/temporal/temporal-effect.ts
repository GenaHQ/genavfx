import type { Object3D } from "three";

/** XYZ values in meters. */
export type TemporalPoint = readonly [number, number, number];
/** Detail of an effect. `off` hides it and costs no draw call. */
export type TemporalQuality = "off" | "low" | "medium" | "high";

/** Options that all temporal effects share. */
export interface TemporalEffectOptions {
	/** Defaults to `high`. */
	quality?: TemporalQuality;
	/** Fewer, slower and dimmer. Defaults to false. */
	reducedMotion?: boolean;
	/** Unsigned 32-bit seed. The same seed, time and parameters give the same picture. Defaults to 1. */
	seed?: number;
}
/** What an effect draws in the next frame. */
export interface TemporalStatistics {
	instances: number;
	drawCalls: number;
	triangles: number;
}
/** What every effect of `@genavfx/three/temporal` can do. */
export interface TemporalEffect {
	/** Add it to the scene itself, without a transform on it or its parents. */
	readonly object: Object3D;
	setQuality(quality: TemporalQuality): void;
	setReducedMotion(reduced: boolean): void;
	/** The origin of the world moved: a thing at `p` is now at `p + offset`. Nothing jumps. */
	rebase(offset: TemporalPoint): void;
	/** Forget the past, after a teleport, a seek without history or at the start of a run. */
	reset(): void;
	getStatistics(): TemporalStatistics;
	/** Leave the scene and free every GPU resource. Safe to call more than once. */
	dispose(): void;
}

const shares: Readonly<Record<TemporalQuality, number>> = {
	off: 0,
	low: 0.35,
	medium: 0.65,
	high: 1,
};
/**
 * Share of the instances that a quality draws.
 * @throws RangeError for an unknown name.
 */
export function detailOf(quality: TemporalQuality): number {
	const share = shares[quality];
	if (share === undefined) throw RangeError(`Unknown quality ${quality}`);
	return share;
}
/** Whether all three values are finite numbers. */
export const finite = (
	point: TemporalPoint | null | undefined,
): point is TemporalPoint =>
	!!point && Number.isFinite(point[0] + point[1] + point[2]);
/** Limit a share to 0–1. Not a number gives 0. */
export const share = (value: number): number =>
	value > 0 ? Math.min(1, value) : 0;
/** Check an option. */
export function above(value: number, name: string): number {
	if (!(value > 0 && Number.isFinite(value)))
		throw RangeError(`${name} must be above 0`);
	return value;
}
/** Random numbers from 0 to 1 that repeat for a seed (Mulberry32). */
export function seeded(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
