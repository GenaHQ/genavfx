import {
	Color,
	type ColorRepresentation,
	DoubleSide,
	MeshStandardMaterial,
	type Texture,
	Vector4,
} from "three";

/** Dashes along a stroke, in world units. */
export interface StrokeDash {
	/** Length of one mark, caps included. */
	mark: number;
	/** Empty distance between two marks. */
	gap: number;
	/** Distance the marks travel per second. Defaults to 0. */
	speed?: number;
	/** Rounded ends of the marks. Defaults to true. */
	round?: boolean;
}

/** Look of a stroke. */
export interface StrokeLook {
	/** Color at the start. */
	color?: ColorRepresentation;
	/** Color at the end of a gradient along the path. */
	endColor?: ColorRepresentation;
	/** Width in world units, or in CSS pixels with `widthUnits: "screen"`. Defaults to 0.2. */
	width?: number;
	/** Defaults to `world`. */
	widthUnits?: "world" | "screen";
	/** How round the strip looks in the light of the scene: 0 is flat paint, 1 a full tube. Defaults to 0. */
	relief?: number;
	/** Material roughness. Defaults to 0.45. */
	roughness?: number;
	/** Share of the color that shines without light, 0–1. Defaults to 0. */
	glow?: number;
	/** 0–1. Defaults to 1. */
	opacity?: number;
	dash?: StrokeDash | null;
	/** Repeating texture that multiplies the color. The host keeps and disposes it. */
	texture?: Texture | null;
	/** Path distance covered by one repeat of the texture. Defaults to 1. */
	textureLength?: number;
	/** Color of the edge while the stroke dissolves. Defaults to the color of the stroke. */
	edgeColor?: ColorRepresentation;
}

/** Marks that `Stroke.hit` can show at the same time. */
export const strokeHits = 6;

/** Uniforms of the stroke shader. */
export function strokeUniforms() {
	return {
		strokeSize: { value: 0.2 },
		/** Viewport height in CSS pixels for a screen-space width, 0 for world units. */
		strokeScreen: { value: 0 },
		strokeLength: { value: 0 },
		strokeEnd: { value: new Color("#ffffff") },
		strokeRelief: { value: 0 },
		strokeGlow: { value: 0 },
		/** Visible part of the path, in path distance. */
		strokeFrom: { value: -1e6 },
		strokeTo: { value: 1e6 },
		/** Mark, period, offset and roundness of dashes. A period of 0 turns them off. */
		strokeDash: { value: new Vector4() },
		strokeMap: { value: null as Texture | null },
		strokeMapLength: { value: 1 },
		strokeDissolve: { value: 0 },
		strokeEdge: { value: new Color("#ffffff") },
		/** 1 is fresh ink, 0 is dry. */
		strokeWet: { value: 0 },
		strokeFlash: { value: new Color("#ffffff") },
		/** Strength of the whole highlight, position of a passing band and its half width. */
		strokeBand: { value: new Vector4(0, 0, 0, 0) },
		/** Path distance, strength and reach of each hit. */
		strokeHit: {
			value: Array.from({ length: strokeHits }, () => new Vector4(0, 0, 1, 0)),
		},
	};
}
/** Result of `strokeUniforms`. */
export type StrokeUniforms = ReturnType<typeof strokeUniforms>;

