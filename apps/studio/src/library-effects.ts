// The Studio library: layered effects and particle effects behind the same fields.
import {
	type Effect,
	type ParticleDocument,
	type ParticleStage,
	particlePresets,
	presets,
	type Runtime,
} from "@genavfx/core";

/** A particle document with the fields that the panels read from every effect. */
export interface ParticleItem {
	id: string;
	name: string;
	category: string;
	seed: number;
	/** Seconds until the last particle of a one-shot is gone, or the part of a loop that the timeline shows. */
	duration: number;
	loop: boolean;
	particles: ParticleDocument;
}
export type LibraryEffect = Effect | ParticleItem;

export const isParticles = (effect: LibraryEffect): effect is ParticleItem =>
	"particles" in effect;

export function particleItem(
	particles: ParticleDocument,
	seed = 1,
): ParticleItem {
	const { id, name, category, emitters } = particles;
	const loop = emitters.some((e) => e.loop);
	const end = Math.max(
		...emitters.map((e) => (e.delay ?? 0) + (e.duration ?? 0) + e.lifetime[1]),
	);
	return {
		id,
		name,
		category,
		seed,
		// A loop needs one lifetime to fill up and some more to be watched.
		duration: loop ? Math.max(3, Math.min(8, 2 * end)) : end,
		loop,
		particles,
	};
}

export const library: LibraryEffect[] = [
	...presets,
	...Object.values(particlePresets).map((document) => particleItem(document)),
];

export const tags = (effect: LibraryEffect): string[] =>
	isParticles(effect) ? [] : (effect.metadata?.tags ?? []);

/**
 * Read an effect document, a particle document or an autosaved draft of either.
 * @throws A string or an Error that says why the text is not valid.
 */
export function readEffect(
	text: string,
	runtime: Runtime,
	stage: ParticleStage,
): LibraryEffect {
	const data = JSON.parse(text);
	const particles = data?.particles ?? (data?.emitters ? data : undefined);
	if (!particles) return runtime.loadEffect(text);
	stage.define(particles);
	return particleItem(
		particles,
		Number.isInteger(data.seed) ? data.seed >>> 0 : undefined,
	);
}

/** Name and text of the exported file. */
export function exported(effect: LibraryEffect): [name: string, json: string] {
	return isParticles(effect)
		? [`${effect.id}.particles.json`, JSON.stringify(effect.particles, null, 2)]
		: [`${effect.id}.genavfx.json`, JSON.stringify(effect, null, 2)];
}
