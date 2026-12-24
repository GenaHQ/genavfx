import { Group, type Object3D } from "three";
import {
	Airflow,
	type AirflowOptions,
	MagneticField,
	type MagneticFieldOptions,
} from "./mechanical-fields";
import type { MechanicalHandle } from "./mechanical-handle";
import {
	OpticalBeam,
	type OpticalBeamOptions,
	PathPulse,
	type PathPulseOptions,
} from "./mechanical-lines";
import {
	MotionTrail,
	type MotionTrailOptions,
	SpringEffect,
	type SpringOptions,
	Wake,
	type WakeOptions,
} from "./mechanical-motion";
import { RibbonBatch } from "./mechanical-ribbons";
import {
	finitePoint,
	type MechanicalContext,
	type MechanicalPlayed,
	type MechanicalPoint,
	type MechanicalQuality,
	type MechanicalSource,
	type MechanicalStage,
	share,
} from "./mechanical-stage";

export {
	Airflow,
	type AirflowField,
	type AirflowOptions,
	MagneticField,
	type MagneticFieldOptions,
	type MechanicalAnchor,
} from "./mechanical-fields";
export {
	MechanicalHandle,
	type MechanicalHandleOptions,
} from "./mechanical-handle";
export {
	OpticalBeam,
	type OpticalBeamOptions,
	PathPulse,
	type PathPulseOptions,
} from "./mechanical-lines";
export {
	MotionTrail,
	type MotionTrailOptions,
	SpringEffect,
	type SpringOptions,
	Wake,
	type WakeOptions,
} from "./mechanical-motion";
export type {
	MechanicalPlayed,
	MechanicalPoint,
	MechanicalQuality,
	MechanicalSource,
	MechanicalStage,
} from "./mechanical-stage";

/** Where a one-shot effect happens, in world space. A normal of zero length gives +Y. */
export interface MechanicalContact {
	point: MechanicalPoint;
	/** Defaults to +Y. */
	normal?: MechanicalPoint;
	/** Unsigned 32-bit seed. By default the stage picks the next one. */
	seed?: number;
}
/** Options of `MechanicalEffects.impact`. */
export interface ImpactOptions extends MechanicalContact {
	/** What to play, usually the result of `impactResponse` of `@genavfx/core`. `null` plays nothing. */
	response: {
		effect: MechanicalSource;
		strength?: number;
		scale?: number;
		colors?: readonly string[];
	} | null;
}
/** Options of `MechanicalEffects.bell`. */
export interface BellOptions {
	point: MechanicalPoint;
	/** Axis that the rings are square to. */
	axis: MechanicalPoint;
	/** Confirmed strength of the strike, 0–1. 0 plays nothing. */
	intensity: number;
	/** Size of the bell as a multiplier. At 1 the largest ring is 2.4 m wide. */
	scale?: number;
	colors?: readonly string[];
	seed?: number;
}
/** Options of `MechanicalEffects.splash`. */
export interface SplashOptions extends MechanicalContact {
	/** Speed into the surface in m/s. */
	speed: number;
	/** Share of the body in the liquid, 0–1. Defaults to 1. */
	immersion?: number;
	/** Size of the body as a multiplier. */
	scale?: number;
	colors?: readonly string[];
}
/** Options of `MechanicalEffects.goal`. */
export interface GoalOptions extends MechanicalContact {
	/** Most particles of the flourish, 10–89. Defaults to all 89. */
	budget?: number;
	scale?: number;
	colors?: readonly string[];
}
/** Options of `MechanicalEffects`. */
export interface MechanicalEffectsOptions {
	/** Defaults to `high`. */
	quality?: MechanicalQuality;
	/** Most one-shot effects that play at the same time, 1–512. Later ones are left out and counted. Defaults to 128. */
	maxOneShots?: number;
}

/** Particles that `confetti` and `collect-burst` start together at strength 1. */
export const goalParticles = 89;
const details = { low: 0, medium: 1, high: 2 };
/** The number is at most 0.5 too high for each of the seven emitters of the flourish. */
const rounding = 3.5;

/**
 * Generic effects for machines and contraptions, next to a `ParticleStage` and its `ParticleView`.
 *
 * One-shot methods play in the stage. Lasting ones return a handle whose lines share one mesh, one pooled buffer
 * and one material. The host owns the stage and the view. This object owns `object`, the buffer, the material and
 * the effects that it started. Time passes only through `update`.
 */
export class MechanicalEffects {
	/** Add this to the scene itself, without a transform on it or its parents. */
	readonly object = new Group();
	private readonly ribbons = new RibbonBatch();
	private readonly handles = new Set<MechanicalHandle>();
	private readonly played: MechanicalPlayed[] = [];
	private readonly context: MechanicalContext & { detail: number };
	private readonly maxOneShots: number;
	private dropped = 0;
	private paused = false;
	private disposed = false;

