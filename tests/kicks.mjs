// Draw every kick effect in Chrome and read the pixels back: each form is seen in each act, a form that is not drawn
// leaves nothing behind, and disposal frees the graphics card. Contact sheets of the acts go to test-results/kicks.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { createServer } from "vite";
import { patient } from "./ci-timeout.mjs";

const output = "test-results/kicks";
const port = 4301;
const tile = [384, 216];
/** Seconds of an act are the business of the page. These are shares of it. */
const moments = { gather: 0.4, work: 0.5, burst: 0.3 };
/** Forms that show more at another time of their work. */
const better = { "kite-stoop": 0.8, "leaping-carp": 0.65 };
/** Share of the picture that a form has to change. The thin wings of one crane cover little of this wide view, because a game flies several at once. */
const least = 0.01,
	small = { "paper-cranes": 0.003 };

await mkdir(output, { recursive: true });
const server = await createServer({
	root: "examples/three-kicks",
	server: { host: "127.0.0.1", port, strictPort: true },
	logLevel: "warn",
});
await server.listen();
const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const page = await browser.newPage({
		viewport: { width: tile[0] * 2, height: tile[1] * 2 },
	});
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
	await page.waitForFunction(() => window.kicksPage);
	const names = await page.evaluate(() => window.kicksPage.names);
	assert.equal(names.length, 21);

	for (const [act, usual] of Object.entries(moments)) {
		const { seen, left, url } = await page.evaluate(
			([ids, act, usual, better, [w, h]]) => {
				const { state, kicks, field, draw, timeOf } = window.kicksPage;
				const { renderer, scene, camera } = field,
					gl = renderer.getContext(),
					canvas = renderer.domElement;
				const pixels = () => {
					const data = new Uint8Array(canvas.width * canvas.height * 4);
					gl.readPixels(
						0,
						0,
						canvas.width,
						canvas.height,
						gl.RGBA,
						gl.UNSIGNED_BYTE,
						data,
					);
					return data;
				};
				const sheet = document.createElement("canvas");
				sheet.width = w * 5;
				sheet.height = h * Math.ceil(ids.length / 5);
				const pen = sheet.getContext("2d");
				const seen = {},
					left = {};
				state.playing = false;
				for (const [i, id] of ids.entries()) {
					state.name = id;
					state.time = timeOf(
						id,
						act,
						act === "work" ? (better[id] ?? usual) : usual,
					);
					draw();
					const withForm = pixels();
					const x = (i % 5) * w,
						y = Math.floor(i / 5) * h;
					pen.drawImage(canvas, x, y, w, h);
					pen.font = "600 15px system-ui";
					pen.fillStyle = "#000b";
					pen.fillRect(x, y, pen.measureText(id).width + 16, 24);
					pen.fillStyle = "#fff";
					pen.fillText(id, x + 8, y + 17);
					// The same camera, player and ball without the form
					const bare = () => {
						kicks.begin(state.time);
						renderer.render(scene, camera);
						return pixels();
					};
					const empty = bare(),
						again = bare();
					const changed = (a, b) => {
						let count = 0;
						for (let k = 0; k < a.length; k += 4)
							if (
								Math.abs(a[k] - b[k]) +
									Math.abs(a[k + 1] - b[k + 1]) +
									Math.abs(a[k + 2] - b[k + 2]) >
								24
							)
								count++;
						return count / (a.length / 4);
					};
					seen[id] = changed(withForm, empty);
					left[id] = changed(empty, again);
				}
				return { seen, left, url: sheet.toDataURL("image/png") };
			},
			[names, act, usual, better, tile],
		);
		await writeFile(
			`${output}/${act}.png`,
			Buffer.from(url.slice(url.indexOf(",") + 1), "base64"),
		);
		console.log(
			`${act}: ${names.map((id) => `${id} ${(seen[id] * 100).toFixed(1)} %`).join(", ")}`,
		);
		for (const id of names) {
			assert(
				seen[id] > (act === "work" ? (small[id] ?? least) : least),
				`${id} is hardly seen in ${act}: ${seen[id]}`,
			);
			assert.equal(left[id], 0, `${id} leaves something behind in ${act}`);
		}
	}

	// Disposal: nothing of the forms stays on the graphics card.
	const memory = await page.evaluate(() => {
		const { kicks, field } = window.kicksPage,
			{ renderer, scene, camera } = field;
		const count = () => ({ ...renderer.info.memory });
		const full = count();
		scene.remove(kicks.object);
		kicks.dispose();
		renderer.render(scene, camera);
		return { full, bare: count() };
	});
	console.log(
		`shapes on the graphics card: ${memory.full.geometries} with all forms, ${memory.bare.geometries} after disposal`,
	);
	assert(memory.bare.geometries < 20, "shapes stay after disposal");
	assert.deepEqual(errors, []);
	console.log("kick effects passed");
} finally {
	await browser.close();
	await server.close();
}
