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
const fire = "ff9d28 ff3c0f",
	ice = "4f94ff a8faff",
	spark = "a467ff 4cdeff",
	gold = "ffa64c fffbb5";
export const showcases = [
	compose(
		"Solar Rupture",
		layer("EnergySphere", 0, 2.29, "ff7018 fff39b", 0.72, {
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
		layer("FlameVolume", 2.04, 1.97, "ffb634 ff3409", [1.69, 1.13, 1.69], {
			count: 74,
			opacity: 0.57,
			curve: "easeOut",
		}),
		layer("ImpactFlash", 2.08, 0.94, "ffbd50 ff4214", 1.35, {
			position: heart,
		}),
		layer("ShockwaveRing", 2.11, 2.52, "ffcb51 ee3211", 1.06, {
			curve: "easeOut",
		}),
		layer("RadialBurst", 2.12, 2.45, fire, 1.09, {
			position: heart,
			count: 117,
			curve: "easeOut",
		}),
		layer("SparkEmitter", 2.1, 2.9, "ffdb72 ff4814", 1.1, {
			rotation: [0.29, 0, 1.54],
			count: 145,
		}),
		layer("SmokeVolume", 2.35, 2.65, "bc6446 52516b", 1.12, {
			opacity: 0.9,
			count: 80,
		}),
		layer("ShockwaveRing", 2.26, 2.74, "ffc146 ea4712", 0.83, {
			curve: "easeOut",
			opacity: 0.81,
		}),
		layer("FlameVolume", 2.12, 1.8, "ff8012 ff3912", [1.64, 0.82, 1.34], {
			position: [0, 0.35, 0],
			rotation: [0, 0, 1.14],
			opacity: 0.71,
		}),
		layer("FlameVolume", 2.18, 1.61, "ffad21 ff2304", [1.6, 1.25, 1.2], {
			position: [0, 0.46, 0],
			rotation: [0.2, 0, -0.97],
			opacity: 0.68,
		}),
		layer("ParticleEmitter", 2, 3, "ffdf51 f24b07", [1.18, 1.25, 1.34], {
			position: [0, 0.46, 0],
			count: 105,
		}),
		layer("RadialBurst", 0.14, 1.99, "ff5113 fff88c", 1.25, {
			position: heart,
			motion: "in",
			count: 144,
			curve: "easeIn",
		}),
		layer("ShockwaveRing", 0.37, 1.82, "dc3412 ffd087", 0.89, {
			position: heart,
			rotation: [0.43, 0, -0.23],
			motion: "in",
			opacity: 0.54,
		}),
		layer("ImpactFlash", 0.36, 1.69, "ff8811 ff3904", 1.05, {
			position: heart,
			opacity: 0.42,
		}),
		layer("RadialBurst", 2.2, 1.24, "ffcb56 f95109", 1.04, {
			position: heart,
			rotation: [0.13, 0.8, 1.1],
			curve: "easeOut",
			count: 79,
		}),
	),
	compose(
		"Glacial Judgment",
		layer("GroundDecal", 0, 5, ice, 1.22),
		layer("SmokeVolume", 0, 2.3, "577ecd 88e3ff", [1.12, 0.45, 1], {
			opacity: 0.62,
		}),
		layer("CrystalShard", 1.48, 3.52, ice, [0.81, 1.03, 0.79], {
			count: 11,
			curve: "easeOut",
		}),
		layer("CrystalShard", 1.89, 2.51, "c5fcff 437afa", [1.31, 0.57, 1.21], {
			count: 16,
			rotation: [0, 1.3, 0],
		}),
		layer("MeshEmitter", 1.74, 2.82, "c5fcff 328aff", 0.94, { count: 52 }),
		layer("ShockwaveRing", 1.66, 2.23, "ebffff 398eff", 1.16, {
			curve: "easeOut",
		}),
		layer("ParticleEmitter", 0.76, 4.24, "86daff dbffff", [1.52, 1.2, 1.32], {
			motion: "in",
			count: 162,
		}),
		layer("ShockwaveRing", 0.12, 1.48, "277eea d0fdff", 1.07, {
			motion: "in",
			curve: "easeIn",
			opacity: 0.58,
		}),
		layer("RadialBurst", 0.06, 1.61, "5ac9ff dfffff", [1.36, 0.37, 1.32], {
			position: [0, 0.23, 0],
			motion: "in",
			count: 156,
		}),
		layer("ImpactFlash", 1.59, 0.71, "7eeaff 4882fa", 1.13, {
			position: [0.14, 0.33, 0.33],
		}),
		layer("CrystalShard", 1.57, 2.55, "247ada b3fbff", [0.41, 1.06, 0.41], {
			rotation: [0, 0.5, 0.09],
			count: 7,
			curve: "easeOut",
		}),
		layer("SmokeVolume", 1.69, 2.93, "aedbff 3478cf", [1.47, 0.41, 1.36], {
			count: 83,
		}),
		layer("ImpactFlash", 2.32, 0.78, "95faff 4c88ff", 0.76, {
			position: [-0.29, 1.1, 0.53],
			opacity: 0.7,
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
		layer("ProjectileTrail", 0.53, 2.25, "a58aff 5edbff", 0.91, {
			position: heart,
			rotation: [0.1, 0.1, -0.31],
			count: 99,
		}),
		layer("WeaponTrail", 1.34, 1.67, "883cff 97faff", 1.13, {
			position: heart,
			rotation: [0.44, 0, -0.31],
		}),
		layer("WeaponTrail", 1.88, 3.12, "57deff 4926e1", 1.05, {
			position: heart,
			rotation: [0.47, 0.04, -0.31],
			opacity: 0.49,
		}),
		layer("LightningBolt", 1.74, 2.16, "e2fbff 6344ff", 1.12, {
			position: heart,
			rotation: [0, 0.25, -0.31],
		}),
		layer("ImpactFlash", 2.36, 0.86, "f1ffff 6249ff", 0.81, {
			position: [1.3, 0.5, 0],
		}),
		layer("SparkEmitter", 2.37, 2.63, spark, 0.77, {
			position: [1.22, 0.5, 0],
			rotation: [0, 0, 1.67],
			count: 106,
		}),
		layer("RibbonTrail", 0, 1.81, "3c2dd2 d186ff", 0.58, {
			position: [-1.28, 1.6, 0],
			rotation: [0.45, 0, 0.86],
			motion: "in",
		}),
		layer("RadialBurst", 0.04, 1.92, "6353ff 51efff", 0.64, {
			position: [-1.28, 1.6, 0],
			count: 93,
			motion: "in",
		}),
		layer("WeaponTrail", 1.4, 1.65, "4207ff 49caff", 1.24, {
			position: heart,
			rotation: [0.48, 0.19, -0.36],
			opacity: 0.45,
		}),
		layer("LightningBolt", 2.35, 1.08, "8ceeff 602bff", 0.65, {
			position: [1.23, 0.59, 0],
			rotation: [0.67, 0.29, 1.31],
		}),
		layer("RadialBurst", 2.38, 1.83, "8dfaff 6b31ff", 0.75, {
			position: [1.28, 0.54, 0],
			curve: "easeOut",
			rotation: [0.91, 0.51, 0.44],
			count: 100,
		}),
		layer("ShockwaveRing", 2.4, 1.57, "49f7ff 3529fa", 0.65, {
			position: [1.24, 0.54, 0],
			rotation: [0.24, 0.32, 1.16],
			curve: "easeOut",
			opacity: 0.72,
		}),
	),
	compose(
		"Astral Singularity",
		layer("EnergySphere", 0, 3.41, "311169 060214", 1.06, {
			position: heart,
			motion: "in",
			curve: "easeIn",
		}),
		layer("DistortionField", 0, 3.47, "8c4af7 ff64aa", 0.93, {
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
		layer("ParticleEmitter", 0, 3.46, "7244eb ff66b7", 1.18, {
			position: heart,
			motion: "in",
			count: 130,
		}),
		layer("ImpactFlash", 3.43, 1.03, "fdaeff b166ff", 1.25, {
			position: heart,
		}),
		layer("ShockwaveRing", 3.46, 1.54, "ffe0ff bd53ff", 1.07, {
			position: heart,
			rotation: [0.42, 0, 0.26],
		}),
		layer("RibbonTrail", 3.63, 1.37, "fad7ff b056ff", 1.21, {
			rotation: [0.7, 0.4, 0.4],
			position: heart,
		}),
		layer("RadialBurst", 3.56, 1.44, "ff7fbe 6f42ff", 1.15, {
			position: heart,
			count: 221,
			curve: "easeOut",
		}),
		layer("ShockwaveRing", 0, 3.53, "ff6639 fd79db", 1.12, {
			position: heart,
			motion: "in",
			rotation: [0.18, 0, 0.28],
			curve: "easeIn",
		}),
		layer("ShockwaveRing", 0.16, 3.38, "ffb579 773dff", 0.98, {
			position: heart,
			motion: "in",
			rotation: [0.18, 0, 0.28],
			curve: "easeIn",
			opacity: 0.57,
		}),
		layer("RadialBurst", 0.06, 3.44, "ff8143 f392ff", [1.19, 0.14, 1.19], {
			position: heart,
			motion: "in",
			rotation: [0.18, 0, 0.28],
			count: 292,
			curve: "easeIn",
		}),
		layer("RadialBurst", 3.48, 1.52, "ffc4ef 9a4bff", 1.26, {
			position: heart,
			rotation: [0.2, 0.4, 1.48],
			count: 128,
		}),
	),
	compose(
		"Celestial Rebirth",
		layer("MagicCircle", 0, 5, gold, 1.18, { opacity: 0.84 }),
		layer("ParticleEmitter", 0.1, 4.9, "ffe18e 6affce", 1.24, { count: 140 }),
		layer("ParticleEmitter", 0, 2.37, "40b994 fff390", [1.17, 0.93, 1.17], {
			motion: "in",
			count: 83,
			opacity: 0.83,
		}),
		layer("EnergyBeam", 1.26, 3.15, "ffd967 88ffc9", [1.37, 0.71, 1.37], {
			position: [0, 1.34, 0],
			rotation: [0, 0, Math.PI / 2],
			opacity: 0.21,
		}),
		layer("EnergyBeam", 1.47, 2.54, "fffcca 6bffdc", [0.59, 0.68, 0.59], {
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
			opacity: 0.64,
		}),
		layer("ShockwaveRing", 1.94, 2.92, gold, 0.88, { position: [0, 1.69, 0] }),
		layer("MeshEmitter", 1.36, 3.64, gold, [0.92, 1.16, 0.76], {
			count: 28,
			curve: "smooth",
		}),
		layer("AuraField", 0.73, 4.27, "30bd9b ffd988", 1.09, {
			position: heart,
			opacity: 0.47,
		}),
		layer("ImpactFlash", 2.23, 1.74, "ffda61 74ffcb", 1.21, {
			position: [0, 1.24, 0],
			opacity: 0.72,
		}),
		layer("ParticleEmitter", 1.68, 3.32, "76ffc1 ffe797", [0.38, 1.29, 0.38], {
			position: [0, 0.62, 0],
			count: 72,
		}),
		layer("RibbonTrail", 1.23, 3.46, "fcab38 fffabc", 0.71, {
			position: [0, 1.34, 0],
			rotation: [-0.07, 1.5, -0.18],
			motion: "in",
			opacity: 0.75,
		}),
		layer("ShockwaveRing", 2.29, 2.34, "fff4ac 6effca", 1.04, {
			position: [0, 0.16, 0],
			curve: "easeOut",
		}),
		...[-1, 1].map((side) =>
			layer("MeshEmitter", 2.26, 2.67, "ffb954 ffffc7", [0.53, 0.95, 0.6], {
				position: [side * 0.84, 0.63, 0],
				rotation: [0, 0.23, -side * 0.58],
				curve: "smooth",
				count: 13,
			}),
		),
	),
];
