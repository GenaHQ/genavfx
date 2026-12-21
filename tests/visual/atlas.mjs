import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { bake, save, withExporter } from "../../tools/capture/atlas.mjs";
import { sources } from "./effects.mjs";

const load = async (path) => JSON.parse(await readFile(path, "utf8"));
const effects = await Promise.all(sources.map(load));
const options = await load("examples/directional.json");
const single = await load("examples/flipbook.json");
function inspect({ image, metadata: m }) {
	const fingerprints = new Set();
	for (const [i, f] of m.frames.entries()) {
		assert.equal(f.direction, Math.floor(i / m.frameCount));
		assert.equal(f.index, i % m.frameCount);
		assert.equal(f.angle, (f.direction * 360) / m.directions);
		assert(Math.abs(f.time - (m.startTime + f.index / m.fps)) < 0.0001);

		const top = m.origin === "bottom-left" ? m.height - f.y - f.height : f.y;
		assert.equal(f.offset[0] + f.pivot[0], m.pivot[0] * m.frameWidth);
		assert.equal(f.offset[1] + f.pivot[1], m.pivot[1] * m.frameHeight);
		if (m.extrusion) {
			for (let y = top; y < top + f.height; y++) {
				const start = (y * m.width + f.x) * 4;
				assert.deepEqual(
					image.data.subarray(start - 4, start),
					image.data.subarray(start, start + 4),
				);
			}
		}
		let count = 0,
			moment = 0;
		for (let y = 0; y < f.height; y++)
			for (let x = 0; x < f.width; x++) {
				const a = image.data[((top + y) * image.width + f.x + x) * 4 + 3];
				if (a > 8) {
					count++;
					moment += a * (1 + x + y * f.width);
					if (!m.trim)
						assert(
							x > 0 && x < f.width - 1 && y > 0 && y < f.height - 1,
							"frame clipped",
						);
				}
			}
		assert(count > 10, "blank atlas cell");
		if (f.index === 0) fingerprints.add(moment);
	}
	assert.equal(fingerprints.size, m.directions, "repeated direction");
	assert.equal(image.data[3], 0);
}
await withExporter(async (page) => {
	for (const effect of effects) {
		for (const config of [single, options]) {
			const result = await bake(page, effect, config);
			inspect(result);
			await save(
				`test-results/sheets/${effect.id}-${config.directions}`,
				result,
			);
		}
	}
	for (const directions of [4, 16]) {
		const config = {
			...options,
			directions,
			columns: directions,
			frameCount: 2,
			trim: directions === 4,
			pivot: [0.25, 0.75],
			origin: "bottom-left",
			frameWidth: 96,
			frameHeight: 96,
			alpha: "premultiplied",
		};
		const result = await bake(page, effects[0], config);
		inspect(result);
		const data = result.image.data;
		for (let i = 0; i < data.length; i += 4)
			assert(Math.max(data[i], data[i + 1], data[i + 2]) <= data[i + 3]);
	}
});

import { inBrowser } from "../../tools/capture/browser.mjs";

const sheet = await readFile("test-results/sheets/ember-arc-1.png", "base64");
const upload = await inBrowser("packages/three/test/atlas.ts", (page) =>
	page.evaluate((data) => window.capture.check(data), sheet),
);
console.log("Atlas decode and upload (ms)", upload);
