import { Color, type ColorRepresentation, Vector3 } from "three";
import {
	HeldEffect,
	MechanicalHandle,
	type MechanicalHandleOptions,
} from "./mechanical-handle";
import { Polyline } from "./mechanical-polyline";
import {
	above,
	type MechanicalContext,
	type MechanicalPoint,
	share,
} from "./mechanical-stage";

const at = new Vector3();
const along = new Vector3();
const spot = new Vector3();
const tone = new Color();
const white = new Color("#ffffff");

/** Options of `MechanicalEffects.pulse`. */
export interface PathPulseOptions extends MechanicalHandleOptions {
	/** Polyline to follow. Repeated points are skipped. Fewer than two different ones show nothing. */
	points: readonly MechanicalPoint[];
	/**
	 * Seconds from the first point to the last. The pulse then ends by itself, and `clear` removes it. Leave it out
	 * to move the pulse with `setProgress` until it is disposed.
	 */
	duration?: number;
	/** Travel from the last point to the first. */
	reverse?: boolean;
	/** Defaults to a warm yellow. */
	color?: ColorRepresentation;
	/** Width of the flash in meters. Defaults to 0.14. */
	width?: number;
	/** Length of the tail in meters. Defaults to a fifth of the path, at most 1.2. */
	length?: number;
}

/** Seconds in which the tail runs into the end of the path. */
const arrival = 0.12;
const samples = [6, 10, 16];

/** A flash that runs along a polyline at constant speed. */
export class PathPulse extends MechanicalHandle {
	/** Whether the pulse runs by itself and ends. */
	readonly timed: boolean;
	private readonly path = new Polyline();
	private readonly place = (point: MechanicalPoint, target: Vector3) =>
		this.world(point, target);
	private readonly color: Color;
	private readonly width: number;
	private readonly size?: number;
	private readonly duration: number;
	private readonly head = new Vector3();
	private points: MechanicalPoint[] = [];
	private time = 0;
	private readonly stops: number[] = [];

	/** Use `MechanicalEffects.pulse`. */
	constructor(
		context: MechanicalContext,
		private readonly options: PathPulseOptions,
	) {
		super(context, options, 0);
		this.timed = options.duration !== undefined;
		this.duration = above(options.duration ?? 1, "duration");
		this.width = above(options.width ?? 0.14, "width");
		if (options.length !== undefined)
			this.size = above(options.length, "length");
		this.color = new Color(options.color ?? "#ffd45c");
		this.setPoints(options.points);
	}
	/** Share of the path that is behind the flash, 0–1. */
	get progress(): number {
		return Math.min(1, this.time / this.duration);
	}
	/** World position of the flash at the last update, or `null` for a path without length. */
	get position(): MechanicalPoint | null {
		return this.path.length ? this.head.toArray() : null;
	}
	/** Put the flash at a share of the path, 0–1. A timed pulse continues from there. */
	setProgress(progress: number): void {
		this.time = share(progress) * this.duration;
	}
	/** Replace the path and keep the progress. */
	setPoints(points: readonly MechanicalPoint[]): void {
		this.points = points.map(([x, y, z]) => [x, y, z]);
	}
	/** A manual pulse keeps its progress. */
	reset(): void {}

