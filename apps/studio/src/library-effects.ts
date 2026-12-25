// The Studio library: layered effects, particle effects and sculpted ultimates behind the same fields.
import { ultimateSkills } from "@genavfx/combat";
import {
	type Effect,
	type ParticleDocument,
	type ParticleStage,
	particlePresets,
	presets,
	type Runtime,
} from "@genavfx/core";
import { firstSummon } from "../../../packages/three/src/summon/first-summon";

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
/** An ultimate drawn by code. It has no document, so it cannot be exported, and its seed has no use. */
export interface SummonItem {
	id: string;
	name: string;
	category: string;
	seed: number;
	duration: number;
	loop: boolean;
	/** Its place in `ultimateSkills`. */
	ultimate: number;
}
export type LibraryEffect = Effect | ParticleItem | SummonItem;

export const isParticles = (effect: LibraryEffect): effect is ParticleItem =>
	"particles" in effect;
export const isSummon = (effect: LibraryEffect): effect is SummonItem =>
	"ultimate" in effect;
/** Whether the effect has the layers and parameters of an effect document. */
export const isLayered = (effect: LibraryEffect): effect is Effect =>
	!isParticles(effect) && !isSummon(effect);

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

/** The ultimates that are sculpted forms. They come last in the list of skills. */
export const summons: SummonItem[] = ultimateSkills
	.map((name, ultimate) => ({
		id: name.toLowerCase().replaceAll(" ", "-"),
		name,
		category: "summon",
		seed: 1,
		duration: 3,
		loop: false,
		ultimate,
	}))
	.slice(firstSummon);

/** In the order of the filmstrip, which starts with the summoned skills. */
export const library: LibraryEffect[] = [
	...summons,
	...presets,
	...Object.values(particlePresets).map((document) => particleItem(document)),
];

export const tags = (effect: LibraryEffect): string[] =>
	isLayered(effect) ? (effect.metadata?.tags ?? []) : [];

/**
 * Read an effect document, a particle document or an autosaved draft of any effect.
 * @throws A string or an Error that says why the text is not valid.
 */
export function readEffect(
	text: string,
	runtime: Runtime,
	stage: ParticleStage,
): LibraryEffect {
	const data = JSON.parse(text);
	const summon = summons.find((e) => e.ultimate === data?.ultimate);
	if (summon) return { ...summon, loop: data.loop === true };
	const particles = data?.particles ?? (data?.emitters ? data : undefined);
	if (!particles) return runtime.loadEffect(text);
	stage.define(particles);
	return particleItem(
		particles,
		Number.isInteger(data.seed) ? data.seed >>> 0 : undefined,
	);
}

/** Name and text of the exported file. */
export function exported(
	effect: Effect | ParticleItem,
): [name: string, json: string] {
	return isParticles(effect)
		? [`${effect.id}.particles.json`, JSON.stringify(effect.particles, null, 2)]
		: [`${effect.id}.genavfx.json`, JSON.stringify(effect, null, 2)];
}
