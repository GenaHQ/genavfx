import { describe, expect, test } from "bun:test";
import {
	editHistory,
	openHistory,
	stepHistory,
} from "../../apps/studio/src/lab-history";
import {
	insertItem,
	itemSwatch,
	type LibraryItem,
	libraryItems,
	maxLayers,
	sections,
} from "../../apps/studio/src/lab-library";
import { showcases } from "../../apps/studio/src/showcases";
import {
	Composition,
	createRuntime,
	type DocumentVFX,
	kinds,
	makeLayer,
} from "../../packages/core/src";

await createRuntime(
	await Bun.file(
		"packages/core/src/generated/genavfx_wasm_bg.wasm",
	).arrayBuffer(),
);

const empty: DocumentVFX = { version: 1, name: "Untitled", layers: [] };
const preset = (name: string) =>
	libraryItems("Presets", []).find((item) => item.name === name) as LibraryItem;
const block = (name: string) =>
	libraryItems("Blocks", []).find((item) => item.name === name) as LibraryItem;
const insert = (item: LibraryItem, start: number, doc = empty) =>
	insertItem(item, start)(doc, 0);

describe("library sections", () => {
	test("offer every showcase, primitive and showcase layer", () => {
		expect(libraryItems("Presets", []).map(({ name }) => name)).toEqual(
			showcases.map(({ name }) => name),
		);
		expect(libraryItems("Blocks", []).map(({ name }) => name)).toEqual([
			...kinds,
		]);
		expect(libraryItems("Parts", []).flatMap(({ layers }) => layers)).toEqual(
			showcases.flatMap(({ layers }) => layers),
		);
		expect(libraryItems("My FX", [])).toEqual([]);
		expect(libraryItems("My FX", [showcases[1]])[0].layers).toBe(
			showcases[1].layers,
		);
	});
	test("have one key per item", () => {
		for (const section of sections) {
			const ids = libraryItems(section, showcases).map(({ id }) => id);
			expect(new Set(ids).size).toBe(ids.length);
		}
	});
	test("search names and where a part comes from", () => {
		expect(
			libraryItems("Blocks", [], "  smoke ").map(({ name }) => name),
		).toEqual(["SmokeVolume"]);
		const parts = libraryItems("Parts", [], "glacial");
		expect(parts.length).toBe(showcases[1].layers.length);
		expect(libraryItems("Presets", [], "nothing like it")).toEqual([]);
	});
	test("show the colours of their own layers", () => {
		const { color, endColor } = makeLayer("EnergyBeam");
		expect(itemSwatch(block("EnergyBeam"))).toBe(
			`linear-gradient(to right,${color},${endColor})`,
		);
		for (const { color } of showcases[0].layers)
			expect(itemSwatch(preset(showcases[0].name))).toContain(color);
	});
});

describe("adding an item", () => {
	test("starts at the playhead and keeps the timing between layers", () => {
		for (const showcase of showcases) {
			const { doc, index } = insert(preset(showcase.name), 1.25);
			const first = Math.min(...showcase.layers.map(({ delay }) => delay));
			expect(index).toBe(0);
			expect(Math.min(...doc.layers.map(({ delay }) => delay))).toBe(1.25);
			doc.layers.forEach((layer, i) => {
				expect(layer.delay).toBeCloseTo(
					showcase.layers[i].delay - first + 1.25,
					3,
				);
			});
			// The runtime takes the result as it is.
			new Composition(JSON.stringify(doc)).free();
		}
	});
	test("leaves the library item and the earlier layers alone", () => {
		const item = preset(showcases[2].name);
		const before = JSON.stringify(item);
		const doc = { ...empty, layers: [makeLayer("MagicCircle")] };
		const next = insertItem(item, 2, [1.5, -2])(doc, 0);
		expect(next.index).toBe(1);
		expect(next.doc.layers[0]).toBe(doc.layers[0]);
		const [x, y, z] = next.doc.layers[1].position;
		const [fromX, fromY, fromZ] = item.layers[0].position;
		expect(x).toBeCloseTo(fromX + 1.5, 3);
		expect(y).toBe(fromY);
		expect(z).toBeCloseTo(fromZ - 2, 3);
		expect(JSON.stringify(item)).toBe(before);
	});
	test("stays inside the longest delay", () => {
		const { doc } = insert(preset(showcases[0].name), 59.9);
		expect(Math.max(...doc.layers.map(({ delay }) => delay))).toBe(60);
		new Composition(JSON.stringify(doc)).free();
	});
	test("changes nothing when the layers do not fit", () => {
		const full = {
			...empty,
			layers: Array.from({ length: maxLayers }, () => makeLayer("AuraField")),
		};
		expect(insert(block("AuraField"), 0, full).doc).toBe(full);
		const almost = { ...full, layers: full.layers.slice(1) };
		expect(insert(block("AuraField"), 0, almost).doc.layers.length).toBe(
			maxLayers,
		);
		expect(insert(preset(showcases[0].name), 0, almost).doc).toBe(almost);
	});
	test("is one step to undo", () => {
		const added = editHistory(
			openHistory(empty),
			insertItem(preset(showcases[4].name), 0),
			0,
		);
		expect(added.list[added.at].doc.layers.length).toBe(
			showcases[4].layers.length,
		);
		const undone = stepHistory(added, -1);
		expect(undone.list[undone.at].doc).toBe(empty);
	});
});
