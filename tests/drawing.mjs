// Drive the built drawing playground in Chrome: every demo must draw without errors and move.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { preview } from "vite";
import { patient } from "./ci-timeout.mjs";

const output = "test-results/drawing";
await mkdir(output, { recursive: true });
const server = await preview({
	root: "examples/three-drawing",
	preview: { host: "127.0.0.1", port: 4293, strictPort: true },
});
const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const page = await browser.newPage({
		viewport: { width: 1100, height: 720 },
	});
	page.setDefaultTimeout(patient(15000));
	const errors = [];
	page.on("pageerror", (e) => errors.push(String(e)));
	page.on("console", (m) => {
		if (["error", "warning"].includes(m.type())) errors.push(m.text());
	});
	await page.goto("http://127.0.0.1:4293");
	const buttons = page.locator("#list button");
	await buttons.first().waitFor();
	const clip = { x: 280, y: 0, width: 820, height: 720 };
	const shot = async (name) =>
		PNG.sync.read(
			await page.screenshot({ clip, path: `${output}/${name}.png` }),
		).data;
	const changed = (a, b) => {
		let count = 0;
		for (let i = 0; i < a.length; i += 4)
			if (
				Math.abs(a[i] - b[i]) +
					Math.abs(a[i + 1] - b[i + 1]) +
					Math.abs(a[i + 2] - b[i + 2]) >
				18
			)
				count++;
		return count;
	};
	const total = await buttons.count();
	assert(total >= 30);
	for (let i = 0; i < total; i++) {
		const name = await buttons.nth(i).textContent();
		await buttons.nth(i).click();
		await page.waitForTimeout(patient(1800));
		const first = await shot(`${name}-a`);
		// Short effects leave gaps, so look a few times.
		let moved = 0;
		for (let k = 0; k < 4 && moved <= 30; k++) {
			await page.waitForTimeout(patient(330));
			moved = changed(first, await shot(name));
		}
		console.log(name, moved, await page.locator("#stats").textContent());
		// These hold still, or move too briefly to be caught by two pictures.
		if (
			![
				"caps-and-joins",
				"variable-width",
				"textured",
				"highlight-and-hit",
			].includes(name)
		)
			assert(moved > 30, name);
	}
	// A hand-drawn line appears under the pointer.
	await buttons.first().click();
	await page.waitForTimeout(patient(3000));
	const blank = await shot("live-before");
	await page.mouse.move(420, 620);
	await page.mouse.down();
	for (let i = 1; i <= 40; i++)
		await page.mouse.move(420 + i * 14, 620 - Math.sin(i / 6) * 30);
	const during = changed(blank, await shot("live-during"));
	await page.mouse.up();
	assert(during > 4000, `only ${during} pixels of ink`);
	assert.deepEqual(errors, []);
	console.log("drawing playground passed");
} finally {
	await browser.close();
	await server.close();
}
