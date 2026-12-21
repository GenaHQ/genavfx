export { Composition } from "./generated/genavfx_wasm.js";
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
export interface Layer {
	kind: (typeof kinds)[number];
	position: Vec3;
	rotation: Vec3;
	scale: Vec3;
	seed: number;
	color: string;
	endColor: string;
	opacity: number;
	delay: number;
	duration: number;
	quality: "low" | "medium" | "high" | "ultra";
	curve: "linear" | "easeIn" | "easeOut" | "smooth";
	motion: "out" | "in";
	count: number;
}
export interface DocumentVFX {
	version: 1;
	name: string;
	layers: Layer[];
}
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
