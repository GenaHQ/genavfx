// Contact sheets of the skill effects: every effect at three moments from the camera of a top-down game, and the
// crowded fight. `node tests/visual/skills-sheets.mjs [folder] [filter] [canvas|hdr] [quality] [zoom] [png|jpeg]`
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { createServer } from "vite";

const [
	folder = "test-results/skills",
	filter = "",
	pipeline = "canvas",
	quality = "high",
	/** Pixels of the game per pixel of the sheet, to look closely. */
	zoom = "1",
	/** `jpeg` keeps drafts small. */
	format = "png",
	/** `reduced` leaves out light above the colors. */
	flash = "",
] = process.argv.slice(2);
await mkdir(folder, { recursive: true });
const server = await createServer({
	root: "examples/three-skills",
	server: { host: "127.0.0.1", port: 4299, strictPort: true },
	logLevel: "warn",
});
await server.listen();
const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
const save = (name, url) =>
	writeFile(
		`${folder}/${name}.${format}`,
		Buffer.from(url.slice(url.indexOf(",") + 1), "base64"),
	);
try {
	const page = await browser.newPage({
		viewport: { width: 1440, height: 810 },
	});
	page.on("pageerror", (e) => console.log(String(e)));
	page.on("console", (m) => {
		if (["error", "warning"].includes(m.type()))
			console.log(m.text().slice(0, 1800));
	});
	await page.goto(
		`http://127.0.0.1:4299/?clean&effect=ring-dust&time=0.1&pipeline=${pipeline}&quality=${quality}&flash=${flash}`,
		{ timeout: 60000 },
	);
	await page.waitForFunction(() => window.skillsPage, null, { timeout: 60000 });
	const names = await page.evaluate(() => window.skillsPage.names);
	const wanted = names.filter(
		(name) => name !== "crowd" && new RegExp(filter).test(name),
	);
	const rows = 4;
	for (let from = 0; from < wanted.length; from += rows) {
		const some = wanted.slice(from, from + rows);
		const url = await page.evaluate(
			([ids, near, type]) => {
				const tile = [520, 380];
				const sheet = document.createElement("canvas");
				sheet.width = tile[0] * 3;
				sheet.height = tile[1] * ids.length;
				const pen = sheet.getContext("2d");
				const { skillsPage: bench } = window;
				// As many pixels per meter as a full-screen game on a common display.
				bench.size(1920 * near, 1080 * near);
				for (const [y, id] of ids.entries())
					for (const [x, time] of bench.moments(id).entries()) {
						bench.show(id, time);
						pen.drawImage(
							bench.renderer.domElement,
							(1920 * near - tile[0]) / 2,
							(1080 * near - tile[1]) / 2,
							...tile,
							x * tile[0],
							y * tile[1],
							...tile,
						);
						pen.font = "600 15px system-ui";
						pen.fillStyle = "#0009";
						pen.fillRect(x * tile[0], y * tile[1], 210, 24);
						pen.fillStyle = "#fff";
						pen.fillText(
							`${id}  ${time.toFixed(2)} s`,
							x * tile[0] + 8,
							y * tile[1] + 17,
						);
					}
				return sheet.toDataURL(`image/${type}`, 0.82);
			},
			[some, Number(zoom), format],
		);
		await save(`sheet-${String(from / rows + 1).padStart(2, "0")}`, url);
	}
	if (new RegExp(filter).test("crowd"))
		for (const time of await page.evaluate(() =>
			window.skillsPage.moments("crowd"),
		)) {
			const url = await page.evaluate(
				([t, type]) => {
					const { skillsPage: bench } = window;
					bench.size(1920, 1080);
					bench.show("crowd", t);
					return bench.renderer.domElement.toDataURL(`image/${type}`, 0.82);
				},
				[time, format],
			);
			await save(`crowd-${time.toFixed(1)}`, url);
		}
	console.log(`${wanted.length} effects in ${folder}`);
	console.log(
		await page.evaluate(() => {
			const gl = window.skillsPage.renderer.getContext();
			const info = gl.getExtension("WEBGL_debug_renderer_info");
			return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
		}),
	);
} finally {
	await browser.close();
	await server.close();
}
