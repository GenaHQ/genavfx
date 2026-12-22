/**
 * Validated laboratory composition held in Wasm. Load the module with `createRuntime` before constructing one.
 * The constructor takes `DocumentVFX` JSON of at most 64 KiB. `seek(seconds)` samples a nonnegative time and
 * returns an owned Float32Array with 17 floats per instance. `serialize()` returns the document as JSON.
 * Invalid documents or times throw the Rust message as a string. Call `free()` when finished.
 */
export { Composition } from "./generated/genavfx_wasm.js";
/** Names of the 20 laboratory primitives. The array index is the primitive ID in the instance stream. */
export const kinds = [
	"ParticleEmitter",
	"MeshEmitter",
	"RibbonTrail",
	"WeaponTrail",
	"EnergyBeam",
	"LightningBolt",
	"ShockwaveRing",
	"RadialBurst",
	"GroundDecal",
	"EnergySphere",
	"MagicCircle",
	"CrystalShard",
	"SmokeVolume",
	"FlameVolume",
	"DissolveMesh",
	"ImpactFlash",
	"DistortionField",
	"AuraField",
	"ProjectileTrail",
	"SparkEmitter",
] as const;
type Vec3 = [number, number, number];
/** One timed primitive in a `DocumentVFX`. All fields are required and Rust rejects values outside the noted ranges. */
export interface Layer {
	/** Primitive to sample. */
	kind: (typeof kinds)[number];
	/** World-space XYZ offset, each from -1000 to 1000. */
	position: Vec3;
	/** XYZ rotation in radians, each from -1000 to 1000. */
	rotation: Vec3;
	/** XYZ scale, each from 0.001 to 1000. */
	scale: Vec3;
	/** Unsigned 32-bit seed for the layer's random variation. */
	seed: number;
	/** Start color as `#RRGGBB`. */
	color: string;
	/** End color as `#RRGGBB`. Interpolated from `color` in linear RGB along `curve`. */
	endColor: string;
	/** Opacity from 0 to 1. A layer at 0 emits no instances. */
	opacity: number;
	/** Start time in seconds, from 0 to 60. */
	delay: number;
	/** Active time in seconds, from 0.01 to 60. */
	duration: number;
	/** Detail tier. Scales `count` to 20, 45, 75 or 100% from low to ultra and sets shader detail. */
	quality: "low" | "medium" | "high" | "ultra";
	/** Easing applied to the layer's normalized time. */
	curve: "linear" | "easeIn" | "easeOut" | "smooth";
	/** Direction of spatial progress. `in` reverses it without reversing the color. */
	motion: "out" | "in";
	/**
	 * Particle or path segment budget before quality scaling, from 1 to 512. RibbonTrail, WeaponTrail and
	 * LightningBolt clamp the scaled value to 8–128. Single-surface kinds ignore it.
	 */
	count: number;
}
/** Laboratory composition document. Separate from the Studio `Effect` format. */
export interface DocumentVFX {
	/** Format version. */
	version: 1;
	/** Display name of 1–128 characters. */
	name: string;
	/** Between 1 and 64 layers, sampled in order. */
	layers: Layer[];
}
/** Create a layer of the given kind with default values: four seconds at the origin, high quality and a count of 64. */
export function makeLayer(kind: Layer["kind"]): Layer {
	return {
		kind,
		position: [0, 0, 0],
		rotation: [0, 0, 0],
		scale: [1, 1, 1],
		seed: 2026,
		color: "#66ddff",
		endColor: "#815bff",
		opacity: 1,
		delay: 0,
		duration: 4,
		quality: "high",
		curve: "linear",
		motion: "out",
		count: 64,
	};
}
