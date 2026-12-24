import { Color, type ColorRepresentation, Vector3 } from "three";
import {
	HeldEffect,
	MechanicalHandle,
	type MechanicalHandleOptions,
} from "./mechanical-handle";
import {
	above,
	finitePoint,
	type MechanicalContext,
	type MechanicalPlayed,
	type MechanicalPoint,
	type MechanicalRibbon,
	share,
} from "./mechanical-stage";

const at = new Vector3();
const along = new Vector3();
const normal = new Vector3();
const u = new Vector3();
const v = new Vector3();

/** Options of `MechanicalEffects.spring`. */
export interface SpringOptions extends MechanicalHandleOptions {
	/** Middle of the ring on the surface. */
	position: MechanicalPoint;
	/** Direction the spring pushes. Defaults to +Y. */
	normal?: MechanicalPoint;
	/** Radius of the relaxed ring in meters. Defaults to 0.5. */
	radius?: number;
	/** Travel that counts as fully compressed, in the unit of `setTravel`. Defaults to 1, for shares. */
	stroke?: number;
	/** Defaults to a warm yellow. */
	color?: ColorRepresentation;
	/** Effect of the release. Defaults to `spring-pop`. */
	releaseEffect?: string;
}

/** Seconds in which the ring opens after a release. */
const opening = 0.28;

/** Ring that tightens with the measured travel of a spring, and a burst when it lets go. */
export class SpringEffect extends MechanicalHandle {
	private readonly color: Color;
	private readonly radius: number;
	private readonly stroke: number;
	private pressed = 0;
	private released = 0;
	private since = opening;

	/** Use `MechanicalEffects.spring`. */
	constructor(
		context: MechanicalContext,
		private readonly options: SpringOptions,
	) {
		super(context, options, 0);
		this.color = new Color(options.color ?? "#ffd45c");
		this.radius = above(options.radius ?? 0.5, "radius");
		this.stroke = above(options.stroke ?? 1, "stroke");
	}
	/** Share of the stroke that is compressed, 0–1. */
	get compression(): number {
		return this.pressed;
	}
	/** Show a measured compression. */
	setTravel(travel: number): void {
		this.pressed = share(travel / this.stroke);
	}
	/**
	 * Let go: the ring opens and a burst leaves along the normal.
	 * @param travel Travel that was released. Defaults to the last one that was set. 0 shows nothing.
	 * @param seed Seed of the burst.
	 */
	release(
		travel: number = this.pressed * this.stroke,
		seed?: number,
	): MechanicalPlayed | null {
		const energy = share(travel / this.stroke);
		this.pressed = 0;
		if (!(energy > 0 && this.emitting)) return null;
		this.released = energy;
		this.since = 0;
		this.world(this.options.position, at);
		this.direction(this.options.normal ?? [0, 1, 0], normal);
		return this.context.launch(() =>
			this.context.stage.play(this.options.releaseEffect ?? "spring-pop", {
				position: at.toArray(),
				normal: normal.toArray(),
				strength: 0.35 + 1.25 * energy,
				scale: this.radius * (0.8 + 0.8 * energy),
				colors: ["#ffffff", `#${this.color.getHexString()}`],
				seed,
			}),
		);
	}
	/** End the opening ring. The travel stays, because the host measured it. */
	reset(): void {
		this.since = opening;
	}

	protected override available(): boolean {
		return finitePoint(this.options.position);
	}
	protected advance(seconds: number): void {
		this.since = Math.min(opening, this.since + seconds);
	}
	protected override draw(): void {
		const { pressed, radius } = this;
		if (pressed > 0.01)
			this.ring(
				radius * (1.1 - 0.4 * pressed),
				radius * (0.06 + 0.16 * pressed),
				0.35 + 0.6 * pressed,
			);
		const t = this.since / opening;
		if (t < 1)
			this.ring(
				radius * (0.7 + 0.9 * t * (0.5 + 0.5 * this.released)),
				radius * 0.18 * (1 - t),
				(1 - t) * this.released,
			);
	}
	private ring(radius: number, width: number, alpha: number) {
		const { ribbons, detail } = this.context;
		this.world(this.options.position, at);
		this.direction(this.options.normal ?? [0, 1, 0], normal);
		u.set(
			Math.abs(normal.x) > 0.9 ? 0 : 1,
			Math.abs(normal.x) > 0.9 ? 1 : 0,
			0,
		);
		u.cross(normal).normalize();
		v.crossVectors(normal, u);
		const steps = [20, 32, 48][detail];
		ribbons.open(0.2);
		for (let i = 0; i <= steps; i++) {
			const angle = (i / steps) * Math.PI * 2;
			const c = Math.cos(angle);
			const s = Math.sin(angle);
			point
				.copy(at)
				.addScaledVector(u, c * radius)
				.addScaledVector(v, s * radius);
			along.copy(u).multiplyScalar(-s).addScaledVector(v, c);
			ribbons.add(point, along, width, this.color, alpha * this.level);
		}
	}
}
const point = new Vector3();

/** Options of `MechanicalEffects.wake`. */
export interface WakeOptions extends MechanicalHandleOptions {
	/** Direction out of the liquid. Defaults to +Y. */
	normal?: MechanicalPoint;
	/** Speed in m/s that gives the full wake. Defaults to 4. */
	fullSpeed?: number;
	/** Size of the moving body, as a multiplier. Defaults to 1. */
	scale?: number;
	/** Palette of `#RRGGBB` colors. */
	colors?: readonly string[];
	/** Looping effect that leaves particles while it moves. Defaults to `surface-wake`. */
	effect?: string;
	/** Seed of the particles. Defaults to 1. */
	seed?: number;
}

