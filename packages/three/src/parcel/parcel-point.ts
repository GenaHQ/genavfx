import type { Vector3 } from "three";
import { finite, type TemporalPoint } from "../temporal/temporal-effect";

/** A place or a direction in the world, in meters: `[x, y, z]` or a `Vector3`. */
export type ParcelPoint =
	| TemporalPoint
	| { readonly x: number; readonly y: number; readonly z: number };

/** Copy a point. @returns False for a missing or unusable one. Nothing changes then. */
export function readPoint(
	point: ParcelPoint | null | undefined,
	into: Vector3,
): boolean {
	if (!point) return false;
	if ("x" in point) {
		if (!Number.isFinite(point.x + point.y + point.z)) return false;
		into.set(point.x, point.y, point.z);
	} else {
		if (!finite(point)) return false;
		into.set(point[0], point[1], point[2]);
	}
	return true;
}
