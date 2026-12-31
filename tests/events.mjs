// Play the event page in Chrome: the shaders compile without a warning, every moment of a round shows its effects,
// reduced flash is not brighter, and disposal leaves the geometry of the model alone. Pictures go to
// test-results/events.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { createServer } from "vite";
import { patient } from "./ci-timeout.mjs";

const output = "test-results/events";
const port = 4302;
/** Moments of the second round, and what has to be on the screen then. */
const moments = [
	{ at: 3.9, name: "fuse", needs: ["particles", "waves"] },
	{ at: 4.3, name: "warning", needs: ["particles", "sprites"] },
	{ at: 5, name: "dash", needs: ["silhouettes", "particles"] },
	{ at: 5.12, name: "wave", needs: ["waves", "silhouettes", "particles"] },
	{ at: 5.3, name: "confetti", needs: ["particles"] },
];

await mkdir(output, { recursive: true });
const server = await createServer({
	root: "examples/three-events",
	server: { host: "127.0.0.1", port, strictPort: true },
	logLevel: "warn",
});
await server.listen();
const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
	page.setDefaultTimeout(patient(60000));
	const errors = [];
	page.on("pageerror", (e) => errors.push(String(e)));
	page.on("console", (m) => {
		if (["error", "warning"].includes(m.type())) errors.push(m.text());
	});
	// The development server compiles every module on the first request of a run.
	await page.goto(`http://127.0.0.1:${port}/?clean&time=0`, {
		timeout: patient(60000),
	});
	await page.waitForFunction(() => window.eventsPage);

	for (const { at, name, needs } of moments) {
		const { statistics, changed, brighter } = await page.evaluate((at) => {
			const { field, effects, seek, draw } = window.eventsPage;
			const { renderer } = field;
			const gl = renderer.getContext();
			const { width, height } = renderer.domElement;
			const pixels = () => {
				draw();
				const data = new Uint8Array(width * height * 4);
				gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
				return data;
			};
			seek(at);
			const seen = pixels();
			effects.setCalm(true);
			const calm = pixels();
			effects.setCalm(false);
			effects.object.visible = false;
			const bare = pixels();
			effects.object.visible = true;
			draw();
			let changed = 0;
			let light = 0;
			for (let i = 0; i < seen.length; i += 4) {
				let difference = 0;
				for (let c = 0; c < 3; c++) {
					difference += Math.abs(seen[i + c] - bare[i + c]);
					light += calm[i + c] - seen[i + c];
				}
				if (difference > 24) changed++;
			}
			return {
				statistics: effects.statistics(),
				changed: changed / (width * height),
				brighter: light / (width * height * 3),
			};
		}, at);
		console.log(name, JSON.stringify(statistics), changed.toFixed(4));
		await page.screenshot({ path: `${output}/${name}.png` });
		for (const need of needs)
			assert(statistics[need] > 0, `${name} shows no ${need}`);
		assert(changed > 0.002, `${name} is hardly seen: ${changed}`);
		assert(brighter < 0.5, `${name} is brighter with reduced flash`);
	}

	// Disposal: the effects leave the graphics card, and the model can still be drawn.
	const left = await page.evaluate(() => {
		const { field, effects, draw } = window.eventsPage;
		const { memory } = field.renderer.info;
		const full = memory.geometries;
		effects.dispose();
		draw();
		return { full, bare: memory.geometries, textures: memory.textures };
	});
	console.log("geometries and textures", JSON.stringify(left));
	assert.equal(left.bare, 2, "only the floor and the runner stay");
	assert.deepEqual(errors, []);
	await page.screenshot({ path: `${output}/after-disposal.png` });
	console.log("event effects passed");
} finally {
	await browser.close();
	await server.close();
}
