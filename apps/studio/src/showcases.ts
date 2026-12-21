import { type DocumentVFX, type Layer, makeLayer } from "@genavfx/core";

type Point = Layer["position"];
function layer(
	kind: Layer["kind"],
	delay: number,
	duration: number,
	colors: string,
	scale: number | Point,
	options: Partial<Layer> = {},
): Layer {
	const [color, endColor] = colors.split(" ").map((c) => `#${c}`);
	return {
		...makeLayer(kind),
		delay,
		duration,
		color,
		endColor,
		scale: typeof scale === "number" ? [scale, scale, scale] : scale,
		...options,
	};
}
function compose(name: string, ...layers: Layer[]): DocumentVFX {
	return {
		name,
		version: 1,
		layers: layers.map((l, i) => ({
			...l,
			seed: 1301 + i * 997 + name.charCodeAt(0),
		})),
	};
}
const heart: Point = [0, 0.9, 0];
const fire = "ffeb87 ff4214",
	ice = "4f94ff a8faff",
	spark = "a467ff 4cdeff",
	gold = "ffa64c fffbb5";
export const showcases = [
	compose(
		"Solar Rupture",
		layer("EnergySphere", 0, 2.14, fire, 0.61, {
			position: heart,
			motion: "in",
			curve: "easeIn",
		}),
		layer("RibbonTrail", 0, 2.46, "ff4e15 ffd960", 0.81, {
			position: heart,
			rotation: [0.42, 0.3, 0.14],
			motion: "in",
		}),
		layer("RibbonTrail", 0.23, 1.98, fire, 0.64, {
			position: heart,
			rotation: [-1, 0.55, -1.3],
			motion: "in",
		}),
		layer("FlameVolume", 1.65, 2.18, "ffb634 ff3409", [1.69, 1.13, 1.69], {
			count: 79,
			opacity: 0.72,
			curve: "easeOut",
		}),
		layer("ImpactFlash", 1.86, 0.61, "fff2be ff6114", 1.15, {
			position: heart,
		}),
		layer("ShockwaveRing", 1.92, 2.68, "ffcb51 ee3211", 1.06, {
			curve: "easeOut",
		}),
		layer("RadialBurst", 1.95, 2.45, fire, 0.87, {
			position: heart,
			count: 117,
		}),
		layer("SparkEmitter", 1.77, 3.23, "ffdb72 ff4814", 1.1, {
			rotation: [0.29, 0, 1.54],
			count: 145,
		}),
		layer("SmokeVolume", 2.35, 2.65, "bc6446 52516b", 1.12, {
			opacity: 0.9,
			count: 80,
		}),
		layer("ShockwaveRing", 1.76, 3.24, "ffc146 ea4712", 0.83, {
			curve: "easeOut",
			opacity: 0.81,
		}),
		layer("FlameVolume", 1.92, 1.8, "ff8012 ff3912", [1.64, 0.82, 1.34], {
			position: [0, 0.35, 0],
			rotation: [0, 0, 1.14],
			opacity: 0.71,
		}),
		layer("FlameVolume", 1.98, 1.61, "ffad21 ff2304", [1.6, 1.25, 1.2], {
			position: [0, 0.46, 0],
			rotation: [0.2, 0, -0.97],
			opacity: 0.68,
		}),
		layer("ParticleEmitter", 2, 3, "ffdf51 f24b07", [1.18, 1.25, 1.34], {
			position: [0, 0.46, 0],
			count: 105,
		}),
	),
	compose(
		"Glacial Judgment",
		layer("GroundDecal", 0, 5, ice, 1.22),
		layer("SmokeVolume", 0, 2.3, "577ecd 88e3ff", [1.12, 0.45, 1], {
			opacity: 0.62,
		}),
		layer("CrystalShard", 1.14, 3.8, ice, [0.81, 1.03, 0.79], {
			count: 11,
			curve: "easeOut",
		}),
		layer("CrystalShard", 1.6, 2.42, "c5fcff 437afa", [1.31, 0.57, 1.21], {
			count: 16,
			rotation: [0, 1.3, 0],
		}),
		layer("MeshEmitter", 1.74, 2.82, "c5fcff 328aff", 0.94, { count: 52 }),
		layer("ShockwaveRing", 1.55, 2.23, "ebffff 398eff", 1.16, {
			curve: "easeOut",
		}),
		layer("ParticleEmitter", 0.76, 4.24, "86daff dbffff", [1.52, 1.2, 1.32], {
			motion: "in",
			count: 162,
		}),
	),
	compose(
		"Tempest Fang",
		layer("EnergySphere", 0, 1.98, spark, 0.43, {
			position: [-1.28, 1.6, 0],
			motion: "in",
		}),
		layer("LightningBolt", 0.02, 1.92, spark, 0.54, {
			position: [-1.08, 1.48, 0],
			rotation: [0, 0.28, -1.1],
		}),
		layer("ProjectileTrail",.53,2.25,"a58aff 5edbff",.91,{position:heart,rotation:[.1,.1,-.31],count:99}),layer("WeaponTrail", 0.97, 2.46, "6330ef 97faff", 1.13, {
			position: heart,
			rotation: [0.44, 0, -0.31],
		}),
		layer("WeaponTrail", 1.34, 3.66, "57deff 4926e1", 1.05, {
			position: heart,
			rotation: [0.47, 0.04, -0.31],
			opacity: 0.49,
		}),
		layer("LightningBolt", 1.43, 2.84, "e2fbff 6344ff", 1.12, {
			position: heart,
			rotation: [0, 0.25, -0.31],
		}),
		layer("ImpactFlash", 2.01, 0.83, "f1ffff 6249ff", 0.81, {
			position: [1.3, 0.5, 0],
		}),
		layer("SparkEmitter", 2.02, 2.98, spark, 0.77, {
			position: [1.22, 0.5, 0],
			rotation: [0, 0, 1.67],
			count: 106,
		}),
	),
	compose(
		"Astral Singularity",
		layer("EnergySphere", 0, 3.75, "311169 060214", 1.06, {
			position: heart,
			motion: "in",
			curve: "easeIn",
		}),
		layer("DistortionField", 0, 4.12, "8c4af7 ff64aa", 1.02, {
			position: heart,
			motion: "in",
			curve: "easeIn",
		}),
		layer("RibbonTrail", 0.08, 3.44, "c585ff 724dff", 1.08, {
			position: heart,
			rotation: [0.39, 0.1, 0.42],
		}),
		layer("RibbonTrail", 0.23, 3.4, "ef589d f6b4ff", 0.96, {
			position: heart,
			rotation: [1, 0.2, -0.69],
		}),
		layer("RadialBurst", 0, 3.68, "754aff fc94f4", 1.2, {
			motion: "in",
			count: 186,
			position: heart,
			curve: "easeIn",
		}),
		layer("ParticleEmitter", 0, 3.63, "7244eb ff66b7", 1.35, {
			position: heart,
			motion: "in",
			count: 130,
		}),
		layer("ImpactFlash", 3.44, 0.7, "fdaeff b166ff", 1.25, { position: heart }),
		layer("ShockwaveRing", 3.59, 1.41, "ffe0ff bd53ff", 1.07, {
			position: heart,
			rotation: [0.42, 0, 0.26],
		}),
		layer("RibbonTrail",3.63,1.37,"fad7ff b056ff",1.21,{rotation:[.7,.4,.4],position:heart}),layer("RadialBurst", 3.56, 1.44, "ff7fbe 6f42ff", 1.15, {
			position: heart,
			count: 221,
			curve: "easeOut",
		}),
	),
	compose(
		"Celestial Rebirth",
		layer("MagicCircle", 0, 5, gold, 1.18),
		layer("ParticleEmitter", 0.1, 4.9, "ffe18e 6affce", 1.24, { count: 140 }),
		layer("EnergyBeam", 1.26,3.15,"ffd967 88ffc9",[1.37,.71,1.37],{position:[0,1.34,0],rotation:[0,0,Math.PI/2],opacity:.21}),layer("EnergyBeam", 1.47, 2.54, "fffcca 6bffdc", [0.59, 0.68, 0.59], {
			position: [0, 1.34, 0],
			opacity: 0.55,
			rotation: [0, 0, Math.PI / 2],
		}),
		layer("RibbonTrail", 0.91, 3.86, "65fce1 ffda77", 0.61, {
			position: heart,
			rotation: [0.1, 0, 0.28],
		}),
		layer("MagicCircle", 0.68, 3.95, "5cf8cd fffdd6", 0.78, {
			position: [0, 0.58, 0],
		}),
		layer("ShockwaveRing", 1.94, 2.92, gold, 0.88, { position: [0, 1.69, 0] }),
		layer("MeshEmitter", 1.36, 3.64, gold, [0.92, 1.16, 0.76], { count: 28 }),
		layer("AuraField", 0.24, 4.76, "30bd9b ffd988", 1.09, {
			position: heart,
			opacity: 0.62,
		}),
	),
];
