import { Group } from "three";
import type {
	TemporalEffect,
	TemporalPoint,
	TemporalQuality,
	TemporalStatistics,
} from "./temporal-effect";

/** Passes the settings of a game on to all of its temporal effects at once. */
export class TemporalGroup {
	/** Add it to the scene itself, without a transform on it or its parents. */
	readonly object = new Group();
	private readonly effects = new Set<TemporalEffect>();
	private quality: TemporalQuality;
	private reduced: boolean;

	constructor(
		options: { quality?: TemporalQuality; reducedMotion?: boolean } = {},
	) {
		this.quality = options.quality ?? "high";
		this.reduced = options.reducedMotion ?? false;
	}
	/** Take an effect over. It gets the quality and the motion of the group, and the group disposes it. */
	add<T extends TemporalEffect>(effect: T): T {
		effect.setQuality(this.quality);
		effect.setReducedMotion(this.reduced);
		this.effects.add(effect);
		this.object.add(effect.object);
		return effect;
	}
	/** Dispose one effect. */
	remove(effect: TemporalEffect): void {
		if (this.effects.delete(effect)) effect.dispose();
	}
	setQuality(quality: TemporalQuality): void {
		for (const effect of this.effects) effect.setQuality(quality);
		this.quality = quality;
	}
	setReducedMotion(reduced: boolean): void {
		this.reduced = reduced;
		for (const effect of this.effects) effect.setReducedMotion(reduced);
	}
	/** The origin of the world moved: a thing at `p` is now at `p + offset`. */
	rebase(offset: TemporalPoint): void {
		for (const effect of this.effects) effect.rebase(offset);
	}
	/** Forget the past of every effect. */
	reset(): void {
		for (const effect of this.effects) effect.reset();
	}
	/** Sum of what the effects draw in the next frame. */
	getStatistics(): TemporalStatistics {
		const sum = { instances: 0, drawCalls: 0, triangles: 0 };
		for (const effect of this.effects) {
			const { instances, drawCalls, triangles } = effect.getStatistics();
			sum.instances += instances;
			sum.drawCalls += drawCalls;
			sum.triangles += triangles;
		}
		return sum;
	}
	/** Dispose every effect. Safe to call more than once. */
	dispose(): void {
		for (const effect of this.effects) effect.dispose();
		this.effects.clear();
		this.object.removeFromParent();
	}
}
