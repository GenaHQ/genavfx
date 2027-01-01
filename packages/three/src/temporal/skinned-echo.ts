import {
	Color,
	type ColorRepresentation,
	Group,
	Mesh,
	type Object3D,
} from "three";
import { SilhouetteLayer } from "./silhouette-layer";
import {
	above,
	detailOf,
	share,
	type TemporalEffect,
	type TemporalEffectOptions,
	type TemporalPoint,
	type TemporalQuality,
	type TemporalStatistics,
} from "./temporal-effect";

/** Options of `SkinnedEcho`. */
export interface SkinnedEchoOptions
	extends Omit<TemporalEffectOptions, "seed"> {
	/** Object whose visible meshes are copied, skinned ones and others. */
	root: Object3D;
	/** Meshes to use instead of all under `root`. Every mesh costs a draw call while silhouettes show. */
	meshes?: readonly Mesh[];
	/** Most silhouettes that show at the same time, 1–16. Defaults to 4. */
	count?: number;
	/** Seconds until a silhouette has faded. Defaults to 0.35. */
	lifetime?: number;
	/** Seconds between two silhouettes of `record`. By default `count` of them fill the lifetime. */
	interval?: number;
	/** Defaults to a light blue. */
	color?: ColorRepresentation;
	/** Opacity of the newest silhouette, 0–1. Defaults to 0.6. */
	opacity?: number;
	/** 0 covers, 1 only adds light. Defaults to 0.3. */
	additive?: number;
}

/**
 * Silhouettes of the poses that a character had a moment ago. Unlike `TemporalEcho` it takes skinned meshes as they
 * are: it keeps the matrices of the bones and shares the geometry of the model, so a pose costs a few kilobytes and
 * all silhouettes of a mesh are one draw call. Morph targets are left out.
 *
 * The geometry of the model must live as long as the echo.
 */
export class SkinnedEcho implements TemporalEffect {
	/** Add it to the scene itself, without a transform on it or its parents. */
	readonly object = new Group();
	private readonly layers: SilhouetteLayer[] = [];
	private readonly count: number;
	private readonly lifetime: number;
	private readonly interval: number;
	private readonly opacity: number;
	private readonly additive: number;
	private readonly color: Color;
	/** Time of the pose in every row of the textures. */
	private readonly times: Float64Array;
	private readonly fades: Float32Array;
	private taken = 0;
	private last = Number.NEGATIVE_INFINITY;
	private detail: number;
	private reduced: boolean;

	/** @throws RangeError for options outside of their range, or when there is no mesh. */
	constructor(options: SkinnedEchoOptions) {
		const { count = 4, root } = options;
		if (!(Number.isInteger(count) && count > 0 && count <= 16))
			throw RangeError("count must be 1–16");
		this.count = count;
		this.lifetime = above(options.lifetime ?? 0.35, "lifetime");
		this.interval = above(
			options.interval ?? this.lifetime / count,
			"interval",
		);
		this.opacity = share(options.opacity ?? 0.6);
		this.additive = share(options.additive ?? 0.3);
		this.color = new Color(options.color ?? "#8fd8ff");
		this.detail = detailOf(options.quality ?? "high");
		this.reduced = options.reducedMotion ?? false;
		this.times = new Float64Array(count).fill(Number.NEGATIVE_INFINITY);
		this.fades = new Float32Array(count);
		const meshes: Mesh[] = [];
		if (options.meshes) meshes.push(...options.meshes);
		else
			root.traverseVisible((child) => {
				if (child instanceof Mesh && child.geometry.getAttribute("position"))
					meshes.push(child);
			});
		if (!meshes.length) throw RangeError("There is no visible mesh to copy");
		for (const mesh of meshes) {
			const layer = new SilhouetteLayer(mesh, count);
			layer.paint(this.color, this.additive);
			this.layers.push(layer);
			this.object.add(layer.mesh);
		}
	}
	setColor(color: ColorRepresentation): void {
		this.color.set(color);
	}
	/**
	 * Keep the present pose. Bring the matrices of the model up to date before, as rendering does.
	 * @param time Seconds on the clock of `update`.
	 */
	capture(time: number): void {
		const row = this.taken++ % this.count;
		this.times[row] = this.last = time;
		for (const layer of this.layers) layer.capture(row);
	}
	/** Keep the present pose when the last one is old enough. Call it in every frame of a dash. */
	record(time: number): boolean {
		if (time < this.last) this.reset();
		if (time - this.last < this.interval - 1e-6) return false;
		this.capture(time);
		return true;
	}
	/** Show the silhouettes of a moment. Call it once per frame, also when nothing is recorded. */
	update(time: number): void {
		const { times, fades } = this;
		const most = Math.ceil(this.count * this.detail * (this.reduced ? 0.5 : 1));
		const strength = this.opacity * (this.reduced ? 0.6 : 1);
		for (let row = 0; row < this.count; row++) {
			const age = time - times[row];
			// Steps between the newest pose and this one.
			const rank = (this.taken - 1 - row + this.count * 2) % this.count;
			const seen = age >= 0 && age < this.lifetime && rank < most;
			fades[row] = seen ? strength * (1 - age / this.lifetime) : 0;
		}
		for (const layer of this.layers) layer.show(fades);
	}
	setQuality(quality: TemporalQuality): void {
		this.detail = detailOf(quality);
	}
	setReducedMotion(reduced: boolean): void {
		this.reduced = reduced;
	}
	rebase(offset: TemporalPoint): void {
		for (const layer of this.layers) layer.rebase(offset);
	}
	reset(): void {
		this.times.fill(Number.NEGATIVE_INFINITY);
		this.last = Number.NEGATIVE_INFINITY;
		for (const layer of this.layers) layer.mesh.visible = false;
	}
	getStatistics(): TemporalStatistics {
		const total = { instances: 0, drawCalls: 0, triangles: 0 };
		for (const layer of this.layers) layer.measure(total);
		return total;
	}
	/** Leave the scene and free every GPU resource. The model keeps its geometry. Safe to call more than once. */
	dispose(): void {
		this.object.removeFromParent();
		for (const layer of this.layers) layer.dispose();
		this.layers.length = 0;
	}
}
