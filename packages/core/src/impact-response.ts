import type { ParticleSource } from "./attached-emitter";

/** How a surface answers a hit. All fields are plain data, so a game can keep a table of its own. */
export interface ImpactMaterial {
	/** Id or document of a one-shot effect whose +Y points along the contact normal. */
	effect: ParticleSource;
	/** Palette of `#RRGGBB` colors that replaces the authored one. */
	colors?: readonly string[];
	/** Impulses that give the weakest and the strongest answer. Below the first one nothing is shown. */
	impulse: readonly [softest: number, hardest: number];
	/** `strength` of the effect at both ends, 0–8. */
	strength: readonly [number, number];
	/** `scale` of the effect at both ends, above 0. */
	scale: readonly [number, number];
}

/** Name of a bundled `ImpactMaterial`. */
export type ImpactMaterialName = "wood" | "metal" | "rubber";

/** What to play for one hit. Pass it to `MechanicalEffects.impact`, or spread it into `ParticleStage.play`. */
export interface ImpactResponse {
	effect: ParticleSource;
	strength: number;
	scale: number;
	colors?: readonly string[];
}

/** Soft dust for wood, bright flecks for metal and a round puff for rubber. Impulses are in N·s for bodies of about 1 kg. */
export const impactMaterials: Readonly<
	Record<ImpactMaterialName, ImpactMaterial>
> = {
	wood: {
		effect: "wood-dust",
		impulse: [0.3, 9],
		strength: [0.45, 1.7],
		scale: [0.55, 1.15],
	},
	metal: {
		effect: "snap-sparks",
		impulse: [0.25, 8],
		strength: [0.4, 1.8],
		scale: [0.5, 1.1],
	},
	rubber: {
		effect: "rubber-puff",
		impulse: [0.4, 10],
		strength: [0.5, 1.5],
		scale: [0.6, 1.2],
	},
};

/**
 * Turn a measured impulse into an effect of bounded strength.
 * @param material Bundled name or a table entry of your own.
 * @param impulse Size of the impulse in the unit of the entry. The answer grows with its square root and stops
 * at the hardest one, so an outlier of the physics cannot flood the screen.
 * @returns The effect to play, or `null` for a touch below the softest impulse or a value that is not finite.
 * @throws RangeError for an unknown name or an entry whose ranges are not usable.
 */
export function impactResponse(
	material: ImpactMaterialName | ImpactMaterial,
	impulse: number,
): ImpactResponse | null {
	const entry =
		typeof material === "string" ? impactMaterials[material] : material;
	if (!entry) throw RangeError(`Unknown impact material ${material}`);
	const [softest, hardest] = entry.impulse;
	const [weak, strong] = entry.strength;
	const [small, large] = entry.scale;
	if (!(softest >= 0 && hardest > softest && Number.isFinite(hardest)))
		throw RangeError("impulse needs two growing numbers");
	if (!(weak >= 0 && weak <= 8 && strong >= 0 && strong <= 8))
		throw RangeError("strength must be 0–8");
	if (!(small > 0 && large > 0 && Number.isFinite(small + large)))
		throw RangeError("scale must be above 0");
	if (!(Number.isFinite(impulse) && impulse >= softest)) return null;
	const share = Math.sqrt(
		Math.min(1, (impulse - softest) / (hardest - softest)),
	);
	return {
		effect: entry.effect,
		strength: weak + (strong - weak) * share,
		scale: small + (large - small) * share,
		colors: entry.colors,
	};
}
