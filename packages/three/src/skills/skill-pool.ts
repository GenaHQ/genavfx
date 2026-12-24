import {
	DynamicDrawUsage,
	type InstancedBufferGeometry,
	InstancedInterleavedBuffer,
	InterleavedBufferAttribute,
	type IUniform,
	Mesh,
	ShaderMaterial,
} from "three";
import { blending, output } from "../particle-material";
import { skillFragment, skillVertex } from "./skill-chunks";
import {
	type LevelRange,
	levelGeometry,
	type Part,
	type PartLevel,
} from "./skill-geometry";
import type { SkillHandle, SkillStatistics } from "./skill-types";

/** Instance attributes of every pool, four floats each. */
const common = ["when", "place", "tint", "form"] as const;
/** Age, life, share that has faded, seed. The pool writes them. */
export const WHEN = 0;
/** Position and yaw. */
export const PLACE = 4;
/** Linear color, and the strength that the pool writes. */
export const TINT = 8;
/** Kind and three numbers of the effect. */
export const FORM = 12;
/** Attributes that only one effect has. */
export const EXTRA = 16;

/** What an effect tells its pool. */
export interface PoolOptions {
	/** Most instances at once. */
	capacity: number;
	/** Names of further `vec4` attributes. */
	extra?: readonly string[];
	/** Sheets of one instance in drawing order. */
	parts(level: PartLevel): readonly Part[];
	/** Body of the vertex shader after `skillVertex`. */
	vertex: string;
	/** Body of the fragment shader after `skillFragment`. */
	fragment: string;
	/** Place in the drawing order of the effects. */
	order: number;
	/** Seconds that a lasting effect needs to fade after its end. */
	fade?: number;
	/** Never give up one that is still in use. */
	keep?: boolean;
}

/**
 * Instances of one class of effect: one draw call for all of them, and none while there are none. The oldest one is
 * drawn first. The arrays are allocated once. An update writes the ages and uploads the buffer.
 */
export class SkillPool {
	readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	/** Instance values, `stride` floats each. */
	readonly data: Float32Array;
	readonly stride: number;
	readonly capacity: number;
	/** Instances in use. */
	count = 0;
	private readonly buffer: InstancedInterleavedBuffer;
	private readonly ranges: readonly LevelRange[];
	private readonly starts: Float64Array;
	private readonly lives: Float64Array;
	private readonly ends: Float64Array;
	private readonly strengths: Float64Array;
	private readonly handles: (PoolHandle<never> | null)[];
	private readonly fade: number;
	private readonly keep: boolean;
	private now = 0;
	private level = 2;

	constructor(options: PoolOptions, uniforms: Record<string, IUniform>) {
		const { capacity, extra = [], order, fade = 0.3, keep = false } = options;
		const names = [...common, ...extra];
		this.capacity = capacity;
		this.stride = names.length * 4;
		this.fade = fade;
		this.keep = keep;
		this.data = new Float32Array(capacity * this.stride);
		this.starts = new Float64Array(capacity);
		this.lives = new Float64Array(capacity);
		this.ends = new Float64Array(capacity);
		this.strengths = new Float64Array(capacity);
		this.handles = new Array(capacity).fill(null);
		const { geometry, ranges } = levelGeometry(options.parts);
		this.ranges = ranges;
		this.buffer = new InstancedInterleavedBuffer(this.data, this.stride);
		this.buffer.setUsage(DynamicDrawUsage);
		for (const [i, name] of names.entries())
			geometry.setAttribute(
				name,
				new InterleavedBufferAttribute(this.buffer, 4, i * 4),
			);
		const declared = extra.map((name) => `attribute vec4 ${name};\n`).join("");
		const material = new ShaderMaterial({
			...blending,
			uniforms,
			vertexShader: skillVertex + declared + options.vertex,
			fragmentShader: output + skillFragment + options.fragment,
		});
		material.forceSinglePass = true;
		this.mesh = new Mesh(geometry, material);
		// The shader places the instances, so the bounds of the parts say nothing.
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = order;
		this.setLevel(2);
	}

