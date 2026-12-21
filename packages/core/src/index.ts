import {
	QualityController,
	type QualityPolicy,
	type View,
	validate,
} from "./quality";

export type { Quality, QualityPolicy, View } from "./quality";

import seal from "../../../presets/arcane/mana-convergence.genavfx.json";
import burst from "../../../presets/fire/cinder-burst.genavfx.json";
import arc from "../../../presets/fire/ember-arc.genavfx.json";
import needle from "../../../presets/ice/frost-needle.genavfx.json";
import halo from "../../../presets/light/astral-seal.genavfx.json";
import ascension from "../../../presets/rewards/golden-ascension.genavfx.json";
import rift from "../../../presets/shadow/void-rift.genavfx.json";
import fountain from "../../../presets/water/mist-fountain.genavfx.json";
import cyclone from "../../../presets/wind/cyclone-lift.genavfx.json";
import vortex from "../../../presets/wind/gale-cutter.genavfx.json";
import init, { World } from "./generated/genavfx_wasm.js";
export interface Effect {
	schemaVersion: "1.0";
	id: string;
	name: string;
	category: string;
	duration: number;
	loop: boolean;
	seed: number;
	color: string;
	intensity: number;
	emission: number;
	shape:
		| "arc"
		| "needle"
		| "ascension"
		| "burst"
		| "vortex"
		| "halo"
		| "rift"
		| "fountain"
		| "cyclone"
		| "seal";
}
export const presets: Effect[] = [
	arc,
	needle,
	ascension,
	burst,
	vortex,
	halo,
	rift,
	fountain,
	cyclone,
	seal,
] as Effect[];

export async function createRuntime(bytes?: BufferSource): Promise<Runtime> {
	if (typeof WebAssembly === "undefined")
		throw Error("WebAssembly required for live effects");
	const { memory } = await init(bytes ? { module_or_path: bytes } : undefined);
	return new Runtime(memory);
}
function handle(id: number): number {
	if (!Number.isInteger(id) || id < 1 || id > 0xffffffff)
		throw RangeError("Invalid handle");
	return id;
}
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
	recordFrame(ms: number): void {
		if (this.controller.sample(ms, this.policy))
			this.apply(this.policy, this.controller.tier);
	}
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
	setPriority(id: number, value: number): void {
		if (!Number.isInteger(value) || value < 1 || value > 7)
			throw RangeError("Invalid priority");
		this.world.priority(handle(id), value);
	}
	getPerformance() {
		const w = this.world;
		return {
			...this.getStatistics(),
			quality: this.controller.level,
			frameMs: this.controller.frameMs,
			wasmBytes: this.memory.buffer.byteLength,
			culled: w.culled(),
			reduced: w.reduced(),
			skipped: w.skipped(),
			pooled: w.pooled(),
			reused: w.reused(),
			active: w.active(),
		};
	}
	private readonly owned = new World();
	private get world(): World {
		if (this.disposed) throw Error("Runtime disposed");
		return this.owned;
	}
	private disposed = false;
	constructor(private memory: WebAssembly.Memory) {}
	loadEffect(json: string): Effect {
		return JSON.parse(this.world.validate(json));
	}
	compileEffect(effect: Effect): number {
		return this.world.compile(JSON.stringify(effect));
	}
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
	releaseEffect(def: number): void {
		this.world.release(handle(def));
	}
	updateRuntime(dt: number): void {
		this.world.update(dt, false);
	}
	seek(seconds: number): void {
		this.world.update(seconds, true);
	}
	restartEffect(id: number): void {
		this.world.restart(handle(id));
	}
	stopEffect(id: number): void {
		this.world.stop(handle(id));
	}
	destroyEffect(id: number): void {
		this.world.destroy(handle(id));
	}
	setParameter(
		id: number,
		key: "intensity" | "emission" | "color",
		value: string | number,
	): void {
		this.world.set(handle(id), key, String(value));
	}
	getStatistics() {
		return { instances: this.world.count(), particles: this.world.particles() };
	}
	/** Borrowed view. Consume before the next call into Wasm. */
	getRenderPackets(): Float32Array {
		const ptr = this.world.pointer(),
			length = this.world.length();
		return new Float32Array(this.memory.buffer, ptr, length);
	}
	disposeRuntime(): void {
		if (!this.disposed) {
			this.world.free();
			this.disposed = true;
		}
	}
}
