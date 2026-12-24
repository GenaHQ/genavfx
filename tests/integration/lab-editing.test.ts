import { expect, test } from "bun:test";
import {
	editHistory,
	openHistory,
	pause,
	saveHistory,
	selectInHistory,
	stepHistory,
} from "../../apps/studio/src/lab-history";
import {
	Composition,
	createRuntime,
	type DocumentVFX,
	type Layer,
	makeLayer,
} from "../../packages/core/src";

const { Euler, Quaternion, Vector3 } = await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../packages/three`)
);
const runtime = await createRuntime(
	await Bun.file(
		"packages/core/src/generated/genavfx_wasm_bg.wasm",
	).arrayBuffer(),
);
runtime.disposeRuntime();

const first: DocumentVFX = {
	version: 1,
	name: "first",
	layers: [makeLayer("CrystalShard")],
};
const rename = (name: string) => (doc: DocumentVFX) => ({
	doc: { ...doc, name },
});
const current = (history: ReturnType<typeof openHistory>) =>
	history.list[history.at].doc;

test("a run of edits undoes in one step and a pause starts the next", () => {
	let history = openHistory(first);
	history = editHistory(history, rename("a"), 0, "name");
	history = editHistory(history, rename("ab"), pause, "name");
	history = editHistory(history, rename("abc"), 3 * pause, "name");
	expect(history.list.map((entry) => entry.doc.name)).toEqual([
		"first",
		"ab",
		"abc",
	]);
	history = stepHistory(stepHistory(history, -1), -1);
	expect(current(history)).toBe(first);
	expect(stepHistory(history, -1)).toBe(history);
	history = stepHistory(history, 1);
	expect(current(history).name).toBe("ab");
	// A new edit after undo drops what could have been redone.
	history = editHistory(history, rename("b"), 9 * pause);
	expect(history.list.map((entry) => entry.doc.name)).toEqual([
		"first",
		"ab",
		"b",
	]);
	expect(stepHistory(history, 1)).toBe(history);
});

test("a held drag stays one step, and an edit without effect is none", () => {
	let history = openHistory(first);
	for (const [i, name] of ["a", "b", "c"].entries())
		history = editHistory(
			history,
			rename(name),
			i * 60 * pause,
			"drag 0",
			Number.POSITIVE_INFINITY,
		);
	expect(history.list.length).toBe(2);
	expect(editHistory(history, rename("c"), 0)).toBe(history);
});

test("undo returns to the saved document, also in the middle of a run", () => {
	let history = editHistory(openHistory(first), rename("a"), 0, "name");
	const saved = current(history);
	history = saveHistory(history, saved);
	history = editHistory(history, rename("ab"), 1, "name");
	expect(current(history)).not.toBe(history.clean);
	history = stepHistory(history, -1);
	expect(current(history)).toBe(history.clean);
	expect(current(stepHistory(history, -1))).not.toBe(history.clean);
});

test("undo restores the selected layer of its step", () => {
	let history = selectInHistory(openHistory(first), 0);
	expect(history.list.length).toBe(1);
	history = editHistory(
		history,
		(doc) => ({
			doc: { ...doc, layers: [...doc.layers, makeLayer("MagicCircle")] },
			index: 1,
		}),
		0,
	);
	expect(history.list[history.at].index).toBe(1);
	expect(stepHistory(history, -1).list[0].index).toBe(0);
});

test("the simulation places a layer where the Three.js handles show it", () => {
	const sample = (change: Partial<Layer>) => {
		const clip = new Composition(
			JSON.stringify({
				...first,
				layers: [{ ...makeLayer("DissolveMesh"), ...change }],
			}),
		);
		try {
			return clip.seek(1.5);
		} finally {
			clip.free();
		}
	};
	const rotation: Layer["rotation"] = [0.7, -1.1, 2.3];
	const position: Layer["position"] = [1.5, -2, 0.25];
	const scale: Layer["scale"] = [2, 0.5, 3];
	const rest = sample({});
	const placed = sample({ rotation, position, scale });
	const spin = new Quaternion()
		.setFromEuler(new Euler(...rotation))
		.multiply(new Quaternion().fromArray(rest, 5));
	const center = new Vector3()
		.fromArray(rest, 2)
		.multiply(new Vector3(...scale))
		.applyEuler(new Euler(...rotation))
		.add(new Vector3(...position));
	for (let i = 0; i < 3; i++) {
		expect(placed[2 + i]).toBeCloseTo(center.toArray()[i], 5);
		expect(placed[9 + i]).toBeCloseTo(rest[9 + i] * scale[i], 5);
	}
	const turned = new Quaternion().fromArray(placed, 5);
	// A quaternion and its negative are the same rotation.
	expect(Math.abs(turned.dot(spin))).toBeCloseTo(1, 5);
});