	/** Detail from 0 to 2, or -1 to draw nothing. */
	setLevel(level: number): void {
		this.level = level;
		if (level >= 0) {
			const { start, count } = this.ranges[level];
			this.mesh.geometry.setDrawRange(start, count);
		}
		this.show();
	}
	/**
	 * Take an instance. Everything except times, seed and strength is the caller's to write.
	 * @returns Its place in `data`, or -1 if there is no room.
	 */
	add(start: number, life: number, strength: number, seed: number): number {
		if (this.count === this.capacity) {
			const weakest = this.weakest();
			if (weakest < 0) return -1;
			this.remove(weakest);
		}
		const index = this.count++;
		const offset = index * this.stride;
		this.starts[index] = start;
		this.lives[index] = life;
		this.ends[index] = Number.POSITIVE_INFINITY;
		this.strengths[index] = strength;
		this.handles[index] = null;
		this.data.fill(0, offset, offset + this.stride);
		this.data[offset + WHEN + 1] = Number.isFinite(life) ? life : 0;
		this.data[offset + WHEN + 3] = seed;
		this.data[offset + TINT + 3] = strength;
		this.write(index);
		this.show();
		return offset;
	}
	/** Tie the newest instance to a handle. It stays hidden until the handle places it. */
	hold(handle: PoolHandle<never>): void {
		const index = this.count - 1;
		handle.index = index;
		this.handles[index] = handle;
		this.data[index * this.stride + TINT + 3] = 0;
	}
	/** Show an instance that its handle places. */
	reveal(index: number): number {
		const offset = index * this.stride;
		this.data[offset + TINT + 3] = this.strengths[index];
		return offset;
	}
	/** Let a lasting instance fade out from now on. */
	finish(index: number): void {
		if (this.ends[index] === Number.POSITIVE_INFINITY)
			this.ends[index] = this.now;
	}
	/** Show a moment: forget what is over and write the ages. */
	update(time: number): void {
		this.now = time;
		for (let i = this.count - 1; i >= 0; i--)
			if (
				time - this.starts[i] >= this.lives[i] ||
				time - this.ends[i] >= this.fade
			)
				this.remove(i);
		for (let i = 0; i < this.count; i++) this.write(i);
		if (this.count > 0) this.buffer.needsUpdate = true;
		this.show();
	}
	clear(): void {
		for (let i = 0; i < this.count; i++) {
			const handle = this.handles[i];
			if (handle) handle.index = -1;
			this.handles[i] = null;
		}
		this.count = 0;
		this.show();
	}
	/** Add what is drawn now. */
	measure(into: SkillStatistics): void {
		if (!this.mesh.visible) return;
		into.instances += this.count;
		into.drawCalls++;
		into.triangles += (this.ranges[this.level].count / 3) * this.count;
	}
	dispose(): void {
		this.clear();
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
	}

	private show() {
		this.mesh.geometry.instanceCount = this.count;
		this.mesh.visible = this.count > 0 && this.level >= 0;
	}
	private write(index: number) {
		const offset = index * this.stride;
		this.data[offset + WHEN] = this.now - this.starts[index];
		this.data[offset + WHEN + 2] = this.leaving(index);
	}
	/** How far a lasting instance has faded, 0–1. */
	private leaving(index: number): number {
		const gone = (this.now - this.ends[index]) / this.fade;
		return gone > 0 ? Math.min(1, gone) : 0;
	}
	/** The oldest and faintest instance that may go. */
	private weakest(): number {
		let found = -1;
		let least = Number.POSITIVE_INFINITY;
		for (let i = 0; i < this.count; i++) {
			const ended = this.ends[i] !== Number.POSITIVE_INFINITY;
			if (this.keep && !ended) continue;
			const age = Math.max(0, this.now - this.starts[i]);
			const life = this.lives[i];
			const left =
				life === Number.POSITIVE_INFINITY
					? (ended ? 0.2 * (1 - this.leaving(i)) : 1) / (1 + age * 0.05)
					: Math.max(0, 1 - age / life);
			const value = left * this.strengths[i];
			if (value < least) {
				least = value;
				found = i;
			}
		}
		return found;
	}
	/** Close the gap, so that the drawing order of the others stays. */
	private remove(index: number) {
		const { stride, count, handles } = this;
		const handle = handles[index];
		if (handle) handle.index = -1;
		this.data.copyWithin(index * stride, (index + 1) * stride, count * stride);
		this.starts.copyWithin(index, index + 1, count);
		this.lives.copyWithin(index, index + 1, count);
		this.ends.copyWithin(index, index + 1, count);
		this.strengths.copyWithin(index, index + 1, count);
		for (let i = index; i < count - 1; i++) {
			const next = handles[i + 1];
			handles[i] = next;
			if (next) next.index = i;
		}
		handles[count - 1] = null;
		this.count--;
	}
}

/** Copies a pose of the game into the instance that begins at `offset`. Returns whether the instance goes on. */
export type PoseWriter<P> = (
	data: Float32Array,
	offset: number,
	pose: P,
	/** Whether the instance has not been placed before. */
	first: boolean,
) => boolean;

/** Handle of a lasting instance. The pool keeps its place up to date. */
export class PoolHandle<P> implements SkillHandle<P> {
	/** Place in the pool, or -1 once it is gone. */
	index = -1;
	private placed = false;

	constructor(
		private readonly pool: SkillPool,
		private readonly writer: PoseWriter<P>,
	) {}
	get alive(): boolean {
		return this.index >= 0;
	}
	set(pose: P): void {
		if (this.index < 0) return;
		const offset = this.pool.reveal(this.index);
		const first = !this.placed;
		this.placed = true;
		if (!this.writer(this.pool.data, offset, pose, first)) this.end();
	}
	end(): void {
		if (this.index >= 0) this.pool.finish(this.index);
	}
}
