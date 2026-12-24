import {
	Box3,
	BufferAttribute,
	BufferGeometry,
	DynamicDrawUsage,
	InterleavedBuffer,
	InterleavedBufferAttribute,
	Sphere,
	Vector3,
} from "three";

/** End of an open stroke. */
export type StrokeCap = "round" | "butt" | "square";
/** Corner between two pieces of a stroke. */
export type StrokeJoin = "round" | "bevel" | "miter";

/** Any object with coordinates. `z` defaults to 0. */
export interface StrokePoint {
	x: number;
	y: number;
	z?: number;
}

/** Shape of a `StrokeGeometry`. */
export interface StrokeShape {
	/** Defaults to `round`. */
	cap?: StrokeCap;
	/** Defaults to `round`. */
	join?: StrokeJoin;
	/** Longest miter as a multiple of the width. Sharper corners become bevels. Defaults to 4. */
	miterLimit?: number;
	/** Triangles of a round cap. Joins use a share of them. Defaults to 12. */
	roundSegments?: number;
}

const stride = 7;
/** Two points closer than this are one. */
const same = 1e-6;
/** Cosine of the largest turn that a round stroke bends through without a join. */
const gentle = Math.cos((40 * Math.PI) / 180);

/**
 * Flat strip along a path in the XY plane, facing +Z. It is made for paths that grow while they are
 * drawn: adding a point rewrites the last cap and nothing else, buffers are reused, and they double
 * when they are full.
 *
 * The strip is stored as a center line plus an offset in half widths. The material applies the width,
 * so changing it uploads nothing.
 */
export class StrokeGeometry extends BufferGeometry {
	/** Accepted points as x, y, z and width factor. */
	private path = new Float32Array(64 * 4);
	private size = 0;
	private travel = new Float32Array(64);
	private vertices!: InterleavedBuffer;
	private triangles!: BufferAttribute;
	private vertexCount = 0;
	private indexCount = 0;
	/** Counts before the cap at the end, which the next point replaces. */
	private openVertex = 0;
	private openIndex = 0;
	private closed = false;
	private dirtyVertex = Number.POSITIVE_INFINITY;
	private dirtyIndex = Number.POSITIVE_INFINITY;
	private readonly shape: Required<StrokeShape>;
	private readonly box = new Box3();

	/** Create an empty stroke. */
	constructor(shape: StrokeShape = {}) {
		super();
		this.shape = {
			cap: shape.cap ?? "round",
			join: shape.join ?? "round",
			miterLimit: shape.miterLimit ?? 4,
			roundSegments: shape.roundSegments ?? 12,
		};
		if (!(this.shape.roundSegments >= 2))
			throw RangeError("roundSegments must be at least 2");
		this.boundingSphere = new Sphere();
		this.allocate(256, 512);
		this.setDrawRange(0, 0);
	}

	/** Number of accepted points. Repeated points do not count. */
	get points(): number {
		return this.size;
	}
	/** Length along the center line. */
	get length(): number {
		if (!this.size) return 0;
		return this.closed ? this.closedLength : this.travel[this.size - 1];
	}
	private closedLength = 0;

	/**
	 * Add a point at the end.
	 * @param width Factor of the material width at this point, for strokes that swell and taper.
	 * @returns False when the point repeats the last one or the stroke is closed.
	 */
	push(point: StrokePoint, width = 1): boolean {
		if (this.closed) return false;
		const { x, y, z = 0 } = point;
		if (![x, y, z, width].every(Number.isFinite))
			throw RangeError("A stroke point must be finite");
		const last = this.size - 1;
		if (last >= 0) {
			const step = Math.hypot(
				x - this.path[last * 4],
				y - this.path[last * 4 + 1],
				z - this.path[last * 4 + 2],
			);
			if (step < same) return false;
			this.growPath();
			this.travel[this.size] = this.travel[last] + step;
		} else this.travel[0] = 0;
		this.path.set([x, y, z, width], this.size * 4);
		this.size++;
		this.box.expandByPoint(corner.set(x, y, z));

		// Drop the end cap, turn the former end into a join and add the new piece.
		this.rewind(this.openVertex, this.openIndex);
		if (this.size === 1) {
			this.finish(() => this.dot());
			return true;
		}
		if (this.size === 2) {
			this.rewind(0, 0);
			this.addCap(0, 1);
		} else this.addJoin(this.size - 3, this.size - 2, this.size - 1);
		this.addPiece(this.size - 2, this.size - 1);
		this.bend(this.size - 2);
		this.finish(() => this.addCap(this.size - 1, this.size - 2));
		return true;
	}

