import {
	QualityController,
	type QualityPolicy,
	type View,
	validate,
} from "./quality";

export type { Quality, QualityPolicy, View } from "./quality";

import type { PresetMetadata, Shape } from "./catalog";

export { type PresetMetadata, presets, type Shape } from "./catalog";

import init, { World } from "./generated/genavfx_wasm.js";
import { ParticleStage } from "./particles";
import { Swarm, type SwarmOptions } from "./swarm";

export {
	AttachedEmitter,
	type AttachedEmitterOptions,
	type BodyMotion,
	type BurstOptions,
	type MountPose,
	type MountSource,
	type ParticleSource,
	pointVelocity,
} from "./attached-emitter";
export { AttachedEmitterSet, type SwapOptions } from "./attached-emitter-set";
export {
	desktopEffects,
	EffectBudget,
	type EffectBudgetOptions,
	type EffectLevel,
	type EffectLimits,
	type EffectPriority,
	effectLevels,
	mobileEffects,
} from "./effect-budget";
export {
	EffectSequence,
	type SequenceOptions,
	SequencePlayer,
	type SequenceRun,
	type SequenceStep,
} from "./effect-sequence";
export { fitScale } from "./fit-scale";
export {
	type ImpactMaterial,
	type ImpactMaterialName,
	type ImpactResponse,
	impactMaterials,
	impactResponse,
} from "./impact-response";
export {
	IntensityCurve,
	type IntensityCurveOptions,
	type IntensityEase,
	type IntensityKey,
} from "./intensity-curve";
export { LinkEmitter, type LinkEmitterOptions } from "./link-emitter";
export {
	type ParticleDocument,
	ParticleEffect,
	type ParticleEmitter,
	type ParticlePresetName,
	ParticleStage,
	ParticleTrail,
	type ParticleVolume,
	type PlayOptions,
	particlePresets,
	particleSprites,
	type Quadruple,
	type TrailOptions,
	type Triple,
} from "./particles";
export {
	Path,
	PathEmitter,
	type PathEmitterOptions,
	type PathPlace,
} from "./path-emitter";
export {
	type PresentationHost,
	type PresentationMoment,
	type PresentationSubmitOptions,
	PresentationTimeline,
	type PresentationTimelineOptions,
} from "./presentation-timeline";
export {
	Swarm,
	type SwarmOptions,
	type SwarmStyle,
	swarmStride,
	swarmStyles,
} from "./swarm";

/** Studio effect document. Rust rejects unknown fields and values outside the noted ranges. */
export interface Effect {
	/** Format version. */
	schemaVersion: "1.0";
	/** Identifier of 1–64 lowercase letters, digits or hyphens. */
	id: string;
	/** Display name of 1–80 characters. */
	name: string;
	/** Catalog category of 1–80 characters. */
	category: string;
	/** Length in seconds, from 0.1 to 60. */
	duration: number;
	/** Repeat after `duration`. Otherwise the effect emits nothing from that time on. */
	loop: boolean;
	/** Default unsigned 32-bit seed. `spawnEffect` can override it per instance. */
	seed: number;
	/** Base color as `#RRGGBB`. */
	color: string;
	/** Multiplier on the linear color, from 0 to 3. */
	intensity: number;
	/** Particle count at full quality, an integer from 1 to 2000. */
	emission: number;
	/** Procedural shape to simulate. */
	shape: Shape;
	/** Descriptive catalog data. Omit it rather than passing null. */
	metadata?: PresetMetadata;
}

/**
 * Load the Wasm module and create a runtime with its own world. Call `disposeRuntime` when finished.
 * @param bytes Wasm binary to use instead of fetching the bundled file. Ignored once the module has loaded.
 * @throws Error when WebAssembly is unavailable. Loading failures also reject.
 */
export async function createRuntime(bytes?: BufferSource): Promise<Runtime> {
	if (typeof WebAssembly === "undefined")
		throw Error("WebAssembly required for live effects");
	const { memory } = await init(bytes ? { module_or_path: bytes } : undefined);
	return new Runtime(memory);
}
/**
 * Load the Wasm module and create a stage for pooled particle effects. Call `dispose` when finished.
 * @param bytes Wasm binary to use instead of fetching the bundled file. Ignored once the module has loaded.
 * @throws Error when WebAssembly is unavailable. Loading failures also reject.
 */
export async function createParticleStage(
	bytes?: BufferSource,
): Promise<ParticleStage> {
	if (typeof WebAssembly === "undefined")
		throw Error("WebAssembly required for live effects");
	const { memory } = await init(bytes ? { module_or_path: bytes } : undefined);
	return new ParticleStage(memory);
}
/**
 * Load the Wasm module and create a flock. Invalid counts and styles reject with a string from Rust.
 * @param bytes Wasm module to use instead of loading the file next to the package.
 */
