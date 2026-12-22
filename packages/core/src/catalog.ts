import gate from "../../../presets/arcane/celestial-gate.genavfx.json";
import seal from "../../../presets/arcane/mana-convergence.genavfx.json";
import cleave from "../../../presets/combat/crescent-cleave.genavfx.json";
import hammer from "../../../presets/combat/meteor-hammer.genavfx.json";
import thrust from "../../../presets/combat/piercing-thrust.genavfx.json";
import pulse from "../../../presets/dark/obsidian-pulse.genavfx.json";
import shadow from "../../../presets/dark/shadow-drift.genavfx.json";
import ward from "../../../presets/defense/arcane-ward.genavfx.json";
import dome from "../../../presets/defense/guardian-dome.genavfx.json";
import prism from "../../../presets/defense/prism-barrier.genavfx.json";
import burst from "../../../presets/fire/cinder-burst.genavfx.json";
import arc from "../../../presets/fire/ember-arc.genavfx.json";
import furnace from "../../../presets/fire/solar-furnace.genavfx.json";
import needle from "../../../presets/ice/frost-needle.genavfx.json";
import crown from "../../../presets/ice/glacial-crown.genavfx.json";
import shatter from "../../../presets/ice/winter-shatter.genavfx.json";
import halo from "../../../presets/light/astral-seal.genavfx.json";
import fang from "../../../presets/lightning/static-fang.genavfx.json";
import conductor from "../../../presets/lightning/storm-conductor.genavfx.json";
import collapse from "../../../presets/lightning/thunder-collapse.genavfx.json";
import ascension from "../../../presets/rewards/golden-ascension.genavfx.json";
import reveal from "../../../presets/rewards/legendary-reveal.genavfx.json";
import bloom from "../../../presets/rewards/treasure-bloom.genavfx.json";
import rift from "../../../presets/shadow/void-rift.genavfx.json";
import current from "../../../presets/water/deep-current.genavfx.json";
import fountain from "../../../presets/water/mist-fountain.genavfx.json";
import tide from "../../../presets/water/tidal-ring.genavfx.json";
import cyclone from "../../../presets/wind/cyclone-lift.genavfx.json";
import feather from "../../../presets/wind/feather-drift.genavfx.json";
import vortex from "../../../presets/wind/gale-cutter.genavfx.json";
import type { Effect } from "./index";
/** Procedural shape of a Studio effect. Selects the strip geometry and particle paths generated in Rust. */
export type Shape =
	| "arc"
	| "needle"
	| "ascension"
	| "burst"
	| "vortex"
	| "halo"
	| "rift"
	| "fountain"
	| "cyclone"
	| "seal"
	| "furnace"
	| "crown"
	| "shatter"
	| "fang"
	| "conductor"
	| "collapse"
	| "tide"
	| "current"
	| "feather"
	| "gate"
	| "pulse"
	| "shadow"
	| "cleave"
	| "thrust"
	| "hammer"
	| "prism"
	| "dome"
	| "ward"
	| "bloom"
	| "reveal";
/**
 * Optional descriptive block of an `Effect`. Rust validates it when present but playback does not read it.
 * Lists hold 1–16 unique entries and strings 1–80 characters.
 */
export interface PresetMetadata {
	/** Declared origin of the document. All bundled presets are `original`. */
	kind: "original" | "variation" | "user";
	/** Search tags. */
	tags: string[];
	/** Author credit. */
	author: string;
	/** License of the document, such as `CC-BY-4.0`. */
	license: string;
	/** Quality tiers declared by the document. The active tier comes from `QualityPolicy` instead. */
	qualityProfiles: ("Low" | "Medium" | "High" | "Ultra")[];
	/** Declared draw calls, 1 or 2. Not enforced. `QualityPolicy.maxDrawCalls` sets the runtime budget. */
	performance: { maxDrawCalls: number };
	/** Suggested still frame as a fraction of `duration`, from 0 up to but excluding 1. */
	preview: { phase: number };
	/** Names of renderers the document declares support for, such as `Three.js`. */
	compatibility: string[];
}
/** The 30 bundled effect documents. The array and its objects are shared by every importer, so copy before editing. */
export const presets: Effect[] = [
	arc,
	needle,
	ascension,
	burst,
	vortex,
	halo,
	rift,
	fountain,
	cyclone,
	seal,
	furnace,
	crown,
	shatter,
	fang,
	conductor,
	collapse,
	tide,
	current,
	feather,
	gate,
	pulse,
	shadow,
	cleave,
	thrust,
	hammer,
	prism,
	dome,
	ward,
	bloom,
	reveal,
] as Effect[];
