import {
	AttachedEmitter,
	type MountPose,
	type ParticleSource,
} from "../attached-emitter";
import type { ParticleStage, Triple } from "../particles";
import { densityOf, type TemporalQuality } from "./temporal-quality";

/** One looping effect of an `AmbientPreset`. */
export interface AmbientLayer {
	/** Id or document of a looping effect. */
	effect: ParticleSource;
	/** Place in the frame of the anchor: +X right, +Y up, −Z ahead. Defaults to the anchor. */
	offset?: Triple;
	/** Direction that the effect blows in, in the same frame. Defaults to +Y. */
	direction?: Triple;
	scale?: number;
	/** Energy at intensity 1, 0–8. */
	strength?: number;
	colors?: readonly string[];
}
/** Air of a place. Plain data, so a game can have its own. */
export interface AmbientPreset {
	layers: readonly AmbientLayer[];
	/** Seconds that the effects run ahead of a moving anchor, so that it moves into them. */
	lead: number;
}
/** Name of a bundled `AmbientPreset`. */
export type AmbientPresetName =
	| "jungle-mist"
	| "blowing-sand"
	| "autumn-leaves"
	| "steam"
	| "city-streaks"
	| "orbital-dust";

/** Air around a moving anchor. Most reuse a particle preset that also exists on its own. */
export const ambientPresets: Readonly<
	Record<AmbientPresetName, AmbientPreset>
> = {
	"jungle-mist": {
		lead: 0.7,
		layers: [-5, 0, 5].map((x, i) => ({
			effect: "water-mist",
			offset: [x, 0.1, i === 1 ? -5 : 0],
			scale: 5,
			strength: 0.3,
			colors: ["#cfe8d2", "#e4f5e6"],
		})),
	},
	"blowing-sand": {
		lead: 0.5,
		layers: [
			{ effect: "blowing-sand", offset: [-3, 1.4, 0], direction: [1, 0, 0.3] },
		],
	},
	"autumn-leaves": {
		lead: 0.8,
		layers: [{ effect: "autumn-leaves", offset: [0, 3, 0] }],
	},
	steam: {
		lead: 0.6,
		layers: [-4, 4].map((x) => ({
			effect: "steam-train",
			offset: [x, 0, 0],
			scale: 3,
			strength: 0.35,
		})),
	},
	"city-streaks": {
		lead: 0.5,
		layers: [-5, 5].map((x) => ({
			effect: "wind-streak",
			offset: [x, 2.6, 0],
			direction: [0, 0, 1],
			scale: 1.4,
			colors: x < 0 ? ["#59e1ff", "#ffffff"] : ["#ff6ad5", "#ffffff"],
		})),
	},
	"orbital-dust": {
		lead: 0.6,
		layers: [
			{
				effect: "floating-dust",
				offset: [0, 2, 0],
				scale: 1.3,
				strength: 3,
				colors: ["#bfe9ff", "#ffffff", "#c9b8ff"],
			},
		],
	},
};

/** Options of `AmbientEmitter`. */
export interface AmbientEmitterOptions {
	quality?: TemporalQuality;
	reducedMotion?: boolean;
	/** Share of the preset, 0–1. Defaults to 1. */
	intensity?: number;
	/** Seed of the first layer. The others count on from it. Defaults to 1. */
	seed?: number;
}

/**
 * Keeps the air of a preset around an anchor that moves, such as a player or a camera. Particles belong to the world
 * and stay behind. When the origin of the world shifts, use a `ShiftableStage`. The air has no reverse: while a time
 * runs backward, leave the stage alone or clear it, and the loops start again with the next update.
 */
export class AmbientEmitter {
	private readonly emitters: { emitter: AttachedEmitter; strength: number }[];
	private readonly pose: {
		position: [number, number, number];
		rotation: readonly [number, number, number, number];
	} = { position: [0, 0, 0], rotation: [0, 0, 0, 1] };
	private present = false;
	private density: number;
	private reduced: boolean;
	private level: number;
	private readonly lead: number;

	/**
	 * @param stage A `ParticleStage` or a `ShiftableStage`. The host owns it.
	 * @param preset Bundled name or an entry of your own.
	 * @throws RangeError for an unknown name.
	 */
	constructor(
		stage: Pick<ParticleStage, "play" | "trail">,
		preset: AmbientPresetName | AmbientPreset,
		options: AmbientEmitterOptions = {},
	) {
		const entry = typeof preset === "string" ? ambientPresets[preset] : preset;
		if (!entry) throw RangeError(`Unknown ambient preset ${preset}`);
		this.lead = entry.lead;
		this.density = densityOf(options.quality ?? "high");
		this.reduced = options.reducedMotion ?? false;
		this.level = limited(options.intensity ?? 1);
		this.emitters = entry.layers.map(
			({ effect, strength = 1, ...look }, i) => ({
				strength,
				emitter: new AttachedEmitter(
					stage,
					effect,
					() => (this.present ? this.pose : null),
					{ ...look, seed: ((options.seed ?? 1) + i) >>> 0, strength: 0 },
				),
			}),
		);
		this.tune();
	}
	/** Change the number of particles. */
	setQuality(quality: TemporalQuality): void {
		this.density = densityOf(quality);
		this.tune();
	}
	/** Fewer and slower particles. */
	setReducedMotion(reduced: boolean): void {
		this.reduced = reduced;
		this.tune();
	}
	/** Fade the air in or out, 0–1, for example across a portal. Particles in flight finish. */
	setIntensity(intensity: number): void {
		this.level = limited(intensity);
		this.tune();
	}
	/**
	 * Follow the anchor. Call once per frame before the update of the stage.
	 * @param anchor World pose, or `null` while there is none, which pauses the air.
	 * @param velocity World velocity of the anchor in m/s. The effects run ahead by it.
	 */
	update(
		anchor: (Pick<MountPose, "position"> & Partial<MountPose>) | null,
		velocity: Triple = [0, 0, 0],
	): void {
		this.present = anchor !== null;
		if (anchor) {
			for (let i = 0; i < 3; i++)
				this.pose.position[i] = anchor.position[i] + velocity[i] * this.lead;
			this.pose.rotation = anchor.rotation ?? [0, 0, 0, 1];
		}
		for (const { emitter } of this.emitters) emitter.update();
	}
	/** The anchor jumped. No streaks come from the way. Not needed for a shift of the origin. */
	reset(): void {
		for (const { emitter } of this.emitters) emitter.reset();
	}
	/** End for good. With `now` false, living particles finish. Safe to call more than once. */
	dispose(now = true): void {
		for (const { emitter } of this.emitters)
			if (now) emitter.dispose();
			else emitter.release();
	}

	private tune() {
		const share = this.density * this.level * (this.reduced ? 0.4 : 1);
		for (const { emitter, strength } of this.emitters)
			emitter.setStrength(Math.min(8, strength * share));
	}
}
const limited = (value: number) => (value > 0 ? Math.min(1, value) : 0);