/** Short wake behind a body that crosses a surface. */
export class Wake extends MechanicalHandle {
	private readonly held: HeldEffect;
	private readonly fullSpeed: number;
	private readonly up: MechanicalPoint;
	private point: MechanicalPoint | null = null;
	private energy = 0;

	/** Use `MechanicalEffects.wake`. */
	constructor(context: MechanicalContext, options: WakeOptions) {
		super(context, options, 0);
		this.fullSpeed = above(options.fullSpeed ?? 4, "fullSpeed");
		this.up = options.normal ?? [0, 1, 0];
		const { scale, colors, seed } = options;
		this.held = new HeldEffect(context, options.effect ?? "surface-wake", {
			scale,
			colors,
			seed,
		});
	}
	/**
	 * Follow the body.
	 * @param point Where it cuts the surface, or `null` while it does not touch it.
	 * @param immersion Share of the body in the liquid, 0–1. The wake is strongest when half of it is.
	 * @param speed Speed along the surface in m/s.
	 */
	set(point: MechanicalPoint | null, immersion = 0.5, speed = 0): void {
		this.point = finitePoint(point) ? [point[0], point[1], point[2]] : null;
		const depth = share(immersion);
		this.energy =
			share(speed / this.fullSpeed) * Math.sqrt(4 * depth * (1 - depth));
	}
	/** Continue from the next position without a streak from the last one. */
	reset(): void {
		this.held.reset();
	}

	protected override available(): boolean {
		return this.point !== null;
	}
	protected advance(): void {
		if (this.point) this.world(this.point, at);
		const emit = this.emitting && this.energy > 0.03;
		this.held.update(
			emit,
			at,
			this.direction(this.up, normal),
			0.3 + 0.9 * this.energy,
		);
	}
	protected override free(): void {
		this.held.release();
	}
}

/** Options of `MechanicalEffects.trail`. */
export interface MotionTrailOptions extends MechanicalHandleOptions {
	/** Speed in m/s below which nothing is drawn. Defaults to 1.5. */
	minSpeed?: number;
	/** Width at the body in meters. Defaults to 0.3. */
	width?: number;
	/** Seconds a point stays visible. Defaults to 0.35. */
	lifetime?: number;
	/** Smallest distance between two points of the ribbon in meters. Defaults to 0.08. Use less for small bodies. */
	spacing?: number;
	/** `#RRGGBB` at the body. */
	color?: string;
	/** `#RRGGBB` at the end. */
	endColor?: string;
	/** Opacity at the body, 0–1. */
	opacity?: number;
	/** 0 covers, 1 only adds light. */
	additive?: number;
}

/** Ribbon behind a fast body. It uses one of the trails of the stage while it is needed. */
export class MotionTrail extends MechanicalHandle {
	private readonly minSpeed: number;
	private readonly lifetime: number;
	private ribbon: MechanicalRibbon | null = null;
	private point: MechanicalPoint | null = null;
	private speed?: number;
	private readonly last = new Vector3();
	private placed = false;
	private drawing = false;
	private idle = 0;

	/** Use `MechanicalEffects.trail`. */
	constructor(
		context: MechanicalContext,
		private readonly options: MotionTrailOptions,
	) {
		super(context, options, 0);
		this.minSpeed = options.minSpeed ?? 1.5;
		if (!(this.minSpeed >= 0)) throw RangeError("minSpeed must be 0 or above");
		this.lifetime = options.lifetime ?? 0.35;
	}
	/** Whether the ribbon is growing. */
	get visible(): boolean {
		return this.drawing;
	}
	/**
	 * Follow the body. Call once per frame before `MechanicalEffects.update`.
	 * @param point Position, or `null` while there is no body.
	 * @param speed Speed in m/s. By default it follows from the distance between two updates.
	 */
	moveTo(point: MechanicalPoint | null, speed?: number): void {
		this.point = finitePoint(point) ? [point[0], point[1], point[2]] : null;
		this.speed = speed;
	}
	/** Break the ribbon and forget the speed, after a teleport or a seek. */
	reset(): void {
		this.placed = false;
		this.cut();
		if (!this.context.stage.getStatistics().trails) this.ribbon = null;
	}

	protected override available(): boolean {
		return this.point !== null;
	}
	protected advance(seconds: number): void {
		// Nothing moves while the time stands still.
		if (!(seconds > 0)) return;
		if (!(this.emitting && this.point)) {
			this.placed = false;
			this.rest(seconds);
			return;
		}
		this.world(this.point, at);
		const measured = this.placed ? at.distanceTo(this.last) / seconds : 0;
		const speed = this.speed ?? measured;
		const known = this.placed || this.speed !== undefined;
		this.last.copy(at);
		this.placed = true;
		// A little slower to end than to start, so that it does not flicker around the limit.
		const limit = this.minSpeed * (this.drawing ? 0.85 : 1);
		if (!known || speed < limit) {
			this.rest(seconds);
			return;
		}
		const { width, lifetime, spacing, color, endColor, opacity, additive } =
			this.options;
		this.ribbon ??= this.context.attempt(() =>
			this.context.stage.trail({
				width,
				lifetime: lifetime ?? this.lifetime,
				spacing,
				color,
				endColor,
				opacity,
				additive,
			}),
		);
		if (!this.ribbon) return;
		this.drawing = true;
		this.idle = 0;
		this.ribbon.extend(at.toArray());
	}
	/** Give the slot in the stage back once the last ribbon has faded. */
	private rest(seconds: number) {
		this.cut();
		this.idle += seconds;
		if (this.idle <= this.lifetime) return;
		this.ribbon?.release();
		this.ribbon = null;
	}
	private cut() {
		if (this.drawing) this.ribbon?.cut();
		this.drawing = false;
	}
	protected override free(): void {
		this.ribbon?.release();
		this.ribbon = null;
	}
}
