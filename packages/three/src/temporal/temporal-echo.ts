import {
	type BufferGeometry,
	Color,
	type ColorRepresentation,
	DataTexture,
	DynamicDrawUsage,
	FloatType,
	FrontSide,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	type Matrix4,
	Mesh,
	type Object3D,
	RGBAFormat,
	ShaderMaterial,
} from "three";
import { blending, output } from "../particle-material";
import { joinParts } from "./pose-geometry";
import {
	above,
	detailOf,
	type TemporalEffect,
	type TemporalEffectOptions,
	type TemporalPoint,
	type TemporalQuality,
	type TemporalStatistics,
	share,
} from "./temporal-effect";

/** Options of `TemporalEcho`. */
export interface TemporalEchoOptions
	extends Omit<TemporalEffectOptions, "seed"> {
	/** Shape of every rigid part, or one shape for a single mesh. Simple shapes are enough. They are copied. */
	parts: readonly BufferGeometry[];
	/** Most silhouettes that show at the same time, 1–32. Defaults to 6. */
	count?: number;
	/** Seconds until a silhouette has faded. Defaults to 0.45. */
	lifetime?: number;
	/** Silhouettes per second. By default `count` of them fill the lifetime. */
	sampleRate?: number;
	/** Seconds of poses that are kept beyond the lifetime, so that a rewind finds them. Defaults to 0. */
	memory?: number;
	/** Defaults to a light blue. */
	color?: ColorRepresentation;
	/** Opacity of the newest silhouette, 0–1. Defaults to 0.55. */
	opacity?: number;
	/** 0 covers, 1 only adds light. Defaults to 0.6. */
	additive?: number;
}

/** Most poses that are kept. */
const longest = 256;

/**
 * Silhouettes of earlier poses that fade with their age. The host reports the matrices of a few rigid parts, and all
 * silhouettes are one draw call. There are no copies of a skinned mesh. For one, report the bones that carry a part.
 *
 * With `reverse` the silhouettes show the poses that lie ahead in time, so that they trail a body whose time runs
 * backward. They come from the poses recorded on the way forward.
 */
export class TemporalEcho implements TemporalEffect {
	private readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	private readonly poses: Float32Array;
	private readonly texture: DataTexture;
	private readonly slots: InstancedBufferAttribute;
	/** Time of the pose in every slot. */
	private readonly times: Float64Array;
	private readonly parts: number;
	private readonly count: number;
	private readonly lifetime: number;
	private readonly interval: number;
	private readonly opacity: number;
	private readonly triangles: number;
	/** Number of poses taken so far. Pose `n` is in slot `n % capacity`. */
	private taken = 0;
	private kept = 0;
	private detail: number;
	private reduced: boolean;
	private level = 1;