	/** Remove the last point, for example to move the end: `pop()` and `push(...)`. */
	pop(): void {
		if (!this.size) return;
		const rest = this.size - 1;
		if (this.closed || rest < 2) {
			this.rebuild(rest, false);
			return;
		}
		// Everything before the join of the point that becomes the end stays as it is.
		const { vertex, index } = this.marks[rest - 1];
		this.marks.length = rest;
		this.size = rest;
		this.rewind(vertex, index);
		// The point is an end again, so its side is straight.
		const [x, y] = this.direction(rest - 2, rest - 1);
		this.offset(vertex - 2, -y, x);
		this.offset(vertex - 1, y, -x);
		this.finish(() => this.addCap(rest - 1, rest - 2), false);
	}
	/** Counts after the piece that ends at each point. */
	private marks: { vertex: number; index: number }[] = [];

	/** Replace the whole path. */
	set(
		points: readonly StrokePoint[],
		options: { closed?: boolean; width?: (share: number) => number } = {},
	): void {
		this.clear();
		for (const point of points) this.push(point);
		const width = options.width;
		const total = this.length;
		if (width)
			for (let i = 0; i < this.size; i++)
				this.path[i * 4 + 3] = width(total ? this.travel[i] / total : 0);
		if (options.closed && this.size > 2) {
			const end = (this.size - 1) * 4;
			const gap = Math.hypot(
				this.path[0] - this.path[end],
				this.path[1] - this.path[end + 1],
				this.path[2] - this.path[end + 2],
			);
			// A path that already returns to its start keeps that point only once.
			if (gap < same) this.size--;
			this.rebuild(this.size, this.size > 2);
		} else if (width) this.rebuild(this.size, false);
	}

	/** Remove all points and keep the buffers. */
	clear(): void {
		this.size = 0;
		this.closed = false;
		this.marks.length = 0;
		this.openVertex = this.openIndex = 0;
		this.box.makeEmpty();
		this.rewind(0, 0);
		this.setDrawRange(0, 0);
	}

	/** Mark what changed for upload. Called by `Stroke` after every change. */
	flush(): void {
		if (this.dirtyVertex < this.vertexCount)
			request(
				this.vertices,
				this.dirtyVertex * stride,
				this.vertexCount * stride,
			);
		if (this.dirtyIndex < this.indexCount)
			request(this.triangles, this.dirtyIndex, this.indexCount);
		this.dirtyVertex = this.dirtyIndex = Number.POSITIVE_INFINITY;
	}

	private rebuild(count: number, closed: boolean) {
		this.size = count;
		this.closed = closed;
		this.marks.length = 0;
		this.box.makeEmpty();
		for (let i = 0; i < count; i++)
			this.box.expandByPoint(corner.fromArray(this.path, i * 4));
		this.rewind(0, 0);
		if (count < 2) {
			this.openVertex = this.openIndex = 0;
			this.marks.push({ vertex: 0, index: 0 });
			if (count) this.finish(() => this.dot(), false);
			else this.setDrawRange(0, 0);
			return;
		}
		if (closed) {
			const end = (count - 1) * 4;
			this.closedLength =
				this.travel[count - 1] +
				Math.hypot(
					this.path[0] - this.path[end],
					this.path[1] - this.path[end + 1],
					this.path[2] - this.path[end + 2],
				);
			for (let i = 0; i < count; i++) {
				const next = (i + 1) % count;
				this.addPiece(i, next);
				this.addJoin(i, next, (i + 2) % count);
			}
			this.finish(() => {}, false);
			return;
		}
		this.addCap(0, 1);
		this.marks.push({ vertex: this.vertexCount, index: this.indexCount });
		for (let i = 1; i < count; i++) {
			if (i > 1) this.addJoin(i - 2, i - 1, i);
			this.addPiece(i - 1, i);
			this.bend(i - 1);
			this.marks.push({ vertex: this.vertexCount, index: this.indexCount });
		}
		this.finish(() => this.addCap(count - 1, count - 2), false);
	}

	/** Remember where the open end starts, close it for now and update the bounds. */
	private finish(cap: () => void, mark = true) {
		this.openVertex = this.vertexCount;
		this.openIndex = this.indexCount;
		if (mark) {
			this.marks.length = this.size - 1;
			this.marks.push({ vertex: this.vertexCount, index: this.indexCount });
		}
		cap();
		this.setDrawRange(0, this.indexCount);
		this.box.getBoundingSphere(this.boundingSphere as Sphere);
	}
	private rewind(vertex: number, index: number) {
		this.vertexCount = vertex;
		this.indexCount = index;
	}

