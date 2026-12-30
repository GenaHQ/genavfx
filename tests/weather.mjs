// Drive the built weather playground in Chrome: every kind of weather must draw without errors and move.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { preview } from "vite";
import { patient } from "./ci-timeout.mjs";

const output = "test-results/weather";
await mkdir(output, { recursive: true });
const server = await preview({
	root: "examples/three-weather",
	preview: { host: "127.0.0.1", port: 4300, strictPort: true },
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
	await page.goto("http://127.0.0.1:4300");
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
	assert(total === 6);
	for (let i = 0; i < total; i++) {
		const name = await buttons.nth(i).textContent();
		await buttons.nth(i).click();
		await page.waitForTimeout(patient(1800));
		const first = await shot(`${name}-a`);
		await page.waitForTimeout(patient(900));
		const moved = changed(first, await shot(name));
		console.log(name, moved, await page.locator("#stats").textContent());
		assert(moved > 30, name);
	}
	// A scope shows as much rain as an eye.
	await buttons.first().click();
	await page.locator("#zoom").fill("8");
	await page.waitForTimeout(patient(600));
	const near = await shot("rain-scope");
	await page.waitForTimeout(patient(300));
	assert(changed(near, await shot("rain-scope-b")) > 30, "scope");
	assert.deepEqual(errors, []);
	console.log("weather playground passed");
} finally {
	await browser.close();
	await server.close();
}
