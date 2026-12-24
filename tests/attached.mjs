// Drive the built attached effects playground in Chrome: every demo must draw, move and free what it made.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { preview } from "vite";
import { patient } from "./ci-timeout.mjs";

const output = "test-results/attached";
await mkdir(output, { recursive: true });
const server = await preview({
	root: "examples/three-attached",
	preview: { host: "127.0.0.1", port: 4297, strictPort: true },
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
	await page.goto("http://127.0.0.1:4297");
	const buttons = page.locator("#list button");
	await buttons.first().waitFor();
	const clip = { x: 320, y: 0, width: 780, height: 720 };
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
	const stat = async (name) =>
		Number(await page.locator(`#stats [data-stat="${name}"]`).textContent());
	const set = (id, value) =>
		page.locator(`#${id}`).evaluate((field, text) => {
			field.value = text;
			field.dispatchEvent(new Event("input", { bubbles: true }));
			field.dispatchEvent(new Event("change", { bubbles: true }));
		}, String(value));
	const settle = (ms) => page.waitForTimeout(patient(ms));
	/** The most particles seen in a few looks, since one-shots leave gaps. */
	const peak = async () => {
		let most = 0;
		for (let k = 0; k < 8; k++) {
			most = Math.max(most, await stat("particles"));
			await settle(260);
		}
		return most;
	};
	const action = (label) =>
		page.locator("#actions button", { hasText: label }).click();

	// 1. Every demo draws particles, moves and writes a usage example of its own.
	const total = await buttons.count();
	assert.equal(total, 5);
	const examples = new Set();
	for (let i = 0; i < total; i++) {
		const name = await buttons.nth(i).getAttribute("data-demo");
		await buttons.nth(i).click();
		await settle(1500);
		const first = await shot(`${name}-a`);
		let moved = 0;
		for (let k = 0; k < 4 && moved <= 200; k++) {
			await settle(330);
			moved = changed(first, await shot(name));
		}
		const particles = await peak();
		console.log(name, moved, await page.locator("#stats").textContent());
		assert(moved > 200, `${name} does not move`);
		assert(particles > 0, `${name} shows no particles`);
		assert((await stat("emitters")) >= 1, name);
		const example = await page.locator("#example").inputValue();
		assert.match(example, /from "@genavfx\/core";/);
		assert.match(example, /stage\.update\(seconds\);/);
		examples.add(example);
	}
	assert.equal(examples.size, total);

	// 2. The nozzle: strength 0 shows nothing but keeps the effects, and it returns.
	await buttons.first().click();
	await settle(1200);
	assert.equal(await stat("effects"), 2);
	assert((await stat("particles")) > 10);
	await set("intensity", 0);
	await settle(1800);
	assert.equal(await stat("particles"), 0);
	assert.equal(await stat("effects"), 2);
	await set("intensity", 1);
	await settle(900);
	assert((await stat("particles")) > 10);
	// Each source of the velocity draws, and a lower quality draws less.
	for (const source of ["derived", "none", "body"]) {
		await set("velocity", source);
		await settle(700);
		assert((await stat("particles")) > 10, source);
	}
	await shot("nozzle-high");
	const high = await peak();
	await set("quality", "low");
	await settle(1200);
	const low = await peak();
	console.log("quality", high, low);
	assert(low < high, `low quality ${low} is not below ${high}`);
	await set("quality", "high");
	await set("direction", 60);
	await set("inherit", 0.5);
	await set("speed", 2);
	await settle(600);
	await shot("nozzle-turned");
	assert.match(
		await page.locator("#example").inputValue(),
		/new AttachedEmitter\(stage, "thruster-plume", objectMount\(socket\)/,
	);

	// 3. Time that stands still holds the picture, and nothing is owed afterwards.
	await page.locator("#pause").click();
	await settle(500);
	const held = await stat("particles");
	const still = await shot("paused-a");
	await settle(700);
	assert(changed(still, await shot("paused-b")) < 30, "moves while paused");
	assert.equal(await stat("particles"), held);
	await page.locator("#pause").click();
	await settle(300);
	assert((await stat("particles")) < held * 2 + 20, "a burst after the pause");

	// 4. Dispose frees every effect. Doing it over and over leaves the same counts.
	for (let round = 0; round < 6; round++) {
		await page.locator("#dispose").click();
		await settle(350);
		assert.equal(await stat("effects"), 0);
		assert.equal(await stat("particles"), 0);
		assert.equal(await stat("emitters"), 0);
		await page.locator("#dispose").click();
		await settle(350);
		assert.equal(await stat("effects"), 2);
	}

	// 5. Sockets: swaps, a part that leaves and returns, and a teleport leave no effect behind.
	await set("speed", 1);
	await buttons.nth(1).click();
	await settle(800);
	for (let k = 0; k < 12; k++) {
		await action("Swap module");
		await settle(60);
	}
	await shot("sockets-swapped");
	await action("Detach");
	await settle(500);
	await shot("sockets-detached");
	await action("Detach");
	await settle(120);
	await shot("sockets-attached");
	await action("Teleport");
	await settle(120);
	await shot("sockets-teleported");
	await settle(2500);
	const { effects, trails, emitters, dropped } = {
		effects: await stat("effects"),
		trails: await stat("trails"),
		emitters: await stat("emitters"),
		dropped: await stat("dropped"),
	};
	console.log("sockets", { effects, trails, emitters, dropped });
	assert.equal(emitters, 4);
	// Four looping effects, and at most the poof of a swap that the demo made by itself.
	assert(effects >= 4 && effects <= 6, `${effects} effects`);
	assert(trails <= 1, `${trails} trails`);
	assert.equal(dropped, 0);

	// 6. A new seed starts the demo again, and reset does not throw.
	await set("seed", 7);
	await page.locator("#reset").click();
	await settle(600);
	assert((await peak()) > 0);
	assert.match(await page.locator("#example").inputValue(), /seed: 7/);

	assert.deepEqual(errors, []);
	console.log("attached effects playground passed");
} finally {
	await browser.close();
	await server.close();
}
