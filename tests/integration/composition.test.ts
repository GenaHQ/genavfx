import { expect, test } from "bun:test";
import Ajv from "ajv";
import { showcases } from "../../apps/studio/src/showcases";
import {
	Composition,
	createRuntime,
	kinds,
	makeLayer,
} from "../../packages/core/src";
import schema from "../../packages/schema/composition.schema.json";
import { strongestFlash } from "../../packages/three/src/lab-batch";

const runtime = await createRuntime(
	await Bun.file(
		"packages/core/src/generated/genavfx_wasm_bg.wasm",
	).arrayBuffer(),
);
runtime.disposeRuntime();
const validate = new Ajv().compile(schema);
const documents = kinds.map((kind) => ({
	name: kind,
	version: 1,
	layers: [makeLayer(kind)],
}));
test("each component and showcase round trips through schema and real Wasm", () => {
	for (const doc of [...documents, ...showcases]) {
		expect(validate(doc)).toBe(true);
		const clip = new Composition(JSON.stringify(doc));
		const restored = new Composition(clip.serialize());
		try {
			for (const t of [0.5, 1.5, 2.5, 3.5]) {
				const frame = clip.seek(t);
				expect(frame.length).toBeGreaterThan(0);
				expect(frame.length % 17).toBe(0);
				expect(frame.every(Number.isFinite)).toBe(true);
				expect(restored.seek(t)).toEqual(frame);
			}
			expect(clip.seek(6).length).toBe(0);
		} finally {
			clip.free();
			restored.free();
		}
	}
});
test("invalid or executable properties are rejected", () => {
	for (const change of [
		{ kind: "custom" },
		{ opacity: 2 },
		{ opacity: 1.00000001 },
		{ position: [0, 0] },
		{ seed: -1 },
		{ url: "x" },
		{ quality: "max" },
		{ duration: 0 },
		{ color: "red" },
	]) {
		const doc = {
			...documents[0],
			layers: [{ ...documents[0].layers[0], ...change }],
		};
		expect(validate(doc)).toBe(false);
		expect(() => new Composition(JSON.stringify(doc))).toThrow();
	}
});

test("each showcase lights its own impact and releases it when seeking backwards", () => {
	for (const doc of showcases) {
		const flash = doc.layers.find((l) => l.kind === "ImpactFlash");
		if (!flash) throw Error(doc.name);
		const clip = new Composition(JSON.stringify(doc));
		try {
			const t = flash.delay + 0.02;
			const frame = clip.seek(t);
			const index = strongestFlash(frame);
			expect(index).toBeGreaterThanOrEqual(0);
			expect(frame[index + 1]).toBe(kinds.indexOf("ImpactFlash"));
			expect(frame[index + 15]).toBeGreaterThan(0);
			expect(strongestFlash(clip.seek(0))).toBe(-1);
			expect(clip.seek(t)).toEqual(frame);
		} finally {
			clip.free();
		}
	}
});