	private direction(from: number, to: number): [number, number] {
		const x = this.path[to * 4] - this.path[from * 4];
		const y = this.path[to * 4 + 1] - this.path[from * 4 + 1];
		const length = Math.hypot(x, y);
		return length > same ? [x / length, y / length] : [1, 0];
	}
	private vertex(point: number, x: number, y: number, travel?: number): number {
		if (this.vertexCount >= this.vertices.count)
			this.allocate(this.vertices.count * 2, this.triangles.count);
		const at = this.vertexCount * stride;
		const data = this.vertices.array as Float32Array;
		data[at] = this.path[point * 4];
		data[at + 1] = this.path[point * 4 + 1];
		data[at + 2] = this.path[point * 4 + 2];
		data[at + 3] = x;
		data[at + 4] = y;
		data[at + 5] = travel ?? this.travel[point];
		data[at + 6] = this.path[point * 4 + 3];
		this.dirtyVertex = Math.min(this.dirtyVertex, this.vertexCount);
		return this.vertexCount++;
	}
	private triangle(a: number, b: number, c: number) {
		if (this.indexCount + 3 > this.triangles.count)
			this.allocate(this.vertices.count, this.triangles.count * 2);
		const data = this.triangles.array as Uint32Array;
		this.dirtyIndex = Math.min(this.dirtyIndex, this.indexCount);
		data[this.indexCount++] = a;
		data[this.indexCount++] = b;
		data[this.indexCount++] = c;
	}

	/** Straight part between two points. */
	private addPiece(from: number, to: number) {
		const [x, y] = this.direction(from, to);
		// The last piece of a closed path ends at its full length and not at 0.
		const end = to < from ? this.closedLength : undefined;
		const a = this.vertex(from, -y, x);
		const b = this.vertex(from, y, -x);
		const c = this.vertex(to, -y, x, end);
		const d = this.vertex(to, y, -x, end);
		this.triangle(a, b, c);
		this.triangle(c, b, d);
	}
	private offset(vertex: number, x: number, y: number) {
		const data = this.vertices.array as Float32Array;
		data[vertex * stride + 3] = x;
		data[vertex * stride + 4] = y;
		this.dirtyVertex = Math.min(this.dirtyVertex, vertex);
	}
	private isGentle(before: number, at: number, after: number): boolean {
		if (this.shape.join !== "round") return false;
		const [ax, ay] = this.direction(before, at);
		const [bx, by] = this.direction(at, after);
		return ax * bx + ay * by > gentle;
	}
	/**
	 * Lets the pieces before and after an inner point share their edge, so that a curve is shaded
	 * without breaks. The four vertices of the new piece are the last ones written, and the end of the
	 * piece before stands right in front of them because a gentle bend has no join.
	 */
	private bend(at: number) {
		if (at < 1 || !this.isGentle(at - 1, at, at + 1)) return;
		const [ax, ay] = this.direction(at - 1, at);
		const [bx, by] = this.direction(at, at + 1);
		const half = 1 + ax * bx + ay * by;
		const x = -(ay + by) / half;
		const y = (ax + bx) / half;
		const start = this.vertexCount - 4;
		for (const [vertex, side] of [
			[start - 2, 1],
			[start - 1, -1],
			[start, 1],
			[start + 1, -1],
		])
			this.offset(vertex, x * side, y * side);
	}
	/** Fills the outer side of the corner at `at`. The inner side is covered by the overlap. */
	private addJoin(before: number, at: number, after: number) {
		const [ax, ay] = this.direction(before, at);
		const [bx, by] = this.direction(at, after);
		const cross = ax * by - ay * bx;
		const dot = ax * bx + ay * by;
		if (Math.abs(cross) < 1e-5 && dot > 0) return;
		if (!this.closed && this.isGentle(before, at, after)) return;
		const outer = cross > 0 ? -1 : 1;
		const travel = after < at && before < at ? undefined : this.travel[at];
		const x1 = -ay * outer;
		const y1 = ax * outer;
		const x2 = -by * outer;
		const y2 = bx * outer;
		const center = this.vertex(at, 0, 0, travel);
		let last = this.vertex(at, x1, y1, travel);
		const put = (x: number, y: number) => {
			const next = this.vertex(at, x, y, travel);
			if (outer > 0) this.triangle(center, next, last);
			else this.triangle(center, last, next);
			last = next;
		};
		const { join, miterLimit, roundSegments } = this.shape;
		if (join === "round") {
			const angle = Math.atan2(Math.abs(cross), dot);
			const steps = Math.max(1, Math.ceil((angle / Math.PI) * roundSegments));
			for (let i = 1; i < steps; i++) {
				const turn = (-outer * angle * i) / steps;
				const c = Math.cos(turn);
				const s = Math.sin(turn);
				put(x1 * c - y1 * s, x1 * s + y1 * c);
			}
		} else if (join === "miter") {
			// 1 + cos is twice the squared cosine of half the turn.
			const half = 1 + dot;
			if (half > 1e-6 && 2 / half <= miterLimit * miterLimit)
				put((x1 + x2) / half, (y1 + y2) / half);
		}
		put(x2, y2);
	}
	private addCap(at: number, towards: number) {
		const { cap, roundSegments } = this.shape;
		if (cap === "butt") return;
		// Direction out of the stroke.
		const [ix, iy] = this.direction(at, towards);
		const ox = -ix;
		const oy = -iy;
		const center = this.vertex(at, 0, 0);
		if (cap === "square") {
			const a = this.vertex(at, -oy, ox);
			const b = this.vertex(at, ox - oy, oy + ox);
			const c = this.vertex(at, ox + oy, oy - ox);
			const d = this.vertex(at, oy, -ox);
			this.triangle(center, b, a);
			this.triangle(center, c, b);
			this.triangle(center, d, c);
			return;
		}
		let last = this.vertex(at, -oy, ox);
		for (let i = 1; i <= roundSegments; i++) {
			const angle = (i / roundSegments) * Math.PI;
			const c = Math.cos(angle);
			const s = Math.sin(angle);
			const next = this.vertex(at, -oy * c + ox * s, ox * c + oy * s);
			this.triangle(center, next, last);
			last = next;
		}
	}
	/** A single point shows its cap. */
	private dot() {
		const { cap, roundSegments } = this.shape;
		if (cap === "butt") return;
		const center = this.vertex(0, 0, 0);
		const count = cap === "square" ? 4 : roundSegments * 2;
		const reach = cap === "square" ? Math.SQRT2 : 1;
		const shift = cap === "square" ? Math.PI / 4 : 0;
		const ring: number[] = [];
		for (let i = 0; i < count; i++) {
			const angle = shift + (i / count) * Math.PI * 2;
			ring.push(
				this.vertex(0, Math.cos(angle) * reach, Math.sin(angle) * reach),
			);
		}
		for (let i = 0; i < count; i++)
			this.triangle(center, ring[i], ring[(i + 1) % count]);
	}

