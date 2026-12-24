import {
	Color,
	type ColorRepresentation,
	Group,
	MeshStandardMaterial,
	Vector3,
} from "three";
import { SurfaceFlow, type SurfaceFlowOptions } from "./surface-flow";

/** Look of stylized open water. Distances are in object units. */
export interface OceanOptions {
	/** Color at the shore. */
	shallow?: ColorRepresentation;
	/** Color far from the shore. */
	deep?: ColorRepresentation;
	/** Color of foam and highlights. */
	foam?: ColorRepresentation;
	/** Distance from the shore at which the deep color is reached. Defaults to 0.42. */
	reach?: number;
	/** Size of the shading waves, 0–1. They tilt the light and do not move the surface. Defaults to 0.5. */
	waves?: number;
	/** Pace of all movement. Defaults to 1. */
	speed?: number;
	/** Size of the ripple pattern. Defaults to 1. */
	scale?: number;
	/**
	 * `high` draws waves, ripples and moving foam, `medium` leaves out the waves, and `low` keeps the
	 * colors and a still line of foam. Defaults to `high`.
	 */
	quality?: "low" | "medium" | "high";
}

/** Uniforms of `oceanShader`. Share one set between all materials of a sea. */
export interface OceanUniforms {
	[name: string]: { value: unknown };
	oceanTime: { value: number };
	oceanShallow: { value: Color };
	oceanDeep: { value: Color };
	oceanFoam: { value: Color };
	/** Reach, wave size, speed and pattern scale. */
	oceanLook: { value: number[] };
}

/** Create the uniforms. Advance `oceanTime.value` by elapsed seconds. */
export function createOceanUniforms(options: OceanOptions = {}): OceanUniforms {
	return {
		oceanTime: { value: 0 },
		oceanShallow: { value: new Color(options.shallow ?? "#72e3da") },
		oceanDeep: { value: new Color(options.deep ?? "#36bbdd") },
		oceanFoam: { value: new Color(options.foam ?? "#ffffff") },
		oceanLook: {
			value: [
				options.reach ?? 0.42,
				options.waves ?? 0.5,
				options.speed ?? 1,
				options.scale ?? 1,
			],
		},
	};
}

/**
 * GLSL for a fragment shader that already draws something else, such as land and sea in one mesh.
 *
 * `oceanColor(place, shore)` takes an object-space position and the distance from the coast, positive
 * over water. `oceanBump(place, normal, view)` tilts a view-space normal. Both work on any shape,
 * because they sample space and not texture coordinates. Define `OCEAN_QUALITY` as 0, 1 or 2 first.
 */
export const oceanShader = `
  uniform float oceanTime;
  uniform vec3 oceanShallow;
  uniform vec3 oceanDeep;
  uniform vec3 oceanFoam;
  uniform float oceanLook[4];
  float oceanHash(vec3 p) { return fract(sin(dot(p, vec3(17.1, 113.5, 71.7))) * 43758.5); }
  float oceanNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(
      mix(mix(oceanHash(i), oceanHash(i + vec3(1, 0, 0)), f.x), mix(oceanHash(i + vec3(0, 1, 0)), oceanHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(oceanHash(i + vec3(0, 0, 1)), oceanHash(i + vec3(1, 0, 1)), f.x), mix(oceanHash(i + vec3(0, 1, 1)), oceanHash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  vec3 oceanColor(vec3 place, float shore) {
    float reach = oceanLook[0], time = oceanTime * oceanLook[2];
    vec3 color = mix(oceanShallow, oceanDeep, smoothstep(reach * .14, reach, shore));
    float foam = .8 * (1. - smoothstep(reach * .07, reach * .14, shore));
    #if OCEAN_QUALITY > 0
      vec3 p = place * oceanLook[3];
      // A second line of foam washes toward the coast and thins out on the way.
      float wash = fract(time * .16 + oceanNoise(p * .8) * .35);
      float line = reach * mix(.75, .1, wash) + (oceanNoise(p * 5.) - .5) * reach * .14;
      foam = max(foam, .75 * sin(3.1416 * wash) * (1. - smoothstep(reach * .025, reach * .06, abs(shore - line))));
      float ripple = abs(oceanNoise(p * vec3(1.9, 3.1, 1.9) + vec3(time * .12, time * .05, 0.)) - .5);
      float patches = smoothstep(.5, .68, oceanNoise(p * .9 + 7.)) * smoothstep(reach * .7, reach * 1.2, shore);
      color = mix(color, oceanShallow + .22, .75 * smoothstep(.02, .008, ripple) * patches);
    #endif
    return mix(color, oceanFoam, foam);
  }
  vec3 oceanBump(vec3 place, vec3 normal, vec3 view) {
    #if OCEAN_QUALITY > 1
      vec3 p = place * oceanLook[3];
      float time = oceanTime * oceanLook[2];
      float height = .05 * oceanLook[1] / oceanLook[3] * (
        sin(dot(p, vec3(2.1, 3.4, 1.3)) + time * 1.1) + sin(dot(p, vec3(-2.7, 2.2, 2.9)) - time * .9) + .6 * sin(dot(p, vec3(1.1, -4.6, 3.7)) + time * 1.6));
      vec3 dx = dFdx(view), dy = dFdy(view);
      vec3 rx = cross(dy, normal), ry = cross(normal, dx);
      float area = dot(dx, rx);
      vec3 slope = sign(area) * (dFdx(height) * rx + dFdy(height) * ry);
      return normalize(abs(area) * normal - slope);
    #else
      return normal;
    #endif
  }
`;

