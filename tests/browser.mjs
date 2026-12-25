import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { preview } from "vite";
import { patient } from "./ci-timeout.mjs";
import { verifyOrbit } from "./orbit.mjs";
import { verifyParticleEffects } from "./studio-particles.mjs";
import { verifySummons } from "./studio-summons.mjs";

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
	page.setDefaultTimeout(patient(12000));
	const errors = [];
	page.on("pageerror", (e) => console.error(e) || errors.push(String(e)));
	page.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text());
	});
	await mkdir("test-results", { recursive: true });
	await page.goto("http://127.0.0.1:4286");
	const click = (title) => page.locator(`button[title="${title}"]`).click();
	await page.locator(".library button").first().waitFor();
	await page.locator("#live-fps:not(:empty)").waitFor();
	await page.screenshot({ path: "test-results/studio.png" });
	const catalog = await page
		.locator(".library button img")
		.evaluateAll(async (images) => {
			const sheet = document.createElement("canvas");
			sheet.width = 1100;
			sheet.height = Math.ceil(images.length / 5) * 162;
			const ctx = sheet.getContext("2d", { willReadFrequently: true });
			ctx.fillStyle = "#090c12";
			ctx.fillRect(0, 0, sheet.width, sheet.height);
			ctx.fillStyle = "white";
			ctx.font = "14px sans-serif";
			ctx.textAlign = "center";
			await Promise.all(images.map((im) => im.decode()));
			const pixels = new Set();
			for (const [i, im] of images.entries()) {
				const x = (i % 5) * 220,
					y = Math.floor(i / 5) * 162;
				ctx.drawImage(im, x, y, 220, 138);
				const rgb = ctx.getImageData(x, y, 220, 138).data;
				// 33 summoned skills and 30 layered effects come first. Particle
				// effects may be a few small specks.
				const [bright, least] = i < 63 ? [100, 20] : [45, 8];
				let lit = 0;
				for (let j = 0; j < rgb.length; j += 4)
					if (Math.max(rgb[j], rgb[j + 1], rgb[j + 2]) > bright) lit++;
				if (lit < least)
					throw Error(`${im.parentElement.textContent} preview too dark`);
				pixels.add(rgb.join(","));
				ctx.fillText(im.parentElement.textContent, x + 110, y + 154);
			}
			return {
				count: images.length,
				distinct: pixels.size,
				png: sheet.toDataURL().split(",")[1],
			};
		});
	await writeFile(
		"test-results/catalog.png",
		Buffer.from(catalog.png, "base64"),
	);
	assert.equal(catalog.count, 143);
	assert.equal(catalog.distinct, 143);
	// The strip starts at the summoned skills, although Ember Arc is open.
	const strip = page.locator(".library");
	const selected = strip.locator("[aria-pressed=true]");
	assert.match(
		await strip.locator("button").first().innerText(),
		/Imperial Dragon/,
	);
	assert.match(await selected.innerText(), /Ember Arc/);
	assert.equal(await strip.evaluate((e) => e.scrollLeft), 0);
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
		const png = Buffer.from(
			await canvas.evaluate((c) => c.toDataURL().split(",")[1]),
			"base64",
		);
		await writeFile(`test-results/${name.replace(" ", "-")}.png`, png);
		const { data, width } = PNG.sync.read(png);
		let lit = 0;
		for (let i = 70 * width * 4; i < data.length; i += 4)
			if (
				(Math.max(data[i], data[i + 1], data[i + 2]) * data[i + 3]) / 255 >
				130
			)
				lit++;
		console.log(name, lit);
		assert(lit > 3000, name);
	}
	// It follows an effect that is not chosen in it.
	await strip.evaluate((e) => e.scrollTo(0, 0));
	await click("Undo");
	await page.waitForFunction(
		() => document.querySelector(".library").scrollLeft > 0,
	);
	await click("Redo");
	await click("Pause");
	await verifyOrbit(page, "browser");
	await click("Tune");
	// The draw-call and shader counts read below sit in a block that starts closed.
	await page.locator(".stats summary").click();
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
	await click("Tune");
	await page.locator(".inspector").getByText("Frost Needle").waitFor();
	await page.locator("input[type=file]").setInputFiles({
		name: "bad.json",
		mimeType: "application/json",
		buffer: Buffer.from("{}"),
	});
	await page.getByRole("alert").waitFor();
	await click("Dismiss");
	await click("Hide inspector");
	// Their shader stays loaded, so they come after the counters above.
	await verifyParticleEffects(page);
	await verifySummons(page);
	await page.goto(
		new URL("../apps/studio/dist/GenaVFX.html", import.meta.url).href,
	);
	await page.locator("#live-fps:not(:empty)").waitFor();
	assert.deepEqual(errors, []);
} finally {
	await browser?.close();
	await server.close();
}