	private growPath() {
		if (this.size < this.travel.length) return;
		const path = new Float32Array(this.path.length * 2);
		path.set(this.path);
		this.path = path;
		const travel = new Float32Array(this.travel.length * 2);
		travel.set(this.travel);
		this.travel = travel;
	}
	private allocate(vertices: number, indices: number) {
		// WebGL buffers cannot grow, so the old ones are freed and everything is uploaded once.
		this.dispose();
		const data = new Float32Array(vertices * stride);
		const index = new Uint32Array(indices);
		if (this.vertices) {
			data.set((this.vertices.array as Float32Array).subarray(0, data.length));
			index.set((this.triangles.array as Uint32Array).subarray(0, indices));
		}
		this.vertices = new InterleavedBuffer(data, stride);
		this.vertices.setUsage(DynamicDrawUsage);
		this.triangles = new BufferAttribute(index, 1);
		this.triangles.setUsage(DynamicDrawUsage);
		this.dirtyVertex = this.dirtyIndex = 0;
		for (const [name, size, offset] of [
			["position", 3, 0],
			["strokeOffset", 2, 3],
			["strokeTravel", 1, 5],
			["strokeWidth", 1, 6],
		] as const)
			this.setAttribute(
				name,
				new InterleavedBufferAttribute(this.vertices, size, offset),
			);
		this.setIndex(this.triangles);
	}
}

const corner = new Vector3();

/** Several changes can come before one frame, so the new range joins the one that still waits. */
function request(
	buffer: InterleavedBuffer | BufferAttribute,
	from: number,
	to: number,
) {
	const waiting = buffer.updateRanges[0];
	const start = waiting ? Math.min(waiting.start, from) : from;
	const end = waiting ? Math.max(waiting.start + waiting.count, to) : to;
	buffer.clearUpdateRanges();
	buffer.addUpdateRange(start, end - start);
	buffer.needsUpdate = true;
}