/** `OCEAN_QUALITY` of an option set. */
export const oceanQuality = ({ quality = "high" }: OceanOptions = {}): number =>
	({ low: 0, medium: 1, high: 2 })[quality];

/**
 * Standard material for a separate water surface of any shape, spheres included.
 *
 * Give the geometry a float attribute `shore` with the distance from the coast to get shallows and
 * foam. Without it everything is deep water. Call `update` every frame.
 */
export class OceanMaterial extends MeshStandardMaterial {
	private readonly water: OceanUniforms;

	/** Create the material. */
	constructor(options: OceanOptions = {}) {
		super({ roughness: 0.3 });
		this.water = createOceanUniforms(options);
		this.defines = { ...this.defines, OCEAN_QUALITY: oceanQuality(options) };
	}

	override onBeforeCompile(shader: {
		uniforms: Record<string, unknown>;
		vertexShader: string;
		fragmentShader: string;
	}): void {
		Object.assign(shader.uniforms, this.water);
		// WebGL reads a missing attribute as 0, so the depth is stored with an offset of its own.
		shader.vertexShader = shader.vertexShader
			.replace(
				"#include <common>",
				"#include <common>\nattribute float shore;\nvarying float vShore;\nvarying vec3 vOceanPlace;",
			)
			.replace(
				"#include <begin_vertex>",
				"#include <begin_vertex>\nvShore = shore == 0. ? 1e3 : shore;\nvOceanPlace = position;",
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				"#include <common>",
				`#include <common>\nvarying float vShore;\nvarying vec3 vOceanPlace;\n${oceanShader}`,
			)
			.replace(
				"#include <color_fragment>",
				"#include <color_fragment>\ndiffuseColor.rgb *= oceanColor(vOceanPlace, vShore);",
			)
			.replace(
				"#include <normal_fragment_maps>",
				"#include <normal_fragment_maps>\nnormal = oceanBump(vOceanPlace, normal, -vViewPosition);",
			);
	}

	override customProgramCacheKey(): string {
		return `genavfx-ocean-${this.defines?.OCEAN_QUALITY}`;
	}

	/** Advance the water by elapsed seconds. */
	update(seconds: number): void {
		this.water.oceanTime.value = (this.water.oceanTime.value + seconds) % 3600;
	}
}

/** Shape and look of a `Waterfall`. */
export interface WaterfallOptions extends Omit<SurfaceFlowOptions, "pattern"> {
	/** Width of the sheet. Defaults to 1. */
	width?: number;
	/** Drop from the lip to the foot. Defaults to 2. */
	height?: number;
	/** How far the water shoots forward while it falls. Defaults to a quarter of the height. */
	reach?: number;
}

/**
 * A curved sheet of falling water in one draw call. It starts at the lip, which is `height` above the
 * origin of `object`, and falls toward +Z.
 *
 * Add mist and foam where it lands: play the particle presets `water-mist` and `water-foam` at `foot`
 * converted to world space.
 */
export class Waterfall {
	/** Place and turn this in the scene. */
	readonly object = new Group();
	/** Where the water lands, in the space of `object`. */
	readonly foot: Vector3;
	private readonly flow: SurfaceFlow;

	/** Build the sheet. It is empty until `fill`. */
	constructor(options: WaterfallOptions = {}) {
		const { width = 1, height = 2, reach = height / 4, ...look } = options;
		const points: Vector3[] = [];
		const steps = 24;
		for (let i = 0; i <= steps; i++) {
			// Level over the lip, then a parabola like any falling body.
			const t = i / steps;
			points.push(new Vector3(0, height * (1 - t * t), reach * t));
		}
		const normals = points.map((_, i) => {
			const a = points[Math.max(0, i - 1)];
			const b = points[Math.min(steps, i + 1)];
			return new Vector3(0, b.z - a.z, a.y - b.y).normalize();
		});
		this.flow = new SurfaceFlow([{ points, normals, width }], {
			speed: height,
			spacing: height * 0.45,
			...look,
			pattern: "fall",
		});
		this.foot = points[steps].clone();
		this.object.add(this.flow.object);
	}

	/** Filled share, 0–1. The water starts at the lip. */
	fill(amount: number): void {
		this.flow.set(0, { amount });
	}

	/** Advance the pattern by elapsed seconds. */
	update(seconds: number): void {
		this.flow.update(seconds);
	}

	/** Remove the object and free its geometry and material. */
	dispose(): void {
		this.object.removeFromParent();
		this.flow.dispose();
	}
}
