import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { preview } from "vite";
import { patient } from "./ci-timeout.mjs";

function litPixels(png) {
	const { data } = PNG.sync.read(png);
	let lit = 0;
	for (let i = 0; i < data.length; i += 4)
		if (Math.max(data[i], data[i + 1], data[i + 2]) > 130) lit++;
	return lit;
}

async function verify(browser, name) {
	const server = await preview({
		root: `examples/${name}`,
		preview: { host: "127.0.0.1", port: 4289, strictPort: true },
	});
	let page;
	try {
		page = await browser.newPage({ viewport: { width: 960, height: 640 } });
		page.setDefaultTimeout(patient(12000));
		const errors = [];
		page.on("pageerror", (e) => errors.push(String(e)));
		page.on("console", (m) => {
			if (m.type() === "error") errors.push(m.text());
		});
		await page.goto("http://127.0.0.1:4289");
		const canvas = page.locator("canvas");
		// The effect fades in, so sample until it is bright or time runs out.
		const deadline = Date.now() + 12000;
		let png;
		let lit = 0;
		do {
			await page.waitForTimeout(350);
			png = await canvas.screenshot();
			lit = litPixels(png);
		} while (lit <= 3000 && !errors.length && Date.now() < deadline);
		await writeFile(`test-results/examples/${name}.png`, png);
		console.log(name, lit);
		assert.deepEqual(errors, [], name);
		assert(lit > 3000, `${name} drew only ${lit} lit pixels`);
		// Run the page's cleanup while errors are still observable.
		await page.evaluate(() => dispatchEvent(new Event("pagehide")));
		await page.waitForTimeout(350);
		assert.deepEqual(errors, [], `${name} cleanup`);
	} finally {
		await page?.close();
		await server.close();
	}
}

await mkdir("test-results/examples", { recursive: true });
const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	for (const name of ["three-minimal", "pixi-minimal"])
		await verify(browser, name);
} finally {
	await browser.close();
}
