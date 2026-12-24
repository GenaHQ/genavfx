import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { patient } from "./ci-timeout.mjs";

const server = await preview({
	root: "apps/studio",
	preview: { host: "127.0.0.1", port: 4286, strictPort: true },
});
let browser;
try {
	await mkdir("test-results/lab", { recursive: true });
	browser = await chromium.launch({
		channel: process.env.CI ? undefined : "chrome",
		args: ["--enable-unsafe-swiftshader"],
	});
	const page = await browser.newPage({
		viewport: { width: 1440, height: 900 },
	});
	const errors = [];
	page.setDefaultTimeout(patient(14000));
	page.on("pageerror", (e) => errors.push(String(e)));
	page.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text());
	});
	const button = (name) => page.getByRole("button", { name, exact: true });
	const label = (name) => page.getByLabel(name, { exact: true });
	const tab = (name) => page.getByRole("tab", { name, exact: true });
	const items = page.locator(".lab-items button[draggable]");
	/** Start over with one item of the library, named like it. */
	async function open(section, name) {
		await button("New").click();
		if (await page.getByRole("dialog").count())
			await button("Discard changes").click();
		await button(section).click();
		await page.getByTitle(`Add ${name}`, { exact: true }).click();
		await label("Composition name").fill(name);
		await label("Composition name").press("Enter");
	}
	await page.goto("http://127.0.0.1:4286/lab");
	await page
		.getByText(/Draw calls/)
		.first()
		.waitFor();
	await button("Pause").click();
	await open("Presets", "Glacial Judgment");
	await page.waitForTimeout(500);
	await page.screenshot({ path: "test-results/lab/lab.png" });
	const canvas = page.locator("canvas");
	const box = await canvas.boundingBox();
	const x = box.x + box.width * 0.35,
		y = box.y + box.height * 0.55;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + box.height * 0.165, y + box.height * 0.06, {
		steps: 6,
	});
	await page.mouse.up();
	const names = await items.locator("span").allTextContents();
	assert.equal(names.length, 5);
	for (const name of names) {
		await open("Presets", name);
		await label("Time").evaluate((el) => {
			const set = Object.getOwnPropertyDescriptor(
				HTMLInputElement.prototype,
				"value",
			).set;
			set.call(el, "2.5");
			el.dispatchEvent(new Event("input", { bubbles: true }));
		});
		await page.waitForTimeout(180);
		await page.screenshot({ path: `test-results/lab/${name}.png` });
	}
	await open("Blocks", "LightningBolt");
	await label("Seed").fill("473");
	await label("Seed").press("Tab");
	await tab("Layers").click();
	await button("Add layer").click();
	await button("Wireframe").click();
	await button("Bounds").click();
	const save = async () => {
		const download = page.waitForEvent("download");
		await button("Save").click();
		return JSON.parse(await readFile(await (await download).path(), "utf8"));
	};
	const doc = await save();
	assert.equal(doc.layers.length, 2);
	assert.equal(doc.layers[0].seed, 473);
	await open("Blocks", "MagicCircle");
	await button("Undo").click();
	await button("Undo").click();
	await page.locator("input[type=file]").setInputFiles({
		name: "composition.json",
		buffer: Buffer.from(JSON.stringify(doc)),
		mimeType: "application/json",
	});
	await page.waitForTimeout(300);
	assert.deepEqual(await save(), doc);
	await page.goto(
		new URL("../apps/studio/dist/GenaVFX-Lab.html", import.meta.url).href,
	);
	await page
		.getByText(/Draw calls/)
		.first()
		.waitFor();
	await page.setViewportSize({ width: 320, height: 700 });
	assert(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= innerWidth,
		),
	);
	assert.deepEqual(errors, []);
	console.log(
		"Lab route, playback, editing, save/load and offline launch passed",
	);
} finally {
	await browser?.close();
	await server.close();
}
