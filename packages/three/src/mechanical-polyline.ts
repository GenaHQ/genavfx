import { Vector3 } from "three";
import type { MechanicalPoint } from "./mechanical-stage";

/** World-space polyline measured by arc length. Its arrays are reused when the points change. */
export class Polyline {
	/** Different, finite points. Only the first `count` are valid. */
	readonly points: Vector3[] = [];
	/** Distance of each point from the start. */
	readonly marks: number[] = [];
	/** Number of valid points. */
	count = 0;

	/** Total length. 0 for fewer than two different points. */
	get length(): number {
		return this.count > 1 ? this.marks[this.count - 1] : 0;
	}
	/**
	 * Replace the points. Repeated ones and ones that are not finite are left out.
	 * @param place Writes the world position of a point into the target.
	 */
	set(
		points: readonly MechanicalPoint[],
		reverse: boolean,
		place: (point: MechanicalPoint, target: Vector3) => Vector3,
	): void {
		this.count = 0;
		for (let i = 0; i < points.length; i++) {
			const { x, y, z } = place(
				points[reverse ? points.length - 1 - i : i],
				placed,
			);
			if (!Number.isFinite(x + y + z)) continue;
			const last = this.count ? this.points[this.count - 1] : null;
			const step = last ? Math.hypot(x - last.x, y - last.y, z - last.z) : 1;
			if (!(step > 1e-9)) continue;
			this.points[this.count] ??= new Vector3();
			this.points[this.count].set(x, y, z);
			this.marks[this.count] = last ? this.marks[this.count - 1] + step : 0;
			this.count++;
		}
	}
	/**
	 * Place at a distance, limited to the ends. At a corner the direction is the mean of both sides.
	 * Does nothing without a length.
	 */
	at(distance: number, position: Vector3, along: Vector3): void {
		const { points, marks, count } = this;
		if (count < 2) return;
		const d = Math.min(this.length, Math.max(0, distance));
		let low = 0;
		let high = count - 1;
		while (high - low > 1) {
			const middle = (low + high) >> 1;
			if (marks[middle] <= d) low = middle;
			else high = middle;
		}
		const from = points[low];
		const to = points[high];
		along.subVectors(to, from).normalize();
		position.lerpVectors(
			from,
			to,
			(d - marks[low]) / (marks[high] - marks[low]),
		);
		if (d === marks[low] && low > 0) {
			corner
				.subVectors(from, points[low - 1])
				.normalize()
				.add(along);
			// A path that turns straight back has no mean direction.
			if (corner.lengthSq() > 1e-6) along.copy(corner).normalize();
		}
	}
}
const corner = new Vector3();
const placed = new Vector3();
