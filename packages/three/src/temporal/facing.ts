import { Vector3 } from "three";
import { finite, type TemporalPoint } from "./temporal-effect";

/** Defaults that no call has to create again. */
export const faceFront: TemporalPoint = [0, 0, 1];
export const faceBack: TemporalPoint = [0, 0, -1];
const upward: TemporalPoint = [0, 1, 0];

/** A flat place in the world: a middle, two directions across it and its normal. */
export class Facing {
	readonly center = new Vector3();
	readonly right = new Vector3(1, 0, 0);
	readonly up = new Vector3(0, 1, 0);
	readonly normal = new Vector3(0, 0, 1);

	/** @returns False for values that are not usable. Nothing changes then. */
	place(
		position: TemporalPoint,
		normal: TemporalPoint,
		up: TemporalPoint = upward,
	): boolean {
		const length = finite(normal)
			? Math.sqrt(normal[0] ** 2 + normal[1] ** 2 + normal[2] ** 2)
			: 0;
		if (!(finite(position) && length > 1e-6)) return false;
		this.center.set(position[0], position[1], position[2]);
		this.normal.set(normal[0], normal[1], normal[2]).divideScalar(length);
		this.up.set(up[0], up[1], up[2]);
		this.right.crossVectors(this.up, this.normal);
		// Any direction will do when the given one points along the normal.
		if (!(this.right.lengthSq() > 1e-8))
			this.right.crossVectors(
				this.up.set(Math.abs(this.normal.z) > 0.9 ? 1 : 0, 0, 1),
				this.normal,
			);
		this.right.normalize();
		this.up.crossVectors(this.normal, this.right);
		return true;
	}
	rebase([x, y, z]: TemporalPoint): void {
		this.center.x += x;
		this.center.y += y;
		this.center.z += z;
	}
}
