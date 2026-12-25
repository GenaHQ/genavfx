import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { patient } from "./ci-timeout.mjs";

const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	// Use one rasterizer across machines for exact frame comparisons.
	args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
	const page = await browser.newPage({
		viewport: { width: 1440, height: 900 },
	});
	page.setDefaultTimeout(patient(12000));
	const errors = [];
	page.on("pageerror", (e) => errors.push(String(e)));
	page.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text());
	});
	const button = (name) => page.getByRole("button", { name, exact: true });
	const photo = async (name) => {
		await page.waitForTimeout(260);
		await page.screenshot({ path: `test-results/ui/${name}.png` });
	};
	await mkdir("test-results/ui", { recursive: true });
	await page.goto(
		new URL("../apps/studio/dist/GenaVFX-Scenes.html", import.meta.url).href,
	);
	await button("Saved").waitFor();
	const additions = [
		"Samurai Duel",
		"Dragon Boss",
		"Floating Islands",
		"Cyber Arena",
		"Frozen Lake",
		"Army Battle",
		"Celestial Court",
		"Astral Altar",
	];
	const covers = await page
		.locator(".scene-cover img")
		.evaluateAll(async (images) => {
			await Promise.all(images.map((image) => image.decode()));
			return new Set(images.map((image) => image.currentSrc)).size;
		});
	assert.equal(covers, additions.length + 2);
	await photo("SceneLibrary");
	await button("Save Afterglow").click();
	await button("Saved").click();
	assert.equal(await page.locator(".scene-card").count(), 1);
	await page.getByLabel("Find a scene").fill("vault");
	assert.equal(await page.locator(".scene-card").count(), 0);
	await page.getByLabel("Find a scene").fill("");
	await button("Saved").click();
	await page.getByLabel("Vault of Embers acts").selectOption("11");
	await button("Pause").click();
	const range = page.getByLabel("Scene time");
	assert.ok(Number(await range.inputValue()) > 37);
	await range.fill("39.4");
	await photo("Vault");
	// Seeking backwards must reconstruct the staff, shield, sparks and camera.
	const sample = async (value) => {
		await range.fill(value);
		// A WebGL readback can beat the React commit on a busy renderer.
		await page.waitForFunction(
			(expected) =>
				document
					.querySelector(".scene-deck output")
					?.textContent.startsWith(expected),
			Number(value).toFixed(2),
		);
		return page.locator("canvas").evaluate(async (canvas) => {
			await new Promise((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(resolve)),
			);
			const ctx = canvas.getContext("webgl2");
			const bytes = new Uint8Array(4 * canvas.width * canvas.height);
			ctx.readPixels(
				0,
				0,
				canvas.width,
				canvas.height,
				ctx.RGBA,
				ctx.UNSIGNED_BYTE,
				bytes,
			);
			let hash = 0;
			for (let i = 0; i < bytes.length; i += 17)
				hash = (Math.imul(hash, 31) + bytes[i]) | 0;
			return hash;
		});
	};
	const ward = await sample("2.34");
	await photo("VaultWard");
	assert.notEqual(ward, await sample("1.34"));
	assert.equal(ward, await sample("2.34"));
	await range.fill("39.4");
	await button("Previous shot").click();
	assert.ok(Number(await range.inputValue()) < 39.4);
	await button("Next shot").click();
	await button("Side view").click();
	const frame = () =>
		page.locator("canvas").evaluate((c) => c.toDataURL().length);
	await page.waitForTimeout(180);
	const start = await frame();
	await page.mouse.move(500, 340);
	await page.mouse.down();
	await page.mouse.move(730, 350, { steps: 5 });
	await page.mouse.up();
	await page.waitForTimeout(180);
	assert.notEqual(await frame(), start);
	await button("Library").click();
	await button("Saved").click();
	await page.locator(".scene-card").getByText("Play").click();
	await button("Pause").click();
	await range.fill("19.15");
	await photo("AfterglowParry");
	await range.fill("54.4");
	await photo("Afterglow");
	await page.getByLabel("Style").selectOption("Ink");
	await button("Mist").click();
	const download = page.waitForEvent("download");
	await page.getByTitle("Export PNG").click();
	assert.match((await download).suggestedFilename(), /^Afterglow.*png$/);
	await page.getByLabel("Style").selectOption("Cinema");
	await button("Mist").click();
	await page.setViewportSize({ width: 960, height: 540 });
	const frames = new Set();
	for (const name of additions) {
		await button("Library").click();
		const acts = page.getByLabel(`${name} acts`, { exact: true });
		const count = (await acts.locator("option").count()) - 1;
		await acts.selectOption("0");
		await button("Pause").click();
		assert.equal(await page.locator("canvas").getAttribute("aria-label"), name);
		const duration = Number(await range.getAttribute("max")) / count;
		const impact = (duration * 0.75).toFixed(3);
		const hash = await sample(impact);
		frames.add(hash);
		await photo(name.replaceAll(" ", ""));
		assert.notEqual(hash, await sample((duration * 1.2).toFixed(3)), name);
		assert.equal(hash, await sample(impact), name);
		await button("Next shot").click();
		const next = Number(await range.inputValue());
		assert.ok(next > Number(impact), name);
		await button("Previous shot").click();
		assert.ok(Number(await range.inputValue()) < next, name);
	}
	assert.equal(frames.size, additions.length);
	for (const width of [820, 390, 320]) {
		await page.setViewportSize({ width, height: 760 });
		await photo(`Scenes${width}`);
		await button("Library").click();
		await photo(`SceneLibrary${width}`);
		await page.locator(".scene-start button").first().click({ trial: true });
		await page.locator(".scene-start button").last().click({ trial: true });
		await button("Close scene library").click();
	}
	assert.deepEqual(errors, []);
	console.log("Scene playback, library, orbit and export passed");
} finally {
	await browser.close();
}