	/** @throws RangeError for options outside of their range. */
	constructor(options: TemporalEchoOptions) {
		const { parts, count = 6, memory = 0 } = options;
		if (!(parts.length > 0 && parts.length <= 64))
			throw RangeError("parts must hold 1–64 shapes");
		if (!(Number.isInteger(count) && count > 0 && count <= 32))
			throw RangeError("count must be 1–32");
		if (!(memory >= 0)) throw RangeError("memory must be 0 or above");
		this.parts = parts.length;
		this.count = count;
		this.lifetime = above(options.lifetime ?? 0.45, "lifetime");
		const rate = above(
			options.sampleRate ?? count / this.lifetime,
			"sampleRate",
		);
		this.interval = 1 / rate;
		const capacity = Math.ceil((this.lifetime + memory) * rate) + 2;
		if (capacity > longest)
			throw RangeError(
				`lifetime, memory and sampleRate need ${capacity} poses`,
			);
		this.opacity = share(options.opacity ?? 0.55);
		this.detail = detailOf(options.quality ?? "high");
		this.reduced = options.reducedMotion ?? false;
		this.times = new Float64Array(capacity);
		this.poses = new Float32Array(capacity * parts.length * 16);
		this.texture = new DataTexture(
			this.poses,
			parts.length * 4,
			capacity,
			RGBAFormat,
			FloatType,
		);
		const joined = joinParts(parts);
		const geometry = new InstancedBufferGeometry();
		geometry.setIndex(joined.index);
		for (const name of ["position", "normal", "part"])
			geometry.setAttribute(name, joined.getAttribute(name));
		this.slots = new InstancedBufferAttribute(new Float32Array(count * 2), 2);
		this.slots.setUsage(DynamicDrawUsage);
		geometry.setAttribute("slot", this.slots);
		geometry.instanceCount = 0;
		this.triangles = (geometry.index?.count ?? 0) / 3;
		const material = new ShaderMaterial({
			...blending,
			uniforms: {
				uPoses: { value: this.texture },
				uColor: { value: new Color(options.color ?? "#6fc8ff") },
				uAdditive: { value: share(options.additive ?? 0.6) },
			},
			vertexShader: `
        uniform highp sampler2D uPoses;
        attribute float part;
        attribute vec2 slot;
        varying float vFade;
        varying vec3 vNormal;
        void main() {
          int x = int(part + .5) * 4;
          int y = int(slot.x + .5);
          mat4 pose = mat4(
            texelFetch(uPoses, ivec2(x, y), 0), texelFetch(uPoses, ivec2(x + 1, y), 0),
            texelFetch(uPoses, ivec2(x + 2, y), 0), texelFetch(uPoses, ivec2(x + 3, y), 0));
          vFade = slot.y;
          vNormal = mat3(viewMatrix) * (mat3(pose) * normal);
          gl_Position = projectionMatrix * viewMatrix * (pose * vec4(position, 1.));
        }
      `,
			fragmentShader: `
        uniform vec3 uColor;
        uniform float uAdditive;
        varying float vFade;
        varying vec3 vNormal;
        ${output}
        void main() {
          // Brighter at the outline, so that a body reads as a silhouette.
          float rim = 1. - abs(normalize(vNormal + vec3(0., 0., 1e-5)).z);
          float alpha = vFade * (.28 + .72 * rim);
          if (alpha < .003) discard;
          gl_FragColor = present(uColor, alpha, uAdditive);
        }
      `,
		});
		material.side = FrontSide;
		this.mesh = new Mesh(geometry, material);
		this.mesh.frustumCulled = false;
		this.mesh.visible = false;
		this.mesh.renderOrder = 1;
	}
	get object(): Mesh {
		return this.mesh;
	}
	/** Poses that are kept now, and the most that ever are. */
	get samples(): readonly [now: number, most: number] {
		return [this.kept, this.times.length];
	}
	/** Change the color, for example for a rewind. */
	setColor(color: ColorRepresentation): void {
		this.mesh.material.uniforms.uColor.value.set(color);
	}
	/** Fade all silhouettes, 0–1. */
	setIntensity(intensity: number): void {
		this.level = share(intensity);
	}
	/**
	 * Report the present pose. Call it as often as you like: a pose is taken once per interval of the time, so the
	 * number does not depend on the frame rate. A time before the newest pose starts a new course: poses after it are
	 * forgotten first.
	 * @param time Presentation time in seconds.
	 * @param matrices World matrix of every part. A missing one hides that part. `null` takes nothing.
	 * @returns Whether a pose was taken.
	 */
	record(
		time: number,
		matrices: readonly (Matrix4 | null | undefined)[] | null | undefined,
	): boolean {
		if (!matrices || !Number.isFinite(time)) return false;
		if (this.kept && time < this.timeOf(this.taken - 1)) this.truncate(time);
		// The rounding error of a sum of steps must not skip an interval.
		const beat = Math.floor(time / this.interval + 1e-6);
		if (
			this.kept &&
			beat <= Math.floor(this.timeOf(this.taken - 1) / this.interval + 1e-6)
		)
			return false;
		const slot = this.taken % this.times.length;
		const start = slot * this.parts * 16;
		for (let part = 0; part < this.parts; part++) {
			const matrix = matrices[part];
			const to = start + part * 16;
			if (matrix) matrix.toArray(this.poses, to);
			else this.poses.fill(0, to, to + 16);
		}
		this.times[slot] = time;
		this.taken++;
		this.kept = Math.min(this.kept + 1, this.times.length);
		this.texture.needsUpdate = true;
		return true;
	}
	/**
	 * Choose the silhouettes of a moment. The time may run backward.
	 * @param reverse Show the poses after this time instead of those before it.
	 */
	update(time: number, reverse = false): void {
		const { geometry } = this.mesh;
		const most = Math.max(
			this.detail > 0 ? 1 : 0,
			Math.round(this.count * this.detail * (this.reduced ? 0.4 : 1)),
		);
		// With fewer silhouettes the lifetime stays, so they stand further apart.
		const apart = Math.max(
			1,
			Math.round(this.lifetime / this.interval / Math.max(1, most)),
		);
		const strength = this.opacity * this.level * (this.reduced ? 0.6 : 1);
		let shown = 0;
		if (most > 0 && strength > 0)
			for (let i = 0; i < this.kept && shown < most; i++) {
				// The nearest pose comes first, so that a limit drops the faintest ones.
				const n = reverse ? this.taken - this.kept + i : this.taken - 1 - i;
				const at = this.timeOf(n);
				const age = reverse ? at - time : time - at;
				if (!(age > 1e-6 && age < this.lifetime)) continue;
				if (Math.floor(at / this.interval + 1e-6) % apart !== 0) continue;
				this.slots.setXY(
					shown++,
					n % this.times.length,
					strength * (1 - age / this.lifetime),
				);
			}
		geometry.instanceCount = shown;
		this.mesh.visible = shown > 0;
		if (shown) this.slots.needsUpdate = true;
	}
	/** Forget poses after a time, when a run continues from there on another course. */
	truncate(time: number): void {
		while (this.kept > 0 && this.timeOf(this.taken - 1) > time) {
			this.taken--;
			this.kept--;
		}
	}
	setQuality(quality: TemporalQuality): void {
		this.detail = detailOf(quality);
	}
	setReducedMotion(reduced: boolean): void {
		this.reduced = reduced;
	}
	rebase([x, y, z]: TemporalPoint): void {
		const { poses } = this;
		for (let i = 0; i < poses.length; i += 16) {
			// A hidden part has no position.
			if (!poses[i + 15]) continue;
			poses[i + 12] += x;
			poses[i + 13] += y;
			poses[i + 14] += z;
		}
		this.texture.needsUpdate = true;
	}
	reset(): void {
		this.taken = this.kept = 0;
		this.mesh.visible = false;
	}
	getStatistics(): TemporalStatistics {
		const instances = this.mesh.visible ? this.mesh.geometry.instanceCount : 0;
		return {
			instances,
			drawCalls: instances ? 1 : 0,
			triangles: instances * this.triangles,
		};
	}
	dispose(): void {
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
		this.texture.dispose();
	}

	private timeOf(pose: number): number {
		return this.times[pose % this.times.length];
	}
}

/** World matrices of objects, for `TemporalEcho.record`. A missing object gives `null` and hides its part. */
export function matricesOf(
	objects: readonly (Object3D | null | undefined)[],
	target: (Matrix4 | null)[] = [],
): (Matrix4 | null)[] {
	target.length = objects.length;
	for (let i = 0; i < objects.length; i++) {
		const object = objects[i];
		object?.updateWorldMatrix(true, false);
		target[i] = object ? object.matrixWorld : null;
	}
	return target;
}