	protected advance(seconds: number): void {
		if (this.timed) this.time += seconds;
		this.path.set(this.points, this.options.reverse ?? false, this.place);
		this.path.at(this.progress * this.path.length, this.head, along);
		if (this.timed && this.time >= this.duration + arrival) this.dispose();
	}
	protected override draw(): void {
		const { path, stops } = this;
		const total = path.length;
		if (!total) return;
		const tail = this.size ?? Math.min(1.2, total * 0.2);
		const head = this.progress * total;
		const lead = Math.min(this.width * 1.2, tail * 0.5);
		const gone = share((this.time - this.duration) / arrival);
		const from = Math.max(0, head - tail * (1 - gone));
		const to = Math.min(total, head + lead);
		if (!(to > from)) return;
		// Even steps for the falloff. Every corner ends one strip and starts the next, so sharp turns keep the width.
		stops.length = 0;
		const count = samples[this.context.detail];
		for (let i = 0; i <= count; i++)
			stops.push(from + ((to - from) * i) / count);
		for (let i = 1; i < path.count - 1; i++)
			if (path.marks[i] > from && path.marks[i] < to) stops.push(path.marks[i]);
		stops.sort((a, b) => a - b);
		const { ribbons } = this.context;
		const alpha = (1 - gone) * this.level;
		let piece = 0;
		for (let i = 1; i < stops.length; i++) {
			const middle = (stops[i - 1] + stops[i]) / 2;
			while (piece < path.count - 1 && path.marks[piece + 1] <= middle) piece++;
			along.subVectors(path.points[piece + 1], path.points[piece]).normalize();
			const starts = i === 1 || stops[i - 1] === path.marks[piece];
			if (starts) ribbons.open(0.35);
			for (let k = starts ? i - 1 : i; k <= i; k++) {
				// The first and last stop can lie outside by a rounding error.
				const near = share(
					stops[k] > head
						? 1 - (stops[k] - head) / lead
						: 1 - (head - stops[k]) / tail,
				);
				at.copy(path.points[piece]).addScaledVector(
					along,
					stops[k] - path.marks[piece],
				);
				tone.copy(this.color).lerp(white, near ** 4 * 0.8);
				ribbons.add(
					at,
					along,
					this.width * (0.35 + 0.65 * near),
					tone,
					near ** 1.2 * alpha,
				);
			}
		}
		if (this.context.detail > 0) this.glow(alpha);
	}
	/** Round light around the head: a strip as wide as the chord of a circle. */
	private glow(alpha: number) {
		const { ribbons } = this.context;
		this.path.at(this.progress * this.path.length, at, along);
		const radius = this.width * 1.7;
		ribbons.open(1);
		for (let i = -5; i <= 5; i++) {
			const x = Math.sin((i / 5) * (Math.PI / 2));
			const chord = Math.sqrt(Math.max(0, 1 - x * x));
			spot.copy(at).addScaledVector(along, x * radius);
			ribbons.add(
				spot,
				along,
				chord * radius * 2,
				this.color,
				0.42 * chord ** 1.6 * alpha,
			);
		}
	}
}

/** Options of `MechanicalEffects.beam`. */
export interface OpticalBeamOptions extends MechanicalHandleOptions {
	/** Points of the ray: the source, every bounce and the end. Can be set later. */
	points?: readonly MechanicalPoint[];
	/** Defaults to a pale red. */
	color?: ColorRepresentation;
	/** Width of the bright core in meters. Defaults to 0.05. */
	width?: number;
	/** Sparkle where the ray ends. Defaults to true. */
	hit?: boolean;
	/** Effect that loops at the end. Defaults to `beam-spark`. */
	hitEffect?: string;
	/** Seed of the sparkle. Defaults to 1. */
	seed?: number;
}

/** Draws exactly the ray segments it is given. It neither reflects nor shortens them. */
export class OpticalBeam extends MechanicalHandle {
	/** Whether the ray hits something at its end. Can be changed at any time. */
	hit: boolean;
	private readonly path = new Polyline();
	private readonly place = (point: MechanicalPoint, target: Vector3) =>
		this.world(point, target);
	private readonly color: Color;
	private readonly width: number;
	private readonly spark: HeldEffect;
	private points: MechanicalPoint[] = [];

	/** Use `MechanicalEffects.beam`. */
	constructor(context: MechanicalContext, options: OpticalBeamOptions) {
		super(context, options, 0.12);
		this.color = new Color(options.color ?? "#ff6b5c");
		this.width = above(options.width ?? 0.05, "width");
		this.hit = options.hit ?? true;
		this.spark = new HeldEffect(context, options.hitEffect ?? "beam-spark", {
			scale: this.width * 20,
			seed: options.seed,
		});
		this.setPoints(options.points ?? []);
	}
	/** Replace the ray. With fewer than two different points nothing is shown. */
	setPoints(points: readonly MechanicalPoint[]): void {
		this.points = points.map(([x, y, z]) => [x, y, z]);
	}
	/** Start the sparkle again. */
	reset(): void {
		this.spark.reset();
	}

	protected advance(): void {
		this.path.set(this.points, false, this.place);
		const total = this.path.length;
		this.path.at(total, at, along);
		const visible =
			this.hit && total > 0 && this.context.detail > 0 && this.emitting;
		// The sparks fly back from the surface.
		this.spark.update(visible, at, along.negate(), 1);
	}
	protected override draw(): void {
		const { path } = this;
		const { ribbons, detail } = this.context;
		// Every segment is a strip of its own, so a sharp bounce keeps its width.
		for (let layer = detail > 0 ? 0 : 1; layer < 2; layer++) {
			const wide = layer ? 1 : 4;
			tone.copy(this.color);
			if (layer) tone.lerp(white, 0.55);
			for (let i = 1; i < path.count; i++) {
				const from = path.points[i - 1];
				const to = path.points[i];
				along.subVectors(to, from).normalize();
				ribbons.open(layer ? 0.3 : 1);
				for (const point of [from, to])
					ribbons.add(
						point,
						along,
						this.width * wide,
						tone,
						(layer ? 0.95 : 0.32) * this.level,
					);
			}
		}
	}
	protected override free(): void {
		this.spark.release();
	}
}
