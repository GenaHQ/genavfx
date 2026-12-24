import {
	AttachedEmitter,
	type AttachedEmitterOptions,
	type BodyMotion,
	type MountSource,
	type ParticleSource,
} from "./attached-emitter";
import type { ParticleStage, Triple } from "./particles";

/** Options of `AttachedEmitterSet.swap`. */
export interface SwapOptions extends AttachedEmitterOptions {
	/** One-shot effect played at the mount for the swap, with the `scale` and the `seed` of the new effect. */
	burst?: ParticleSource;
}

/**
 * Attached emitters by key, such as the socket ids of a vehicle. Every key holds at most one emitter, so
 * attaching, swapping and detaching over and over uses no more effects than there are keys, apart from those
 * that still finish.
 */
export class AttachedEmitterSet<Key = string> {
	private readonly emitters = new Map<Key, AttachedEmitter>();

	constructor(private readonly stage: Pick<ParticleStage, "play" | "trail">) {}

	/** Number of keys with an emitter. */
	get size(): number {
		return this.emitters.size;
	}
	/** The emitter of a key. */
	get(key: Key): AttachedEmitter | undefined {
		return this.emitters.get(key);
	}
	/** The keys with an emitter. */
	keys(): IterableIterator<Key> {
		return this.emitters.keys();
	}
	/**
	 * Put an effect on a mount under a key. An emitter that the key already has is released first, so its living
	 * particles finish.
	 */
	attach(
		key: Key,
		effect: ParticleSource,
		mount: MountSource | null,
		options: AttachedEmitterOptions = {},
	): AttachedEmitter {
		const emitter = new AttachedEmitter(this.stage, effect, mount, options);
		this.emitters.get(key)?.release();
		this.emitters.set(key, emitter);
		return emitter;
	}
	/**
	 * Replace the effect of a key and keep its mount, for example when another module goes into a socket.
	 * The particles of the old effect finish. All options are those of the new effect.
	 * @returns The new emitter, or `null` for a key without one.
	 */
	swap(
		key: Key,
		effect: ParticleSource,
		options: SwapOptions = {},
	): AttachedEmitter | null {
		const old = this.emitters.get(key);
		if (!old) return null;
		const { burst, ...rest } = options;
		const emitter = this.attach(key, effect, old.mount, rest);
		if (burst) emitter.burst(burst, { scale: rest.scale, seed: rest.seed });
		return emitter;
	}
	/**
	 * Remove the emitter of a key, for example when a part comes off. Its living particles finish where they are.
	 * @returns False for a key without one.
	 */
	detach(key: Key): boolean {
		const emitter = this.emitters.get(key);
		emitter?.release();
		return this.emitters.delete(key);
	}
	/**
	 * Update every emitter. Call once per frame before `ParticleStage.update`.
	 * @param motion As for `AttachedEmitter.update`: a velocity or the motion of the one body that carries every
	 * mount, or a function that gives either per key when the mounts sit on different bodies.
	 */
	update(
		motion?:
			| Triple
			| BodyMotion
			| ((key: Key) => Triple | BodyMotion | undefined),
	): void {
		for (const [key, emitter] of this.emitters)
			emitter.update(typeof motion === "function" ? motion(key) : motion);
	}
	/** Call after everything jumped: a teleport, a respawn, a rebuild or a replay seek. */
	reset(): void {
		for (const emitter of this.emitters.values()) emitter.reset();
	}
	/** Remove every emitter with its particles at once. The set can be used again. */
	dispose(): void {
		for (const emitter of this.emitters.values()) emitter.dispose();
		this.emitters.clear();
	}
}