const vertexHead = `
  attribute vec2 strokeOffset;
  attribute float strokeTravel;
  attribute float strokeWidth;
  uniform float strokeSize;
  uniform float strokeScreen;
  uniform vec4 strokeHit[${strokeHits}];
  varying vec2 vStroke;
  varying float vTravel;
  varying float vHalf;
  varying vec3 vStrokePlace;
`;
const vertexBody = `
  vec3 transformed = position;
  float strokeHalf = strokeSize * strokeWidth * .5;
  if (strokeScreen > 0.) {
    vec4 strokeClip = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    float strokeScale = length(vec3(modelMatrix[0]));
    strokeHalf *= 2. * strokeClip.w / (projectionMatrix[1][1] * strokeScreen * strokeScale);
  }
  for (int i = 0; i < ${strokeHits}; i++) {
    float away = (strokeTravel - strokeHit[i].x) / strokeHit[i].z;
    strokeHalf *= 1. + .22 * strokeHit[i].y * exp(-away * away * 4.);
  }
  transformed.xy += strokeOffset * strokeHalf;
  vStroke = strokeOffset;
  vTravel = strokeTravel;
  vHalf = strokeHalf;
  vStrokePlace = transformed;
`;
const fragmentHead = `
  uniform float strokeLength;
  uniform vec3 strokeEnd;
  uniform float strokeRelief;
  uniform float strokeGlow;
  uniform float strokeFrom;
  uniform float strokeTo;
  uniform vec4 strokeDash;
  uniform sampler2D strokeMap;
  uniform float strokeMapLength;
  uniform float strokeDissolve;
  uniform vec3 strokeEdge;
  uniform float strokeWet;
  uniform vec3 strokeFlash;
  uniform vec4 strokeBand;
  uniform vec4 strokeHit[${strokeHits}];
  varying vec2 vStroke;
  varying float vTravel;
  varying float vHalf;
  varying vec3 vStrokePlace;
  float strokeHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float strokeNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(strokeHash(i), strokeHash(i + vec2(1, 0)), f.x), mix(strokeHash(i + vec2(0, 1)), strokeHash(i + vec2(1, 1)), f.x), f.y);
  }
  float strokeShine() {
    float band = strokeBand.z > 0. ? exp(-pow((vTravel - strokeBand.y) / strokeBand.z, 2.)) * strokeBand.w : 0.;
    float shine = strokeBand.x + band;
    for (int i = 0; i < ${strokeHits}; i++) {
      float away = (vTravel - strokeHit[i].x) / strokeHit[i].z;
      shine += .55 * strokeHit[i].y * exp(-away * away * 4.);
    }
    return clamp(shine, 0., 1.);
  }
`;
const fragmentColor = `
  float strokeAcross = min(1., length(vStroke));
  // The visible part keeps round ends while it grows and shrinks.
  float strokeBeyond = max(strokeFrom - vTravel, vTravel - strokeTo);
  if (strokeBeyond > 0. && length(vec2(strokeBeyond, strokeAcross * vHalf)) > vHalf) discard;
  if (strokeDash.y > 0.) {
    float place = mod(vTravel - strokeDash.z, strokeDash.y) - strokeDash.y * .5;
    float over = abs(place) - strokeDash.x * .5 + (strokeDash.w > .5 ? vHalf : 0.);
    if (over > 0. && (strokeDash.w < .5 || length(vec2(over, strokeAcross * vHalf)) > vHalf)) discard;
  }
  float strokeAlong = strokeLength > 0. ? clamp(vTravel / strokeLength, 0., 1.) : 0.;
  diffuseColor.rgb = mix(diffuseColor.rgb, strokeEnd, strokeAlong);
  #ifdef STROKE_MAP
    diffuseColor *= texture2D(strokeMap, vec2(vTravel / strokeMapLength, vStroke.x * .5 + .5));
  #endif
  diffuseColor.rgb *= 1. - .16 * strokeWet;
  float strokeBurn = 0.;
  if (strokeDissolve > 0.) {
    float grain = strokeNoise(vStrokePlace.xy / vHalf * 1.7) * .65 + strokeNoise(vStrokePlace.xy / vHalf * 4.3 + 9.) * .35;
    float left = grain - strokeDissolve * 1.08 + .04;
    if (left < 0.) discard;
    strokeBurn = 1. - smoothstep(0., .14, left);
    diffuseColor.rgb = mix(diffuseColor.rgb, strokeEdge, strokeBurn);
  }
`;
const fragmentNormal = `
  vec2 strokeSlope = vStroke * strokeRelief;
  float strokeSteep = min(.98, dot(strokeSlope, strokeSlope));
  strokeSlope *= sqrt(strokeSteep / max(1e-6, dot(strokeSlope, strokeSlope)));
  vec3 normal = normalize(vStrokeRight * strokeSlope.x + vStrokeUp * strokeSlope.y + vStrokeFront * sqrt(1. - strokeSteep));
  vec3 nonPerturbedNormal = normal;
`;