	/** @param stage Stage that plays the particles. */
	constructor(
		private readonly stage: MechanicalStage,
		options: MechanicalEffectsOptions = {},
	) {
		const { quality = "high", maxOneShots = 128 } = options;
		if (
			!(Number.isInteger(maxOneShots) && maxOneShots > 0 && maxOneShots <= 512)
		)
			throw RangeError("maxOneShots must be 1–512");
		this.maxOneShots = maxOneShots;
		this.context = {
			stage,
			ribbons: this.ribbons,
			detail: 2,
			shows: (object) => this.shows(object),
			attempt: (start) => this.attempt(start),
			launch: (start) => this.launch(start),
		};
		this.setQuality(quality);
		this.object.add(this.ribbons.mesh);
	}

	/** Dust, flecks or a puff where two bodies met. */
	impact({ response, ...at }: ImpactOptions): MechanicalPlayed | null {
		if (!response) return null;
		const { effect, strength, scale, colors } = response;
		return this.once(effect, { ...at, strength, scale, colors });
	}
	/** Rings that leave a struck bell across its axis and fade. */
	bell(options: BellOptions): MechanicalPlayed | null {
		const { point, axis, colors, seed, scale = 1 } = options;
		const intensity = share(options.intensity);
		if (!intensity) return null;
		return this.once("bell-resonance", {
			point,
			normal: axis,
			scale: scale * (0.45 + 0.55 * intensity),
			colors,
			seed,
		});
	}
	/** Droplets along the surface normal and a ripple. Follow the body with `wake` afterwards. */
	splash(options: SplashOptions): MechanicalPlayed | null {
		const { point, normal, colors, seed, scale = 1 } = options;
		const depth = share(options.immersion ?? 1);
		const energy = share(options.speed / 8) * (0.4 + 0.6 * depth);
		if (!(energy > 0 && depth > 0)) return null;
		const at = { point, normal, colors, seed };
		this.once("water-ripple", { ...at, scale: scale * (0.7 + 0.6 * energy) });
		return this.once("water-splash", {
			...at,
			strength: 0.4 + 1.6 * energy,
			scale: scale * (0.7 + 0.5 * energy),
		});
	}
	/** Stars and confetti, once and within a budget. */
	goal(options: GoalOptions): MechanicalPlayed | null {
		const { budget = goalParticles, ...at } = options;
		if (!(budget >= 10 && budget <= goalParticles))
			throw RangeError(`budget must be 10–${goalParticles}`);
		const strength =
			budget === goalParticles ? 1 : (budget - rounding) / goalParticles;
		this.once("collect-burst", { ...at, strength });
		return this.once("confetti", { ...at, strength });
	}

	/** Flash that runs along a polyline. */
	pulse(options: PathPulseOptions): PathPulse {
		return this.hold(new PathPulse(this.context, options));
	}
	/** Ring and burst of a spring. */
	spring(options: SpringOptions): SpringEffect {
		return this.hold(new SpringEffect(this.context, options));
	}
	/** Air that streams inside a field. */
	airflow(options: AirflowOptions = {}): Airflow {
		return this.hold(new Airflow(this.context, options));
	}
	/** Arcs between two moving points. */
	magnet(options: MagneticFieldOptions = {}): MagneticField {
		return this.hold(new MagneticField(this.context, options));
	}
	/** Light ray along given segments. */
	beam(options: OpticalBeamOptions = {}): OpticalBeam {
		return this.hold(new OpticalBeam(this.context, options));
	}
	/** Wake of a body in a liquid. */
	wake(options: WakeOptions = {}): Wake {
		return this.hold(new Wake(this.context, options));
	}
	/** Ribbon behind a fast body. */
	trail(options: MotionTrailOptions = {}): MotionTrail {
		return this.hold(new MotionTrail(this.context, options));
	}

