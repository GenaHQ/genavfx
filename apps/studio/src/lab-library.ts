// What the Lab library offers and how an item joins the composition. Pure
// functions, so tests can run them without a page.
import { type DocumentVFX, kinds, type Layer, makeLayer } from "@genavfx/core";
import type { LabEdit } from "./lab-history";
import { showcases } from "./showcases";

export const sections = ["Presets", "Blocks", "Parts", "My FX"] as const;
export type LibrarySection = (typeof sections)[number];
export interface LibraryItem {
	id: string;
	name: string;
	/** How many layers it has, or where a part comes from. */
	detail: string;
	layers: Layer[];
}
/** Layers a composition can hold. */
export const maxLayers = 64;
/** Latest start of a layer in seconds. */
const maxDelay = 60;

const whole = ({ name, layers }: DocumentVFX): LibraryItem => ({
	id: name,
	name,
	detail: `${layers.length} ${layers.length === 1 ? "layer" : "layers"}`,
	layers,
});
const presets = showcases.map(whole);
const blocks = kinds.map(
	(kind): LibraryItem => ({
		id: kind,
		name: kind,
		detail: "",
		layers: [makeLayer(kind)],
	}),
);
const parts = showcases.flatMap(({ name, layers }) =>
	layers.map(
		(layer, i): LibraryItem => ({
			id: `${name} ${i}`,
			name: layer.kind,
			detail: name,
			layers: [layer],
		}),
	),
);

/** The items of a section that match a search in their name or detail. */
export function libraryItems(
	section: LibrarySection,
	saved: readonly DocumentVFX[],
	search = "",
): LibraryItem[] {
	const wanted = search.trim().toLowerCase();
	const items = {
		Presets: presets,
		Blocks: blocks,
		Parts: parts,
		"My FX": saved.map(whole),
	}[section];
	return items.filter(({ name, detail }) =>
		`${name} ${detail}`.toLowerCase().includes(wanted),
	);
}

/** Colours of an item, in the order of its layers. */
export function itemSwatch({ layers }: LibraryItem) {
	const colors =
		layers.length === 1
			? [layers[0].color, layers[0].endColor]
			: layers.map((layer) => layer.color);
	return `linear-gradient(to right,${colors})`;
}

const round = (value: number, steps: number) =>
	Math.round(value * steps) / steps;

/**
 * Append an item as one edit and select its first layer. The item starts at
 * `start` seconds and keeps the timing between its layers. `shift` moves it
 * along X and Z. An item that does not fit changes nothing.
 */
export function insertItem(
	{ layers }: LibraryItem,
	start: number,
	[x, z]: readonly [number, number] = [0, 0],
): LabEdit {
	const first = Math.min(...layers.map((layer) => layer.delay));
	return (doc) => {
		if (doc.layers.length + layers.length > maxLayers) return { doc };
		return {
			doc: {
				...doc,
				layers: [
					...doc.layers,
					...layers.map((layer): Layer => {
						const [px, py, pz] = layer.position;
						return {
							...layer,
							delay: Math.min(
								maxDelay,
								round(layer.delay - first + start, 1000),
							),
							position: [round(px + x, 1000), py, round(pz + z, 1000)],
						};
					}),
				],
			},
			index: doc.layers.length,
		};
	};
}