export async function createSwarm(
	options: SwarmOptions,
	bytes?: BufferSource,
): Promise<Swarm> {
	if (typeof WebAssembly === "undefined")
		throw Error("WebAssembly required for live effects");
	const { memory } = await init(bytes ? { module_or_path: bytes } : undefined);
	return new Swarm(memory, options);
}
function handle(id: number): number {
	if (!Number.isInteger(id) || id < 1 || id > 0xffffffff)
		throw RangeError("Invalid handle");
	return id;
}
/**
 * Owns one simulation world of up to 256 definitions and 256 instances. Create it with `createRuntime`.
 * Handles must be integers from 1 to 4294967295 or a RangeError is thrown. Failures reported by Rust, such as an
 * unknown handle, are thrown as strings. Methods that access the world throw an Error after disposal.
 */
export class Runtime {
	private readonly controller = new QualityController();
	private policy: QualityPolicy = {
		quality: "Ultra",
		targetFPS: 60,
		maxParticles: 512000,
		maxActiveEffects: 256,
		maxDrawCalls: 2,
	};
	private apply(policy: QualityPolicy, tier: number) {
		// One batch draws every strip. A second draws the instanced particles.
		this.world.policy(
			tier,
			policy.maxDrawCalls === 1 ? 0 : policy.maxParticles,
			policy.maxActiveEffects,
		);
	}
	/**
	 * Merge options into the current quality policy. Changing `quality` resets the frame time average.
	 * A rejected change leaves the previous policy in place.
	 * @throws RangeError for an option outside its range.
	 * @throws A string if instances with priority 1–3 outnumber `maxActiveEffects`.
	 */
	configure(options: Partial<QualityPolicy>): void {
		const next = { ...this.policy, ...options };
		validate(next);
		const change = next.quality !== this.policy.quality;
		const controller = change ? new QualityController() : this.controller;
		if (change) controller.reset(next.quality);
		this.apply(next, controller.tier);
		if (change) this.controller.reset(next.quality);
		this.policy = next;
	}
	/**
	 * Feed one elapsed frame time to the quality controller. Only `Auto` changes tier in response.
	 * @param ms Wall time in milliseconds. Zero and values over 1000 are ignored.
	 * @throws RangeError if negative or not finite.
	 */
	recordFrame(ms: number): void {
		if (this.controller.sample(ms, this.policy))
			this.apply(this.policy, this.controller.tier);
	}
	/**
	 * Set the camera used for frustum culling and level of detail on later updates. The matrix is copied.
	 * Omit the view to disable both.
	 * @throws RangeError for a matrix without 16 finite values, a camera that is not finite or a nonpositive height.
	 */
	setView(view?: View): void {
		if (!view) {
			this.world.view([], 0, 0, 0, 0);
			return;
		}
		const { matrix, x, y, z, height } = view;
		if (
			matrix.length !== 16 ||
			!matrix.every(Number.isFinite) ||
			![x, y, z, height].every(Number.isFinite) ||
			height <= 0
		)
			throw RangeError("Invalid view");
		this.world.view(matrix, x, y, z, height);
	}
	/**
	 * Set an instance's priority from 1 (most important) to 7. Instances start at 4.
	 * Levels 1–3 bypass level of detail and reserve instance capacity even when stopped.
	 * @throws RangeError for a priority outside 1–7.
	 * @throws A string for an unknown instance or if critical instances would exceed `maxActiveEffects`.
	 */
	setPriority(id: number, value: number): void {
		if (!Number.isInteger(value) || value < 1 || value > 7)
			throw RangeError("Invalid priority");
		this.world.priority(handle(id), value);
	}
	/** Read counters for the last update along with the current quality state. */
	getPerformance() {
		const w = this.world;
		return {
			...this.getStatistics(),
			/** Current global tier. Individual instances may be reduced further. */
			quality: this.controller.level,
			/** Smoothed frame time in milliseconds, or 0 before the first accepted sample. */
			frameMs: this.controller.frameMs,
			/** Size of the Wasm memory in bytes, shared by all runtimes in the module. */
			wasmBytes: this.memory.buffer.byteLength,
			/** Instances outside the view in the last update. */
			culled: w.culled(),
			/** Instances rendered in the last update below Ultra or with fewer particles than authored. */
			reduced: w.reduced(),
			/** Instances omitted in the last update by the `maxActiveEffects` budget. */
			skipped: w.skipped(),
			/** Instance slots currently free for reuse. */
			pooled: w.pooled(),
			/** Slot reuses over the lifetime of this world. */
			reused: w.reused(),
			/** Instances that generated packets in the last update. */
			active: w.active(),
		};
	}
	private readonly owned = new World();
	private get world(): World {
		if (this.disposed) throw Error("Runtime disposed");
		return this.owned;
	}
	private disposed = false;
	/** Use `createRuntime`, which loads the module and passes its memory. */
	constructor(private memory: WebAssembly.Memory) {}
	/**
	 * Parse and validate effect JSON of at most 16 KiB without compiling it.
	 * @throws A string describing the first problem found.
	 */
	loadEffect(json: string): Effect {
		return JSON.parse(this.world.validate(json));
	}
	/**
	 * Validate an effect and store it as a definition.
	 * @returns A definition handle for `spawnEffect`. Pass it to `releaseEffect` when no more spawns are needed.
	 * @throws A string if the document is invalid or 256 definitions exist.
	 */
	compileEffect(effect: Effect): number {
		return this.world.compile(JSON.stringify(effect));
	}
	/**
	 * Create an instance at time zero. It appears in packets after the next update or seek.
	 * @param position World-space XYZ.
	 * @param seed Unsigned 32-bit integer. Defaults to the document seed.
	 * @returns An instance handle. Pass it to `destroyEffect` to free the slot.
	 * @throws RangeError for an invalid seed.
	 * @throws A string for an unknown definition, a position that is not finite or a 257th instance.
	 */
	spawnEffect(
		def: number,
		position: [number, number, number] = [0, 0, 0],
		seed?: number,
	): number {
		if (
			seed !== undefined &&
			(!Number.isInteger(seed) || seed < 0 || seed > 4294967295)
		)
			throw RangeError("Invalid seed");
		return this.world.spawn(handle(def), ...position, seed);
	}
	/** Remove a definition. Existing instances keep playing and unknown handles are ignored. */
	releaseEffect(def: number): void {
		this.world.release(handle(def));
	}
	/**
	 * Advance every running instance and rebuild the render packets.
	 * @param dt Elapsed seconds from 0 to 86400.
	 * @throws A string if the time is out of range.
	 */
	updateRuntime(dt: number): void {
		this.world.update(dt, false);
	}
	/**
	 * Move every running instance to the same absolute time and rebuild the render packets.
	 * @param seconds Time from 0 to 86400. Looping effects wrap.
	 * @throws A string if the time is out of range.
	 */
	seek(seconds: number): void {
		this.world.update(seconds, true);
	}
	/** Return an instance to time zero and resume it if stopped. Throws a string for an unknown instance. */
	restartEffect(id: number): void {
		this.world.restart(handle(id));
	}
	/** Freeze an instance and omit it from later packets. It keeps its slot. Throws a string for an unknown instance. */
	stopEffect(id: number): void {
		this.world.stop(handle(id));
	}
	/** Remove an instance and return its slot to the pool. Unknown handles are ignored. */
	destroyEffect(id: number): void {
		this.world.destroy(handle(id));
	}
	/**
	 * Change one instance without affecting its definition or other instances. Visible after the next update or seek.
	 * @param value `#RRGGBB` for color, 0–3 for intensity or an integer from 1 to 2000 for emission.
	 * @throws A string for an invalid value or unknown instance.
	 */
	setParameter(
		id: number,
		key: "intensity" | "emission" | "color",
		value: string | number,
	): void {
		this.world.set(handle(id), key, String(value));
	}
	/** Count live instances, including stopped ones, and the particles generated by the last update. */
	getStatistics() {
		return { instances: this.world.count(), particles: this.world.particles() };
	}
	/** Borrowed view. Consume before the next call into Wasm. */
	getRenderPackets(): Float32Array {
		const ptr = this.world.pointer(),
			length = this.world.length();
		return new Float32Array(this.memory.buffer, ptr, length);
	}
	/** Free the world and all its instances. Safe to call more than once. */
	disposeRuntime(): void {
		if (!this.disposed) {
			this.world.free();
			this.disposed = true;
		}
	}
}

export {
	Composition,
	type DocumentVFX,
	kinds,
	type Layer,
	makeLayer,
} from "./composition";

/**
 * Resolve elemental reactions between floor contacts in Rust. Load the module with `createRuntime` first.
 * Takes a flat array of time in milliseconds, X, Z and element ID per contact, ordered by time. Returns an owned
 * array with the reaction ID (0 for none) and mark expiry in milliseconds per contact.
 */
export { floorContacts } from "./generated/genavfx_wasm.js";

export {
	AmbientEmitter,
	type AmbientEmitterOptions,
	type AmbientLayer,
	type AmbientPreset,
	type AmbientPresetName,
	ambientPresets,
	CameraImpulse,
	type CameraImpulseLimits,
	type CameraImpulseOptions,
	type CameraOffset,
	type FootContact,
	FootImpacts,
	type FootImpactsOptions,
	type FootSurface,
	type FootSurfaceName,
	footSurfaces,
	ShiftableStage,
	type TemporalAddress,
	type TemporalBridgeHost,
	type TemporalBridgeOptions,
	type TemporalClearReason,
	type TemporalEvent,
	TemporalEventBridge,
	type TemporalId,
	type TemporalMoment,
	type TemporalQuality,
} from "./temporal/index";
