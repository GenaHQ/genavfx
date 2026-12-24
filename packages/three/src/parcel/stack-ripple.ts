import { type Material, Vector3, Vector4 } from "three";
import { above } from "../temporal/temporal-effect";
import { addLayer, beside, type MaterialLayer } from "./material-patch";
import { type ParcelPoint, readPoint } from "./parcel-point";

/** Options of `StackRipple`. */
export interface StackRippleOptions {
	/** Waves that can run at the same time, 1–16. Defaults to 4. */
	waves?: number;
	/** Pushes a third as far. */
	reducedMotion?: boolean;
}
/** One hit. */
export interface RippleHit {
	/** Main way of the push. By default everything is pushed away from the hit. */
	direction?: ParcelPoint;
	/** Largest shift in meters, at the hit. Defaults to 0.08. */
	strength?: number;
	/** Meters per second that the wave travels. Defaults to 8. */
	speed?: number;
	/** Meters after which the wave has faded. Defaults to 4. */
	reach?: number;
	/** Seconds that one object shakes. Defaults to 0.7. */
	duration?: number;
}

const code = (waves: number) => `
  /** Origin and age, way and shift, then speed, reach, duration and the share of the given way. */
  uniform vec4 uRippleAt[${waves}], uRippleWay[${waves}], uRippleRun[${waves}];
  vec3 rippleShift(vec3 origin) {
    vec3 shift = vec3(0.);
    for (int i = 0; i < ${waves}; i++) {
      vec4 way = uRippleWay[i], run = uRippleRun[i];
      if (way.w <= 0.) continue;
      vec3 away = origin - uRippleAt[i].xyz;
      float gap = length(away);
      float age = (uRippleAt[i].w - gap / run.x) / run.z;
      if (gap >= run.y || age <= 0. || age >= 1.) continue;
      // Two swings that calm down. The factor makes the first one as large as the given shift.
      float swing = 1.441 * sin(12.566371 * age) * pow(1. - age, 3.);
      vec3 push = away / max(gap, 1e-4) * mix(1., .45, run.w) + way.xyz * run.w;
      push /= max(1., length(push));
      shift += push * (way.w * swing * (1. - smoothstep(0., run.y, gap)));
    }
    return shift;
  }
`;
/** Move all vertices of an object by the same shift, taken at the origin of that object. */
const place = `
  {
    mat4 rippleRoot = modelMatrix;
    #ifdef USE_BATCHING
      rippleRoot = rippleRoot * batchingMatrix;
    #endif
    #ifdef USE_INSTANCING
      rippleRoot = rippleRoot * instanceMatrix;
    #endif
    vec3 rippleBy = rippleShift(rippleRoot[3].xyz);
    vec3 rippleSize = vec3(dot(rippleRoot[0].xyz, rippleRoot[0].xyz), dot(rippleRoot[1].xyz, rippleRoot[1].xyz), dot(rippleRoot[2].xyz, rippleRoot[2].xyz));
    // Into the space of the vertices, so that shadows and everything else after it follow.
    transformed += (rippleBy * mat3(rippleRoot)) / max(rippleSize, vec3(1e-9));
  }
`;

/**
 * Lets a pile of separate objects shake. A wave runs outward from a hit, and every instance or mesh is pushed as one
 * rigid piece, by its own origin. Nothing bends, and nothing moves in the scene graph.
 */
export class StackRipple {
	private readonly at: Vector4[];
	private readonly way: Vector4[];
	private readonly run: Vector4[];
	/** Seconds after which a wave is over. 0 is a free place. */
	private readonly ends: number[];
	private readonly layer: MaterialLayer;
	/** Factor of all shifts. */
	private calm: number;
	private readonly origin = new Vector3();
	private readonly direction = new Vector3();

	/** @throws RangeError for a number of waves outside 1–16. */
	constructor(options: StackRippleOptions = {}) {
		const waves = options.waves ?? 4;
		if (!(Number.isInteger(waves) && waves >= 1 && waves <= 16))
			throw RangeError("waves must be a whole number from 1 to 16");
		this.calm = options.reducedMotion ? 1 / 3 : 1;
		const slots = () =>
			Array.from({ length: waves }, () => new Vector4(0, 0, 0, 0));
		this.at = slots();
		this.way = slots();
		this.run = slots().map((run) => run.set(1, 1, 1, 0));
		this.ends = Array(waves).fill(0);
		this.layer = {
			name: "ripple",
			variant: String(waves),
			uniforms: {
				uRippleAt: { value: this.at },
				uRippleWay: { value: this.way },
				uRippleRun: { value: this.run },
			},
			needs: { vertex: ["common", "project_vertex"], fragment: [] },
			edit(shader) {
				shader.vertexShader = beside(
					beside(shader.vertexShader, "common", { after: code(waves) }),
					"project_vertex",
					{ before: place },
				);
			},
		};
	}
	/**
	 * Patch a material of plain, instanced or batched meshes in place, best before its first frame. Repeating it is
	 * harmless. Other patches and an `onBeforeCompile` of the host keep working, also when they come later. Shadows
	 * follow when the `customDepthMaterial` of the mesh is patched as well.
	 */
	patch(material: Material): void {
		addLayer(material, this.layer);
	}
	/**
	 * Start a wave at a world point. The oldest wave gives way when all are running. A point that is not usable does
	 * nothing.
	 * @throws RangeError for a speed, reach or duration that is not above 0.
	 */
	hit(point: ParcelPoint, options: RippleHit = {}): void {
		const { strength = 0.08 } = options;
		const speed = above(options.speed ?? 8, "speed");
		const reach = above(options.reach ?? 4, "reach");
		const duration = above(options.duration ?? 0.7, "duration");
		if (!(strength > 0 && readPoint(point, this.origin))) return;
		let slot = 0;
		for (let i = 1; i < this.ends.length && this.ends[slot] > 0; i++)
			if (this.ends[i] === 0 || this.at[i].w > this.at[slot].w) slot = i;
		const { x, y, z } = this.origin;
		this.at[slot].set(x, y, z, 0);
		const led =
			readPoint(options.direction, this.direction) &&
			this.direction.lengthSq() > 1e-12;
		if (led) this.direction.normalize();
		else this.direction.set(0, 0, 0);
		const { x: dx, y: dy, z: dz } = this.direction;
		this.way[slot].set(dx, dy, dz, strength * this.calm);
		this.run[slot].set(speed, reach, duration, led ? 1 : 0);
		this.ends[slot] = duration + reach / speed;
	}
	/** Push a third as far, or all the way again. Waves that run now change as well. */
	setReducedMotion(reduced: boolean): void {
		const before = this.calm;
		this.calm = reduced ? 1 / 3 : 1;
		for (const way of this.way) way.w *= this.calm / before;
	}
	/** Advance by elapsed seconds, once per frame. */
	update(seconds: number): void {
		if (!(seconds > 0)) return;
		for (let i = 0; i < this.ends.length; i++) {
			if (this.ends[i] === 0) continue;
			this.at[i].w += seconds;
			if (this.at[i].w >= this.ends[i]) this.free(i);
		}
	}
	/** End all waves at once. */
	clear(): void {
		for (let i = 0; i < this.ends.length; i++) this.free(i);
	}
	/**
	 * End all waves. The added lines stay in the shaders of the patched materials without an effect, so that nothing
	 * compiles again, and end with `material.dispose()`. Safe to call more than once.
	 */
	dispose(): void {
		this.clear();
	}
	private free(slot: number) {
		this.ends[slot] = 0;
		this.way[slot].w = 0;
	}
}
