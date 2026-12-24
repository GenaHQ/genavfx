import type {
	ParticleDocument,
	ParticlePresetName,
	ParticleStage,
	PlayOptions,
	Triple,
} from "./particles";

/** Place on a path. */
export interface PathPlace {
	position: Triple;
	/** Unit direction of travel. */
	tangent: Triple;
}

const minus = (a: Triple, b: Triple): Triple => [
	a[0] - b[0],
	a[1] - b[1],
	a[2] - b[2],
];
const size = (v: Triple) => Math.hypot(v[0], v[1], v[2]);

/** A polyline that can be asked for places by distance. */
export class Path {
	/** Total length. */
	readonly length: number;
	private readonly marks: number[] = [0];
	private readonly points: Triple[] = [];

	/** Points that repeat the one before are left out. At least two different ones are needed. */
	constructor(points: readonly Triple[]) {
		for (const point of points) {
			const last = this.points[this.points.length - 1];
			const step = last ? size(minus(point, last)) : 1;
			if (!(step > 1e-9)) continue;
			if (last) this.marks.push(this.marks[this.marks.length - 1] + step);
			this.points.push([point[0], point[1], point[2]]);
		}
		if (this.points.length < 2)
			throw RangeError("A path needs two different points");
		this.length = this.marks[this.marks.length - 1];
	}
	/**
	 * Smooth path through the given points (Catmull-Rom).
	 * @param steps Pieces between two points.
	 */
	static curve(knots: readonly Triple[], steps = 12): Path {
		const points: Triple[] = knots.length ? [knots[0]] : [];
		for (let i = 0; i + 1 < knots.length; i++) {
			const b = knots[i];
			const c = knots[i + 1];
			const a = knots[i - 1] ?? b;
			const d = knots[i + 2] ?? c;
			for (let k = 1; k <= steps; k++) {
				const t = k / steps;
				const along = (axis: 0 | 1 | 2) =>
					0.5 *
					(2 * b[axis] +
						(c[axis] - a[axis]) * t +
						(2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t +
						(3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t * t * t);
				points.push([along(0), along(1), along(2)]);
			}
		}
		return new Path(points);
	}
	/** Place at a distance from the start. Distances outside the path give its ends. */
	at(distance: number): PathPlace {
		const { marks, points } = this;
		const d = Math.min(this.length, Math.max(0, distance));
		let low = 0;
		let high = marks.length - 1;
		while (high - low > 1) {
			const middle = (low + high) >> 1;
			if (marks[middle] <= d) low = middle;
			else high = middle;
		}
		const from = points[low];
		const step = minus(points[high], from);
		const length = marks[high] - marks[low];
		const t = (d - marks[low]) / length;
		return {
			position: [
				from[0] + step[0] * t,
				from[1] + step[1] * t,
				from[2] + step[2] * t,
			],
			tangent: [step[0] / length, step[1] / length, step[2] / length],
		};
	}
}

/** Options of `PathEmitter`. */
export interface PathEmitterOptions
	extends Omit<PlayOptions, "position" | "normal" | "rotation" | "seed"> {
	/** Path distance between two effects. */
	spacing: number;
	/** Largest random distance from the path. Defaults to 0. */
	spread?: number;
	/** What the effects stand on: the direction of travel, the side of the path or a fixed direction. Defaults to +Y. */
	along?: "tangent" | "normal" | Triple;
	/** Normal of the plane that contains the path, used for `spread` and the `normal` direction. Defaults to +Z. */
	plane?: Triple;
	/** Seed of the random offsets. Defaults to 1. */
	seed?: number;
}

/**
 * Plays one-shot effects at equal distances along a path. The number depends on the distance alone,
 * so it is the same at every frame rate. Use the `perMeter` field of an emitter instead when one looping
 * effect simply follows an object.
 */
export class PathEmitter {
	private rest = 0;
	private last: Triple | null = null;
	private random: number;
	/** Every option can be changed while the emitter runs. */
	readonly options: PathEmitterOptions;

	/** @param effect Name or document of a one-shot effect. */
	constructor(
		private readonly stage: Pick<ParticleStage, "play">,
		private readonly effect:
			| ParticlePresetName
			| (string & {})
			| ParticleDocument,
		options: PathEmitterOptions,
	) {
		if (!(options.spacing > 0)) throw RangeError("spacing must be positive");
		this.options = { ...options };
		this.random = (options.seed ?? 1) >>> 0;
	}

	/**
	 * Follow a moving end. The first call only sets the start.
	 * @returns Number of effects started.
	 */
	moveTo(point: Triple): number {
		const from = this.last;
		this.last = [point[0], point[1], point[2]];
		if (!from) return 0;
		const step = minus(point, from);
		const length = size(step);
		if (!(length > 1e-9)) return 0;
		const tangent: Triple = [
			step[0] / length,
			step[1] / length,
			step[2] / length,
		];
		return this.travel(length, (d) => ({
			position: [
				from[0] + tangent[0] * d,
				from[1] + tangent[1] * d,
				from[2] + tangent[2] * d,
			],
			tangent,
		}));
	}
	/**
	 * Emit between two shares of a path, 0–1. Call it with growing shares for a fuse or a reveal. A
	 * second share below the first one runs backwards.
	 * @returns Number of effects started.
	 */
	sweep(path: Path, from: number, to: number): number {
		const start = from * path.length;
		const sign = to < from ? -1 : 1;
		return this.travel(Math.abs(to - from) * path.length, (d) => {
			const place = path.at(start + sign * d);
			const [x, y, z] = place.tangent;
			return sign > 0 ? place : { ...place, tangent: [-x, -y, -z] };
		});
	}
	/** Forget the position, for example when the end jumps. */
	reset(): void {
		this.last = null;
		this.rest = 0;
	}

	private travel(length: number, at: (distance: number) => PathPlace): number {
		const { spacing } = this.options;
		let count = 0;
		let next = spacing - this.rest;
		for (; next <= length + 1e-9; next += spacing) {
			this.emit(at(next));
			count++;
		}
		this.rest = length - (next - spacing);
		return count;
	}
	private emit({ position, tangent }: PathPlace) {
		const {
			spread = 0,
			along = [0, 1, 0],
			plane = [0, 0, 1],
			spacing: _spacing,
			seed: _seed,
			...options
		} = this.options;
		const side: Triple = [
			plane[1] * tangent[2] - plane[2] * tangent[1],
			plane[2] * tangent[0] - plane[0] * tangent[2],
			plane[0] * tangent[1] - plane[1] * tangent[0],
		];
		const shift = spread ? (this.next() * 2 - 1) * spread : 0;
		const slip = spread ? (this.next() * 2 - 1) * spread : 0;
		const normal =
			along === "tangent"
				? tangent
				: along === "normal"
					? size(side) > 1e-6
						? side
						: plane
					: along;
		this.stage.play(this.effect, {
			...options,
			normal,
			position: [
				position[0] + side[0] * shift + tangent[0] * slip,
				position[1] + side[1] * shift + tangent[1] * slip,
				position[2] + side[2] * shift + tangent[2] * slip,
			],
		});
	}
	/** Mulberry32. */
	private next() {
		this.random = (this.random + 0x6d2b79f5) >>> 0;
		let t = this.random;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	}
}
