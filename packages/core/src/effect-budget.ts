import type { ParticleSource } from "./attached-emitter";
import type { ParticleEffect, ParticleStage, PlayOptions } from "./particles";
import { QualityController, type QualityPolicy } from "./quality";

/** Levels from the least to the most work. */
export const effectLevels = ["low", "medium", "high", "ultra"] as const;
/** Level of an `EffectBudget`. */
export type EffectLevel = (typeof effectLevels)[number];
/** What a level allows. */
export interface EffectLimits {
	/** Share of the authored particles, 0–1. */
	density: number;
	/** Most living particles, apart from those of essential effects. */
	maxParticles: number;
	/** Meters up to which effects of normal priority keep all their particles. */
	near: number;
	/** Meters from which effects of normal priority are left out. */
	far: number;
}
/**
 * What an effect is worth. `essential` ones are never thinned or dropped. `important` ones thin out last and reach
 * twice as far as `normal` ones, `ambient` ones give way first.
 */
export type EffectPriority = "essential" | "important" | "normal" | "ambient";

/** Levels for computers. */
export const desktopEffects: Readonly<Record<EffectLevel, EffectLimits>> = {
	low: { density: 0.45, maxParticles: 600, near: 18, far: 45 },
	medium: { density: 0.7, maxParticles: 1500, near: 28, far: 75 },
	high: { density: 1, maxParticles: 4000, near: 45, far: 120 },
	ultra: { density: 1, maxParticles: 10000, near: 80, far: 250 },
};
/** Levels for phones and tablets, whose graphics chips suffer most from many large transparent sprites. */
export const mobileEffects: Readonly<Record<EffectLevel, EffectLimits>> = {
	low: { density: 0.3, maxParticles: 220, near: 12, far: 30 },
	medium: { density: 0.5, maxParticles: 450, near: 16, far: 40 },
	high: { density: 0.75, maxParticles: 900, near: 24, far: 60 },
	ultra: { density: 1, maxParticles: 1600, near: 35, far: 90 },
};

/** Options of `EffectBudget`. */
export interface EffectBudgetOptions {
	/** Defaults to `desktopEffects`. `mobileEffects` are the smaller ones. */
	levels?: Readonly<Record<EffectLevel, EffectLimits>>;
	/** Level to start with, and the highest that `adaptive` goes to. Defaults to `high`. */
	level?: EffectLevel;
	/** Follow the frame times given to `record`. Defaults to false. */
	adaptive?: boolean;
	/** Frame rate that `adaptive` aims for, 1–240. Defaults to 60. */
	targetFPS?: number;
}

/** Share of the limit from which a priority gives way, and how far it reaches compared with `normal`. */
const priorities = {
	important: { from: 0.8, reach: 2 },
	normal: { from: 0.55, reach: 1 },
	ambient: { from: 0.3, reach: 0.6 },
} as const;
/** An effect with less than this share is left out, because a few lone particles look like a mistake. */
const least = 0.12;

function rankOf(level: EffectLevel): number {
	const rank = effectLevels.indexOf(level);
	if (rank < 0) throw RangeError(`Unknown level ${level}`);
	return rank;
}

/**
 * Decides how many particles an effect may have: from the level, from how full the stage is, from the distance and
 * from what the effect is worth. With `adaptive` the level follows measured frame times, within about half a second
 * when they are too long and slowly when they are fine again.
 */
export class EffectBudget {
	private readonly controller = new QualityController();
	private readonly policy: QualityPolicy;
	private levels: Readonly<Record<EffectLevel, EffectLimits>>;
	private highest: number;
	private load = 0;

	/** @throws RangeError for an unknown level or a frame rate outside its range. */
	constructor(options: EffectBudgetOptions = {}) {
		const { targetFPS = 60, adaptive = false } = options;
		if (!(targetFPS >= 1 && targetFPS <= 240))
			throw RangeError("targetFPS must be 1–240");
		this.levels = options.levels ?? desktopEffects;
		// Only the first two are read by the controller.
		this.policy = {
			quality: adaptive ? "Auto" : "Ultra",
			targetFPS,
			maxParticles: 0,
			maxActiveEffects: 1,
			maxDrawCalls: 1,
		};
		this.highest = this.controller.tier = rankOf(options.level ?? "high");
	}
	/** Present level. */
	get level(): EffectLevel {
		return effectLevels[this.controller.tier];
	}
	/** Limits of the present level. */
	get limits(): EffectLimits {
		return this.levels[this.level];
	}
	/** Smoothed frame time in milliseconds, or 0 before the first one. */
	get frameMs(): number {
		return this.controller.frameMs;
	}
	/** Change to a level at once, and forget the measured times. It is also the highest one from now on. */
	setLevel(level: EffectLevel): void {
		const rank = rankOf(level);
		this.controller.reset("Auto");
		this.highest = this.controller.tier = rank;
	}
	/**
	 * Report the time between two frames. Without `adaptive` it is only measured.
	 * @returns Whether the level changed.
	 * @throws RangeError if negative or not finite.
	 */
	record(milliseconds: number): boolean {
		const before = this.controller.tier;
		this.controller.sample(milliseconds, this.policy);
		if (this.controller.tier > this.highest)
			this.controller.tier = this.highest;
		return this.controller.tier !== before;
	}
	/** Give the limits of the level to a stage, and read how full it is. Call it once per frame. */
	apply(stage: Pick<ParticleStage, "setBudget" | "getStatistics">): void {
		const { density, maxParticles } = this.limits;
		stage.setBudget(density, maxParticles);
		this.observe(stage.getStatistics().particles);
	}
	/** Report the number of living particles, when it is not read by `apply`. */
	observe(particles: number): void {
		const { maxParticles } = this.limits;
		this.load = maxParticles > 0 ? Math.max(0, particles) / maxParticles : 1;
	}
	/**
	 * Share of its particles that an effect may have, 0–1, on top of the density of the level.
	 * @param distance Meters between the effect and what the player looks at. Defaults to 0.
	 * @returns 0 when it is better left out.
	 */
	shareOf(priority: EffectPriority, distance = 0): number {
		if (priority === "essential") return 1;
		const { from, reach } = priorities[priority];
		const { near, far } = this.limits;
		const room = Math.min(1, (1 - this.load) / (1 - from));
		const sight = Math.min(
			1,
			(far * reach - distance) / Math.max(1e-6, (far - near) * reach),
		);
		const share = Math.max(0, room) * Math.max(0, sight);
		return share >= least ? share : 0;
	}
	/**
	 * Play an effect with the share that it may have.
	 * @returns `null` when it was left out.
	 */
	play(
		stage: ParticleStage,
		effect: ParticleSource,
		priority: EffectPriority,
		options: PlayOptions = {},
		distance = 0,
	): ParticleEffect | null {
		const share = this.shareOf(priority, distance);
		if (!share) return null;
		return stage.play(effect, {
			...options,
			density: share * (options.density ?? 1),
			essential: priority === "essential" || options.essential,
		});
	}
}