	/**
	 * Move and draw the handles. Call it before `ParticleStage.update` with the same seconds.
	 * With 0 seconds nothing advances, but changed positions show.
	 * @param time Time of the host after the step in seconds, such as the position in a recording. With it the
	 * lines that loop (air, magnetic arcs, light that runs along a beam) take their phase from this time and not from
	 * the seconds they counted, so the same moment looks the same after a jump. Leave it out for a host without a
	 * time of its own.
	 */
	update(seconds: number, time?: number): void {
		if (this.disposed) return;
		if (!(seconds >= 0 && Number.isFinite(seconds)))
			throw RangeError("seconds must be 0 or above");
		if (time !== undefined && !Number.isFinite(time))
			throw RangeError("time must be finite");
		for (const handle of this.handles) {
			handle.step(this.paused ? 0 : seconds, this.paused, time);
			if (!handle.active) this.handles.delete(handle);
		}
		this.ribbons.begin();
		for (const handle of this.handles) handle.render();
		this.ribbons.commit();
	}
	/** Hold the handles and their emission. Particles that already fly belong to the time of the stage. */
	pause(): void {
		this.paused = true;
	}
	/** Continue after `pause` without catching up. */
	resume(): void {
		this.paused = false;
	}
	/** Fade out every handle. Each one can start again. */
	stop(): void {
		for (const handle of this.handles) handle.stop();
	}
	/**
	 * Remove one-shot effects and timed pulses at once, and let lasting handles continue without a jump. Use it for
	 * a seek or a restart. When the stage is cleared as well, clear the stage first.
	 */
	clear(): void {
		if (this.disposed) return;
		for (const effect of this.played) effect.kill();
		this.played.length = 0;
		for (const handle of this.handles)
			if (handle instanceof PathPulse && handle.timed) {
				handle.dispose();
				this.handles.delete(handle);
			} else handle.reset();
	}
	/** Change how many lines and points are drawn. Times stay as they are. Set the particles with `ParticleStage.setBudget`. */
	setQuality(quality: MechanicalQuality): void {
		const detail = details[quality];
		if (detail === undefined) throw RangeError(`Unknown quality ${quality}`);
		this.context.detail = detail;
	}
	/** Counters of the effects of this object, and of everything in the stage. */
	getStatistics() {
		if (!this.disposed) this.prune();
		let detached = 0;
		for (const handle of this.handles) if (!handle.attached) detached++;
		const { effects, particles } = this.disposed
			? { effects: 0, particles: 0 }
			: this.stage.getStatistics();
		return {
			/** Lasting effects and running pulses. */
			handles: this.handles.size,
			/** Handles whose parent object is not in the scene. */
			detached,
			/** One-shot effects of this object that still play. */
			oneShots: this.played.length,
			/** Effects and trails that found no room so far. */
			dropped: this.dropped,
			/** All effects in the stage. */
			effects,
			/** All particles in the stage. */
			particles,
			/** Vertices of the lines in the last update. */
			vertices: this.ribbons.used,
			/** Vertices that fit in the pooled buffer. */
			capacity: this.ribbons.capacity,
			/** How often the pooled buffer grew. */
			growths: this.ribbons.growths,
		};
	}
	/** End all effects and free the buffer and the material. The stage stays with the host. Safe to call more than once. */
	dispose(): void {
		if (this.disposed) return;
		for (const handle of this.handles) handle.dispose();
		this.handles.clear();
		try {
			for (const effect of this.played) effect.kill();
		} catch {
			// The stage was disposed first, and its effects with it.
		}
		this.played.length = 0;
		this.disposed = true;
		this.object.removeFromParent();
		this.ribbons.dispose();
	}

	private hold<T extends MechanicalHandle>(handle: T): T {
		if (this.disposed) throw Error("Mechanical effects disposed");
		this.handles.add(handle);
		return handle;
	}
	private once(
		effect: MechanicalSource,
		options: MechanicalContact & {
			strength?: number;
			scale?: number;
			colors?: readonly string[];
		},
	): MechanicalPlayed | null {
		if (this.disposed) throw Error("Mechanical effects disposed");
		const { point, normal, ...rest } = options;
		if (!finitePoint(point)) return null;
		const stands =
			finitePoint(normal) && Math.hypot(...normal) > 1e-6
				? normal
				: ([0, 1, 0] as const);
		return this.launch(() =>
			this.stage.play(effect, { ...rest, position: point, normal: stands }),
		);
	}
	private launch(start: () => MechanicalPlayed): MechanicalPlayed | null {
		if (this.played.length >= this.maxOneShots) this.prune();
		if (this.played.length >= this.maxOneShots) {
			this.dropped++;
			return null;
		}
		const played = this.attempt(start);
		if (played) this.played.push(played);
		return played;
	}
	/** Forget one-shot effects that have ended. */
	private prune() {
		let kept = 0;
		for (const effect of this.played)
			if (effect.playing) this.played[kept++] = effect;
		this.played.length = kept;
	}
	private attempt<T>(start: () => T): T | null {
		try {
			return start();
		} catch (error) {
			// The stage reports a full pool as "Effect limit 512" or "Trail limit 64".
			if (!/^(Effect|Trail) limit \d+$/.test(String(error))) throw error;
			this.dropped++;
			return null;
		}
	}
	private shows(object: Object3D): boolean {
		let root: Object3D = this.object;
		while (root.parent) root = root.parent;
		// Without a scene of its own the object only needs a parent.
		if (root === this.object) return object.parent !== null;
		let node: Object3D | null = object;
		while (node && node !== root) node = node.parent;
		return node === root;
	}
}
