import { expect, test } from "bun:test";
import options from "../../examples/directional.json";
import {
	layout,
	type SpriteSheetOptions,
} from "../../packages/recorder/src/layout";

const sheet = (changes: Partial<SpriteSheetOptions> = {}) =>
	layout("ember-arc", 2026, { ...options, directions: 8, ...changes });
test("directions include every frame, padding and extrusion on both axes", () => {
	const m = sheet({ frameCount: 13, pivot: [0.25, 0.75] });
	expect([m.width, m.height]).toEqual([2376, 1782]);
	expect(m.seed).toBe(2026);
	expect(m.rows).toBe(9);
	expect(m.pivot).toEqual([0.25, 0.75]);
	expect(m.origin).toBe("top-left");
});
test("reject malformed grids, unsupported directions and unbounded exports", () => {
	for (const changes of [
		{ rows: 1 },
		{ directions: 3 },
		{ fps: 0 },
		{ frameCount: 3.1 },
		{ frameCount: 4097 },
		{ pivot: [-1, 2] },
		{ frameWidth: 0 },
		{ frameWidth: 4096 },
		{ frameHeight: 900 },
		{ padding: -1 },
		{ startTime: Infinity },
		{ seed: 2 ** 32 },
		{ alpha: "unknown" },
	]) {
		expect(() => sheet(changes as Partial<SpriteSheetOptions>)).toThrow();
	}
});