/** Lit material of `Stroke`. */
export class StrokeMaterial extends MeshStandardMaterial {
	/** Uniforms that `Stroke` animates. */
	readonly stroke = strokeUniforms();

	/** Create the material. */
	constructor(look: StrokeLook = {}) {
		super({ side: DoubleSide, roughness: 0.45 });
		this.setLook({ color: "#10254d", ...look });
	}

	/** Change parts of the look. Fields that are left out keep their value. */
	setLook(look: StrokeLook): void {
		const u = this.stroke;
		if (look.color !== undefined) {
			this.color.set(look.color);
			if (look.endColor === undefined) u.strokeEnd.value.copy(this.color);
			if (look.edgeColor === undefined) u.strokeEdge.value.copy(this.color);
		}
		if (look.endColor !== undefined) u.strokeEnd.value.set(look.endColor);
		if (look.edgeColor !== undefined) u.strokeEdge.value.set(look.edgeColor);
		if (look.width !== undefined) {
			if (!(look.width > 0)) throw RangeError("width must be positive");
			u.strokeSize.value = look.width;
		}
		if (look.relief !== undefined) u.strokeRelief.value = look.relief;
		if (look.roughness !== undefined) this.roughness = look.roughness;
		if (look.glow !== undefined) u.strokeGlow.value = look.glow;
		if (look.opacity !== undefined) {
			this.opacity = look.opacity;
			// Depth is still written, so that the overlaps inside a stroke do not show twice.
			this.transparent = look.opacity < 1;
		}
		if (look.dash !== undefined) {
			const { mark = 0, gap = 0, round = true } = look.dash ?? {};
			if (look.dash && !(mark > 0 && gap >= 0))
				throw RangeError("A dash needs a positive mark and no negative gap");
			u.strokeDash.value.set(
				mark,
				mark + gap,
				u.strokeDash.value.z,
				round ? 1 : 0,
			);
		}
		if (look.textureLength !== undefined)
			u.strokeMapLength.value = look.textureLength;
		if (look.texture !== undefined) {
			u.strokeMap.value = look.texture;
			this.defines = { ...this.defines };
			if (look.texture) this.defines.STROKE_MAP = "";
			else delete this.defines.STROKE_MAP;
			this.needsUpdate = true;
		}
	}

	override onBeforeCompile(shader: {
		uniforms: Record<string, unknown>;
		vertexShader: string;
		fragmentShader: string;
	}): void {
		Object.assign(shader.uniforms, this.stroke);
		// The strip has no normals. Its plane gives the axes, and the shader bends them across the width.
		const axes =
			"varying vec3 vStrokeRight;\nvarying vec3 vStrokeUp;\nvarying vec3 vStrokeFront;\n";
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", `#include <common>\n${vertexHead}${axes}`)
			.replace(
				"#include <beginnormal_vertex>",
				"vec3 objectNormal = vec3(0., 0., 1.);",
			)
			.replace(
				"#include <begin_vertex>",
				`${vertexBody}
  vStrokeRight = normalize(normalMatrix * vec3(1., 0., 0.));
  vStrokeUp = normalize(normalMatrix * vec3(0., 1., 0.));
  vStrokeFront = normalize(normalMatrix * vec3(0., 0., 1.));`,
			);
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", `#include <common>\n${fragmentHead}${axes}`)
			.replace("#include <color_fragment>", fragmentColor)
			.replace("#include <normal_fragment_begin>", fragmentNormal)
			.replace(
				"#include <roughnessmap_fragment>",
				"float roughnessFactor = roughness * (1. - .6 * strokeWet);",
			)
			.replace(
				"#include <emissivemap_fragment>",
				`totalEmissiveRadiance += diffuseColor.rgb * strokeGlow + strokeEdge * strokeBurn * .5;
  totalEmissiveRadiance = mix(totalEmissiveRadiance, strokeFlash, strokeShine() * .75);`,
			);
	}
	override customProgramCacheKey(): string {
		return "genavfx-stroke";
	}
}
