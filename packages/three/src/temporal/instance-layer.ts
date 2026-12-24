import {
	BufferAttribute,
	type BufferGeometry,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	type IUniform,
	Mesh,
	ShaderMaterial,
	type ShaderMaterialParameters,
} from "three";
import { blending, output } from "../particle-material";
import {
	detailOf,
	seeded,
	type TemporalEffect,
	type TemporalEffectOptions,
	type TemporalPoint,
	type TemporalQuality,
	type TemporalStatistics,
} from "./temporal-effect";

/** One kind of instance in a layer. */
export interface InstanceKind {
	count: number;
	/** Drawn at every quality except `off`. */
	always?: boolean;
}
interface LayerOptions {
	/** In shader order: the first one has kind 0. */
	kinds: readonly InstanceKind[];
	uniforms: Record<string, IUniform>;
	/** Declares its uniforms and varyings and writes `gl_Position`. */
	vertex: string;
	/** May call `present(color, alpha, additive)`. */
	fragment: string;
	/** Solid to draw. By default a flat square from −1 to 1. The layer copies and disposes it. */
	solid?: BufferGeometry;
	material?: ShaderMaterialParameters;
}

/** Attributes of an instance: four random numbers, its kind and its even place among its kind, 0–1. */
const header = `
  attribute vec4 random;
  attribute vec2 info;
`;

/**
 * Pooled instances whose place and look are calculated in the shader from uniforms and four random numbers. Nothing
 * is written per frame except uniforms, so an update allocates nothing and any time can be shown in any order.
 */
export class InstanceLayer {
	readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly uniforms: Record<string, IUniform>;
	private readonly random: InstancedBufferAttribute;
	/** Kind and number within the kind for every instance, in drawing order. */
	private readonly order: { kind: number; index: number; rank: number }[] = [];
	private readonly triangles: number;
	private wanted = true;

	constructor(
		private readonly options: LayerOptions,
		seed: number,
	) {
		const { kinds, solid } = options;
		const geometry = new InstancedBufferGeometry();
		if (solid) {
			geometry.setIndex(solid.index);
			for (const name of ["position", "normal"])
				geometry.setAttribute(name, solid.getAttribute(name));
		} else {
			geometry.setAttribute(
				"position",
				new BufferAttribute(
					new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]),
					3,
				),
			);
			geometry.setIndex([0, 1, 2, 0, 2, 3]);
		}
		this.triangles = (geometry.index?.count ?? 0) / 3;
		for (const [kind, { count, always }] of kinds.entries())
			for (let index = 0; index < count; index++)
				this.order.push({
					kind,
					index,
					// Spread the first ones over the whole kind, so that low quality leaves no gap.
					rank: always ? 0 : ((index * 0.618034) % 1) + 1e-6,
				});
		this.order.sort((a, b) => a.rank - b.rank);
		const total = this.order.length;
		const info = new Float32Array(total * 2);
		for (const [i, { kind, index }] of this.order.entries()) {
			info[i * 2] = kind;
			info[i * 2 + 1] = (index + 0.5) / kinds[kind].count;
		}
		geometry.setAttribute("info", new InstancedBufferAttribute(info, 2));
		this.random = new InstancedBufferAttribute(new Float32Array(total * 4), 4);
		geometry.setAttribute("random", this.random);
		this.uniforms = options.uniforms;
		const material = new ShaderMaterial({
			...blending,
			...options.material,
			uniforms: options.uniforms,
			vertexShader: header + options.vertex,
			fragmentShader: output + options.fragment,
		});
		material.forceSinglePass = true;
		this.mesh = new Mesh(geometry, material);
		// The shader places the instances, so the bounds of the square say nothing.
		this.mesh.frustumCulled = false;
		// With the sprites of a ParticleView.
		this.mesh.renderOrder = 2;
		this.setSeed(seed);
	}
	/** Choose other random numbers. */
	setSeed(seed: number): void {
		const next = seeded(seed);
		const { kinds } = this.options;
		const starts: number[] = [];
		let total = 0;
		for (const { count } of kinds) {
			starts.push(total);
			total += count;
		}
		// Numbers belong to the instance and not to its place in the drawing order.
		const values = Float32Array.from({ length: total * 4 }, next);
		for (const [i, { kind, index }] of this.order.entries()) {
			const from = (starts[kind] + index) * 4;
			this.random.array.set(values.subarray(from, from + 4), i * 4);
		}
		this.random.needsUpdate = true;
	}
	/** Draw a share of the instances, 0–1. */
	setDetail(detail: number): void {
		let count = 0;
		if (detail > 0)
			while (count < this.order.length && this.order[count].rank <= detail)
				count++;
		this.mesh.geometry.instanceCount = count;
		this.show(this.wanted);
	}
	/** Hide the layer while there is nothing to see. A hidden layer costs no draw call. */
	show(visible: boolean): void {
		this.wanted = visible;
		this.mesh.visible = visible && this.mesh.geometry.instanceCount > 0;
	}
	/** Add what is drawn now. */
	count(into: TemporalStatistics): TemporalStatistics {
		if (!this.mesh.visible) return into;
		const { instanceCount } = this.mesh.geometry;
		into.instances += instanceCount;
		into.drawCalls++;
		into.triangles += instanceCount * this.triangles;
		return into;
	}
	dispose(): void {
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
	}
}

/** Common part of the effects that consist of one layer. */
export abstract class LayerEffect implements TemporalEffect {
	protected readonly layer: InstanceLayer;
	protected reduced: boolean;
	private quality: TemporalQuality;

	constructor(options: TemporalEffectOptions, layer: LayerOptions) {
		this.quality = options.quality ?? "high";
		this.reduced = options.reducedMotion ?? false;
		const detail = detailOf(this.quality);
		this.layer = new InstanceLayer(layer, options.seed ?? 1);
		this.layer.show(false);
		this.layer.setDetail(detail * (this.reduced ? 0.5 : 1));
	}
	get object(): Mesh {
		return this.layer.mesh;
	}
	/** Whether the last update left something to see. */
	get visible(): boolean {
		return this.layer.mesh.visible;
	}
	setQuality(quality: TemporalQuality): void {
		const detail = detailOf(quality);
		this.quality = quality;
		this.layer.setDetail(detail * (this.reduced ? 0.5 : 1));
	}
	setReducedMotion(reduced: boolean): void {
		this.reduced = reduced;
		this.setQuality(this.quality);
	}
	/** Choose other random numbers. It writes the instance buffer once. */
	setSeed(seed: number): void {
		this.layer.setSeed(seed);
	}
	abstract rebase(offset: TemporalPoint): void;
	abstract reset(): void;
	getStatistics(): TemporalStatistics {
		return this.layer.count({ instances: 0, drawCalls: 0, triangles: 0 });
	}
	dispose(): void {
		this.layer.dispose();
	}
}
