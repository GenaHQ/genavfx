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
			// Two stops at the very end of the path can round to its length. They still belong to the last piece.
			while (piece < path.count - 2 && path.marks[piece + 1] <= middle) piece++;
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
	/**
	 * Opacity of the bright core, 0–1. Defaults to 0.95. With 0 only the soft light around the ray is drawn, and
	 * that only adds light: for a host that draws the ray itself and wants nothing to cover or double it.
	 */
	core?: number;
	/**
	 * Speed in m/s of light that runs along the ray, away from its source. Defaults to 0, a steady ray. It shows
	 * in the soft light around the ray, so not at low quality.
	 */
	flow?: number;
	/** Sparkle where the ray ends. Defaults to true. */
	hit?: boolean;
	/** Effect that loops at the end. Defaults to `beam-spark`. */
	hitEffect?: string;
	/** Size of the sparkle, as `scale` of the effect. Defaults to 20 widths of the core. */
	hitScale?: number;
	/**
	 * Where the sparkle stands, measured from the end of the ray in the space of the points. Defaults to the end
	 * itself. A ray that ends inside the outline of the thing it lands on, as the camera sees it, would hide its
	 * sparkle there: an offset toward the camera shows it.
	 */
	hitOffset?: MechanicalPoint;
	/** Seed of the sparkle. Defaults to 1. */
	seed?: number;
}

/** Distance between two bright stretches of running light, in widths of the core. */
const beads = 36;

/** Draws exactly the ray segments it is given. It neither reflects nor shortens them. */
export class OpticalBeam extends MechanicalHandle {
	/** Whether the ray hits something at its end. Can be changed at any time. */
	hit: boolean;
	private readonly path = new Polyline();
	private readonly place = (point: MechanicalPoint, target: Vector3) =>
		this.world(point, target);
	private readonly color: Color;
	private readonly width: number;
	private readonly core: number;
	private readonly flow: number;
	private readonly spark: HeldEffect;
	private readonly offset: MechanicalPoint;
	private points: MechanicalPoint[] = [];
	/** Meters the running light has come. */
	private travel = 0;

	/** Use `MechanicalEffects.beam`. */
	constructor(context: MechanicalContext, options: OpticalBeamOptions) {
		super(context, options, 0.12);
		this.color = new Color(options.color ?? "#ff6b5c");
		this.width = above(options.width ?? 0.05, "width");
		this.core = options.core ?? 0.95;
		if (!(this.core >= 0 && this.core <= 1))
			throw RangeError("core must be 0–1");
		this.flow = options.flow ?? 0;
		if (!(this.flow >= 0 && Number.isFinite(this.flow)))
			throw RangeError("flow must be 0 or above");
		this.hit = options.hit ?? true;
		this.offset = options.hitOffset ?? [0, 0, 0];
		if (!this.offset.every(Number.isFinite))
			throw RangeError("hitOffset must be finite");
		this.spark = new HeldEffect(context, options.hitEffect ?? "beam-spark", {
			scale: above(options.hitScale ?? this.width * 20, "hitScale"),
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

	protected advance(seconds: number, time?: number): void {
		this.travel =
			time === undefined ? this.travel + this.flow * seconds : this.flow * time;
		this.path.set(this.points, false, this.place);
		const total = this.path.length;
		this.path.at(total, at, along);
		const visible =
			this.hit && total > 0 && this.context.detail > 0 && this.emitting;
		if (visible) {
			const [x, y, z] = this.points[this.points.length - 1];
			const [dx, dy, dz] = this.offset;
			this.place([x + dx, y + dy, z + dz], at);
		}
		// The sparks fly back from the surface.
		this.spark.update(visible, at, along.negate(), 1);
	}
	protected override draw(): void {
		const { path } = this;
		const { ribbons, detail } = this.context;
		// Every segment is a strip of its own, so a sharp bounce keeps its width.
		for (let layer = detail > 0 ? 0 : 1; layer < 2; layer++) {
			if (layer && !this.core) continue;
			const wide = layer ? 1 : 4;
			tone.copy(this.color);
			if (layer) tone.lerp(white, 0.55);
			for (let i = 1; i < path.count; i++) {
				const from = path.points[i - 1];
				const to = path.points[i];
				along.subVectors(to, from).normalize();
				ribbons.open(layer ? 0.3 : 1);
				if (!layer && this.flow) {
					this.stream(from, path.marks[i - 1], path.marks[i]);
					continue;
				}
				for (const point of [from, to])
					ribbons.add(
						point,
						along,
						this.width * wide,
						tone,
						(layer ? this.core : 0.32) * this.level,
					);
			}
		}
	}
	/** The soft light of one segment, with brighter stretches that run along the whole ray at the speed of `flow`. */
	private stream(from: Vector3, start: number, end: number) {
		const { ribbons } = this.context;
		const period = this.width * beads;
		const steps = Math.max(1, Math.ceil((end - start) / (period / 8)));
		for (let k = 0; k <= steps; k++) {
			const d = start + ((end - start) * k) / steps;
			const place = ((((d - this.travel) / period) % 1) + 1) % 1;
			const bead = Math.exp(-(((place - 0.5) / 0.16) ** 2));
			spot.copy(from).addScaledVector(along, d - start);
			ribbons.add(
				spot,
				along,
				this.width * (3.4 + 2.2 * bead),
				tone,
				(0.2 + 0.55 * bead) * this.level,
			);
		}
	}
	protected override free(): void {
		this.spark.release();
	}
}
