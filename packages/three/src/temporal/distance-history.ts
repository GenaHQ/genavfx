import type { TemporalPoint } from "./temporal-effect";

/**
 * Places that a body passed, one per `spacing` meters of its way. The number and the places depend on the way alone,
 * not on the frame rate. Memory is fixed: the oldest place makes room for the newest.
 */
export class DistanceHistory {
	/** Samples that fit. */
	readonly capacity: number;
	private readonly points: Float64Array;
	/** Number of the newest sample. The first one is 0 and lies at distance 0. */
	private newest = -1;
	private oldest = 0;
	private way = 0;
	private readonly head: [number, number, number] = [0, 0, 0];

	/**
	 * @param spacing Meters between two samples.
	 * @param length Meters of way that are kept.
	 */
	constructor(
		readonly spacing: number,
		length: number,
	) {
		this.capacity = Math.ceil(length / spacing) + 2;
		this.points = new Float64Array(this.capacity * 3);
	}
	/** Meters since the last reset. */
	get travel(): number {
		return this.way;
	}
	/** Whether a first place is known. */
	get started(): boolean {
		return this.newest >= 0;
	}
	/** Number of the newest sample, -1 without any. A sample `n` lies `n * spacing` along the way. */
	get last(): number {
		return this.newest;
	}
	/** Number of the oldest kept sample. */
	get first(): number {
		return this.oldest;
	}
	/** Forget everything. */
	reset(): void {
		this.newest = -1;
		this.oldest = 0;
		this.way = 0;
	}
	/** Go straight to a place and leave samples on the way. */
	moveTo(point: TemporalPoint): void {
		const { head } = this;
		if (this.newest < 0) {
			for (let i = 0; i < 3; i++) head[i] = point[i];
			this.push(head[0], head[1], head[2]);
			return;
		}
		const x = point[0] - head[0];
		const y = point[1] - head[1];
		const z = point[2] - head[2];
		const length = Math.sqrt(x * x + y * y + z * z);
		if (!(length > 1e-9)) return;
		const end = this.way + length;
		// Only the last samples of a long step can survive.
		const last = Math.floor(end / this.spacing + 1e-9);
		this.newest = Math.max(this.newest, last - this.capacity);
		this.oldest = Math.min(this.oldest, this.newest + 1);
		while (this.newest < last) {
			const t = ((this.newest + 1) * this.spacing - this.way) / length;
			this.push(head[0] + x * t, head[1] + y * t, head[2] + z * t);
		}
		for (let i = 0; i < 3; i++) head[i] = point[i];
		this.way = end;
	}
	/**
	 * Go back along the way, as far as it is kept. What lay after it is forgotten.
	 * @returns False when the way is no longer known there. Nothing changes then.
	 */
	rewind(travel: number): boolean {
		if (!(travel >= this.oldest * this.spacing && travel <= this.way))
			return false;
		this.at(travel, this.head);
		this.way = travel;
		this.newest = Math.floor(travel / this.spacing + 1e-9);
		return true;
	}
	/** Shift all places. */
	rebase([x, y, z]: TemporalPoint): void {
		const { points, head } = this;
		for (let i = 0; i < points.length; i += 3) {
			points[i] += x;
			points[i + 1] += y;
			points[i + 2] += z;
		}
		head[0] += x;
		head[1] += y;
		head[2] += z;
	}
	/** Place at a distance along the way, limited to what is kept. */
	at(
		travel: number,
		target: [number, number, number],
	): [number, number, number] {
		const { spacing, points, newest, capacity, head } = this;
		const number = Math.max(this.oldest, travel / spacing);
		const low = Math.min(newest, Math.floor(number));
		const start = low * spacing;
		// Between the newest sample and the body the way ends at the body.
		const length = low === newest ? this.way - start : spacing;
		const t =
			length > 1e-9 ? Math.min(1, (number * spacing - start) / length) : 0;
		const a = (low % capacity) * 3;
		const b = ((low + 1) % capacity) * 3;
		for (let i = 0; i < 3; i++) {
			const from = points[a + i];
			const to = low === newest ? head[i] : points[b + i];
			target[i] = from + (to - from) * t;
		}
		return target;
	}
	private push(x: number, y: number, z: number) {
		this.newest++;
		const i = (this.newest % this.capacity) * 3;
		this.points[i] = x;
		this.points[i + 1] = y;
		this.points[i + 2] = z;
		if (this.newest - this.oldest >= this.capacity)
			this.oldest = this.newest - this.capacity + 1;
	}
}
