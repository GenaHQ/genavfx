import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { preview } from "vite";

const server = await preview({
	root: "apps/studio",
	preview: { host: "127.0.0.1", port: 4286, strictPort: true },
});
let browser;
try {
	browser = await chromium.launch({
		channel: process.env.CI ? undefined : "chrome",
		args: ["--enable-unsafe-swiftshader"],
	});
	const page = await browser.newPage({
		viewport: { width: 1440, height: 900 },
	});
	page.setDefaultTimeout(12000);
	const errors = [];
	page.on("pageerror", (e) => console.error(e) || errors.push(String(e)));
	page.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text());
	});
	await mkdir("test-results", { recursive: true });
	await page.goto("http://127.0.0.1:4286");
	const click = (title) => page.locator(`button[title="${title}"]`).click();
	await page.locator(".library button").first().waitFor();
	await page.locator("#fps:not(:empty)").waitFor();
	await page.screenshot({ path: "test-results/studio.png" });
	const canvas = page.locator("canvas").first();
	for (const name of [
		"Ember Arc",
		"Frost Needle",
		"Golden Ascension",
		"Cinder Burst",
		"Gale Cutter",
		"Astral Seal",
		"Void Rift",
		"Mist Fountain",
		"Cyclone Lift",
		"Mana Convergence",
	]) {
		await page
			.locator(".library button")
			.filter({ hasText: name })
			.first()
			.click();
		await page.waitForTimeout(350);
		const { data, width } = PNG.sync.read(
			await canvas.screenshot({
				path: `test-results/${name.replace(" ", "-")}.png`,
			}),
		);
		let lit = 0;
		for (let i = 70 * width * 4; i < data.length; i += 4)
			if (Math.max(data[i], data[i + 1], data[i + 2]) > 130) lit++;
		console.log(name, lit);
		assert(lit > 3000, name);
	}
	await click("Pause");
	await page.getByText("Add instance", { exact: false }).first().click();
	await page.waitForTimeout(450);
	console.log(await page.locator(".stats").allTextContents());
	assert.equal(await page.locator("#instances").innerText(), "2");
	await click("Stop");
	await page.waitForFunction(
		() => document.querySelector("#particles").textContent === "0",
	);
	await click("Restart");
	await page
		.getByLabel("Quality", { exact: true })
		.selectOption({ label: "Low" });
	await page.waitForFunction(
		() => document.querySelector("#particles").textContent === "240",
	);
	assert.equal(await page.locator("#drawCalls").innerText(), "2");
	assert.equal(await page.locator("#programs").innerText(), "2");
	await page
		.getByLabel("Quality", { exact: true })
		.selectOption({ label: "Auto" });
	await page.waitForFunction(
		() => document.querySelector("#quality").textContent === "Ultra",
	);
	await page.locator("#gpuBytes").scrollIntoViewIfNeeded();
	await page.waitForTimeout(350);
	await page.screenshot({ path: "test-results/dashboard.png" });
	await page.getByLabel("Seed", { exact: true }).fill("42");
	await page.keyboard.press("Tab");
	await click("Undo");
	await click("Redo");
	for (const title of ["Screenshot", "Export JSON"]) {
		const result = page.waitForEvent("download");
		await click(title);
		const download = await result;
		await download.saveAs(`test-results/${download.suggestedFilename()}`);
	}
	await page.reload();
	await page.locator(".library button").first().waitFor();
	assert.equal(
		await page.getByLabel("Seed", { exact: true }).inputValue(),
		"42",
	);
	await page
		.locator("input[type=file]")
		.setInputFiles("presets/ice/frost-needle.genavfx.json");
	await page.locator(".inspector").getByText("Frost Needle").waitFor();
	await page.locator("input[type=file]").setInputFiles({
		name: "bad.json",
		mimeType: "application/json",
		buffer: Buffer.from("{}"),
	});
	await page.getByRole("alert").waitFor();
	await page.goto(
		new URL("../apps/studio/dist/GenaVFX.html", import.meta.url).href,
	);
	await page.locator("#fps:not(:empty)").waitFor();
	assert.deepEqual(errors, []);
} finally {
	await browser?.close();
	await server.close();
}
