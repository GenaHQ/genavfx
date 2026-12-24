import type { ParticleSource } from "../attached-emitter";
import type { ParticleEffect, ParticleStage, Triple } from "../particles";
import { densityOf, type TemporalQuality } from "./temporal-quality";

/** How a ground answers a step. Plain data, so a game can keep a table of its own. */
export interface FootSurface {
	/** Palette of `#RRGGBB` colors, taken from the ground. */
	colors: readonly string[];
	/** Energy of a step at strength 1, 0–8. Hard ground gives little dust. */
	strength: number;
	/** Size multiplier. */
	scale: number;
	/** Id or document of a one-shot effect. Defaults to `foot-strike`. */
	effect?: ParticleSource;
}
/** Name of a bundled `FootSurface`. */
export type FootSurfaceName = "soil" | "sand" | "grass" | "stone" | "metal";

/** Dust in the color of common grounds. */
export const footSurfaces: Readonly<Record<FootSurfaceName, FootSurface>> = {
	soil: { colors: ["#a98258", "#c9a67a"], strength: 1, scale: 1 },
	sand: { colors: ["#ecca8f", "#f6dfb4"], strength: 1.5, scale: 1.15 },
	grass: { colors: ["#7fb35a", "#b9a878"], strength: 0.8, scale: 0.9 },
	stone: { colors: ["#c9c6bd", "#e8e5dc"], strength: 0.6, scale: 0.8 },
	metal: { colors: ["#bcd3e0", "#ffffff"], strength: 0.45, scale: 0.7 },
};

/** A confirmed contact of a foot, a hoof or a wheel with the ground. */
export interface FootContact {
	/** World position of the contact. */
	position: Triple;
	/** Normal of the ground there. Defaults to +Y. */
	normal?: Triple;
	/** World velocity of the body in m/s. The dust inherits a part of it. */
	velocity?: Triple;
	/** Bundled name or an entry of your own. Defaults to `soil`. */
	surface?: FootSurfaceName | FootSurface;
	/** Force of the step as a multiplier, for example more for a landing. Defaults to 1. */
	strength?: number;
	/** Unsigned 32-bit seed, such as the one of a `TemporalMoment`. By default the stage picks the next one. */
	seed?: number;
}
/** Options of `FootImpacts`. */
export interface FootImpactsOptions {
	quality?: TemporalQuality;
	reducedMotion?: boolean;
}

/** Plays dust where the host reports that a foot touched the ground. It never guesses a contact from an animation. */
export class FootImpacts {
	private density: number;
	private reduced: boolean;
	private omitted = 0;

	/** @param stage A `ParticleStage` or a `ShiftableStage`. The host owns it. */
	constructor(
		private readonly stage: Pick<ParticleStage, "play">,
		options: FootImpactsOptions = {},
	) {
		this.density = densityOf(options.quality ?? "high");
		this.reduced = options.reducedMotion ?? false;
	}
	/** Contacts that found no room in the stage. */
	get dropped(): number {
		return this.omitted;
	}
	/** Change the number of particles. */
	setQuality(quality: TemporalQuality): void {
		this.density = densityOf(quality);
	}
	/** Fewer and slower particles. */
	setReducedMotion(reduced: boolean): void {
		this.reduced = reduced;
	}
	/**
	 * Show one contact.
	 * @returns The effect, or `null` when the quality is `off`, the position is unusable or the stage is full.
	 * @throws RangeError for an unknown surface name.
	 */
	contact(contact: FootContact): ParticleEffect | null {
		const { position, normal, velocity, surface = "soil", seed } = contact;
		const entry = typeof surface === "string" ? footSurfaces[surface] : surface;
		if (!entry) throw RangeError(`Unknown surface ${surface}`);
		const energy =
			entry.strength *
			Math.max(0, contact.strength ?? 1) *
			this.density *
			(this.reduced ? 0.4 : 1);
		if (!(energy > 0 && usable(position))) return null;
		try {
			const effect = this.stage.play(entry.effect ?? "foot-strike", {
				position,
				normal:
					normal && usable(normal) && Math.hypot(...normal) > 1e-6
						? normal
						: [0, 1, 0],
				strength: Math.min(8, energy),
				scale: entry.scale,
				colors: entry.colors,
				seed,
			});
			if (velocity && usable(velocity)) effect.setVelocity(velocity);
			return effect;
		} catch (error) {
			// The stage reports a full pool as "Effect limit 512".
			if (!/^Effect limit \d+$/.test(String(error))) throw error;
			this.omitted++;
			return null;
		}
	}
}
const usable = (v: Triple) => Number.isFinite(v[0] + v[1] + v[2]);
