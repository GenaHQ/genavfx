import type {
	AtmosphereOptions,
	CloudOptions,
	LightBeamOptions,
} from "./atmosphere";
import type { FoliageLook } from "./foliage";
import type { SurfaceFlowOptions } from "./surface-flow";
import type { OceanOptions, WaterfallOptions } from "./water";

/** A named look and the class it belongs to. */
interface SurfacePreset<Kind extends string, Options> {
	/** Which constructor takes `options`. */
	kind: Kind;
	/** Display name. */
	name: string;
	/** Catalog category, shared with the particle presets. */
	category: string;
	/** Pass these on, or start from a copy. */
	options: Options;
}

const define = <Kind extends string, Options>(
	kind: Kind,
	name: string,
	category: string,
	options: Options,
): SurfacePreset<Kind, Options> => ({ kind, name, category, options });

/**
 * Looks for the surface classes of this package. They are plain options, so unlike particle documents
 * they have no schema and are not checked by Rust.
 */
export const surfacePresets = {
	ocean: define<"ocean", OceanOptions>("ocean", "Ocean", "water", {
		shallow: "#72e3da",
		deep: "#36bbdd",
	}),
	"river-flow": define<"flow", SurfaceFlowOptions>(
		"flow",
		"River Flow",
		"water",
		{
			pattern: "water",
			color: "#36bbdd",
			highlight: "#d6fbf5",
			speed: 0.55,
			spacing: 0.9,
			roughness: 0.18,
		},
	),
	waterfall: define<"waterfall", WaterfallOptions>(
		"waterfall",
		"Waterfall",
		"water",
		{ color: "#4cc9e6", highlight: "#f2fffd" },
	),
	"grass-wind": define<"foliage", FoliageLook>(
		"foliage",
		"Grass Wind",
		"vegetation",
		{ stiffness: 0.05, flutter: 0.15, crown: 0, young: "#e6e3a1" },
	),
	"tree-sway": define<"foliage", FoliageLook>(
		"foliage",
		"Tree Sway",
		"vegetation",
		{ stiffness: 0.55, flutter: 0.45, crown: 0.3, young: "#d9ef9f" },
	),
	"flower-sway": define<"foliage", FoliageLook>(
		"foliage",
		"Flower Sway",
		"vegetation",
		{ stiffness: 0.3, flutter: 0.3, crown: 0.45, young: "#a8d982" },
	),
	"stylized-clouds": define<"clouds", CloudOptions>(
		"clouds",
		"Stylized Clouds",
		"environment",
		{ color: "#fffef6", shade: "#c9e2f2" },
	),
	"atmospheric-glow": define<"atmosphere", AtmosphereOptions>(
		"atmosphere",
		"Atmospheric Glow",
		"planetary",
		{ color: "#dff4ff", thickness: 0.18, strength: 0.55, falloff: 2 },
	),
	"light-beam": define<"beam", LightBeamOptions>(
		"beam",
		"Light Beam",
		"environment",
		{ color: "#fff0b8", strength: 0.8 },
	),
};

/** Name of a surface look. */
export type SurfacePresetName = keyof typeof surfacePresets;
