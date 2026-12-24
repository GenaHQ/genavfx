// Drive the built particle playground in Chrome: every preset must change the picture, and the
// playback, camera, inspector, document, usage and showcase controls must work, also on a phone.
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { preview } from "vite";
import { patient } from "./ci-timeout.mjs";

const output = "test-results/particles";
await mkdir(output, { recursive: true });
const server = await preview({
	root: "examples/three-particles",
	preview: { host: "127.0.0.1", port: 4291, strictPort: true },
});
const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const page = await browser.newPage({
		viewport: { width: 1200, height: 760 },
		permissions: ["clipboard-read", "clipboard-write"],
	});
	page.setDefaultTimeout(patient(12000));
	const errors = [];
	page.on("pageerror", (e) => errors.push(String(e)));
	page.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text());
	});
	await page.goto("http://127.0.0.1:4291");
	const clip = { x: 250, y: 20, width: 610, height: 520 };
	const shot = async (path) =>
		PNG.sync.read(await page.screenshot({ clip, path })).data;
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
		Number(
			(await page.locator(`[data-stat="${name}"]`).textContent()).replaceAll(
				",",
				"",
			),
		);
	const until = async (name, test) => {
		const deadline = Date.now() + patient(6000);
		let seen = await stat(name);
		while (!test(seen)) {
			assert(Date.now() < deadline, `${name} stayed at ${seen}`);
			await page.waitForTimeout(60);
			seen = await stat(name);
		}
	};
	const message = page.locator("#message");
	const editor = page.locator("#json");
	const example = page.locator("#example");
	const tab = (name) => page.getByRole("tab", { name }).click();
	const field = (name) => page.getByLabel(name, { exact: true });

	await page.locator("#list button").first().waitFor();
	await page.click("#clear");
	await page.waitForTimeout(400);
	const empty = await shot(`${output}/empty.png`);
	const names = await page.locator("#list button").count();
	assert(names >= 21);
	for (let i = 0; i < names; i++) {
		const button = page.locator("#list button").nth(i);
		const name = await button.evaluate((b) => b.firstChild.textContent);
		await button.click();
		// Effects differ in rhythm, so sample until one frame shows the effect. A
		// burst of 0.3 seconds can end before the first capture, so play it again
		// once nothing has been alive for a while. Sparse ambient effects need more
		// time.
		const deadline = Date.now() + patient(15000);
		let most = 0;
		let idle = 0;
		while (most < 40 && Date.now() < deadline) {
			await page.waitForTimeout(140);
			most = Math.max(most, changed(empty, await shot(`${output}/${i}.png`)));
			idle = (await stat("particles")) === 0 ? idle + 1 : 0;
			if (most < 40 && idle === 8) {
				await button.click();
				idle = 0;
			}
		}
		console.log(name, most);
		assert(most >= 40, `${name} changed only ${most} pixels`);
	}
	for (const category of [
		"impact",
		"movement",
		"collectible",
		"celebration",
		"magic",
		"environment",
		"energy",
		"transition",
	]) {
		await page.selectOption("#category", category);
		assert((await page.locator("#list button").count()) > 0, category);
	}
	await page.selectOption("#category", "");

	// Playback
	await page.click('[data-effect="portal"]');
	await page.waitForTimeout(900);
	await page.click("#pause");
	await page.waitForTimeout(150);
	const held = await shot();
	await page.waitForTimeout(350);
	assert.equal(changed(held, await shot()), 0, "pause holds the picture");
	await page.click("#restart");
	assert.equal(await page.locator("#pause").textContent(), "Pause");
	await until("particles", (n) => n > 0);
	await page.click("#stop");
	assert(!(await page.locator("#loop").isChecked()));
	await until("particles", (n) => n === 0);
	await page.click('[data-effect="impact-ring"]');
	await until("effects", (n) => n === 1);
	await until("effects", (n) => n === 0);
	await page.waitForTimeout(700);
	assert.equal(await stat("effects"), 0, "without Loop it plays once");
	await page.getByLabel("Loop", { exact: true }).check();
	await until("effects", (n) => n === 1);
	await page.fill("#speed", "0.1");
	await page.click("#restart");
	await page.waitForTimeout(1500);
	assert.equal(await stat("effects"), 1, "slow motion makes 0.4 s last longer");
	await page.fill("#speed", "1");

	// Seed
	const seed = () => page.locator("#seed").inputValue();
	const random = await seed();
	await page.click("#play");
	assert.notEqual(await seed(), random);
	await page.getByLabel("Fixed seed").check();
	await page.fill("#seed", "5");
	await page.click("#play");
	assert.equal(await seed(), "5");
	await tab("Usage");
	assert.match(await example.inputValue(), /seed: 5/);
	await page.getByLabel("Fixed seed").uncheck();

	// Camera and background
	await page.click("#clear");
	await page.click('[data-camera="reset"]');
	await page.waitForTimeout(200);
	const start = await shot();
	for (const name of ["front", "side", "top"]) {
		await page.click(`[data-camera="${name}"]`);
		await page.waitForTimeout(200);
		const now = await shot(`${output}/camera-${name}.png`);
		assert(changed(start, now) > 2000, `camera ${name}`);
	}
	await page.click('[data-camera="reset"]');
	await page.waitForTimeout(200);
	assert.equal(changed(start, await shot()), 0, "the camera returns");
	await page.selectOption("#backdrop", "custom");
	await page.fill("#backdrop-color", "#204060");
	await page.waitForTimeout(200);
	const corner = [...(await shot()).subarray(0, 3)];
	for (const [i, want] of [0x20, 0x40, 0x60].entries())
		assert(Math.abs(corner[i] - want) < 4, `background is ${corner}`);
	assert.match(await example.inputValue(), /new Color\("#204060"\)/);
	await page.selectOption("#backdrop", { label: "Sky" });
	// Clear turned it off.
	await page.getByLabel("Loop", { exact: true }).check();

	// Inspector
	await page.click('[data-effect="portal"]');
	await tab("Inspector");
	const burst = field("Emitter 1 burst count");
	await burst.fill("90");
	await until("particles", (n) => n >= 90);
	assert.equal(JSON.parse(await editor.inputValue()).emitters[0].burst, 90);
	await page.selectOption("#quality", "low");
	await until("particles", (n) => n >= 36 && n < 60);
	assert.match(await example.inputValue(), /setBudget\(0\.4, 1500\)/);
	await page.selectOption("#quality", "high");
	await field("Emitter 1 color 1").fill("#ff0000");
	assert.equal(
		JSON.parse(await editor.inputValue()).emitters[0].colors[0],
		"#ff0000",
	);
	const valid = await editor.inputValue();
	const minimum = field("Emitter 1 lifetime minimum");
	await minimum.fill("0");
	assert.match(await message.textContent(), /emitters\[0\]: lifetime/);
	assert.equal(await minimum.getAttribute("aria-invalid"), "true");
	assert.equal(await editor.inputValue(), valid, "the last valid one stays");
	await page.waitForTimeout(600);
	assert((await stat("particles")) > 0, "and keeps running");
	await minimum.fill("");
	assert.match(await message.textContent(), /lifetime minimum needs a number/);
	await minimum.fill("0.5");
	assert.equal(await message.textContent(), "");
	assert.equal(await minimum.getAttribute("aria-invalid"), null);
	await field("Emitter 1 volume").selectOption("cone");
	const angle = field("Emitter 1 cone angle");
	await angle.fill("1");
	assert.deepEqual(JSON.parse(await editor.inputValue()).emitters[0].volume, {
		kind: "cone",
		radius: 0.1,
		angle: 1,
	});
	await page.screenshot({ path: `${output}/inspector.png` });
	await page.getByRole("button", { name: "Reset to preset" }).click();
	assert.equal(await burst.inputValue(), "0");

	// Search, JSON editing, import and export
	await page.fill("#search", "dust");
	assert((await page.locator("#list button").count()) < names);
	await page.click('[data-effect="landing-dust"]');
	await tab("JSON");
	const source = JSON.parse(await editor.inputValue());
	await editor.fill(JSON.stringify({ ...source, emitters: [] }));
	await page.click("#apply");
	assert.match(await message.textContent(), /emitters/);
	const open = async (name, text) => {
		await page.setInputFiles("#open", {
			name,
			mimeType: "application/json",
			buffer: Buffer.from(text),
		});
		await page.waitForTimeout(100);
	};
	const loud = structuredClone(source);
	loud.emitters[1].burst = 9999;
	const nameless = structuredClone(source);
	delete nameless.emitters[0].sprite;
	for (const [text, problem] of [
		["{ oops", /^broken\.json: This is not valid JSON\./],
		["[]", /^broken\.json: A particle document is a JSON object/],
		[
			JSON.stringify(loud),
			/^broken\.json: emitters\[1\]: burst must be 0–2000$/,
		],
		[JSON.stringify(nameless), /^broken\.json: missing field `sprite`$/],
	]) {
		await open("broken.json", text);
		assert.match(await message.textContent(), problem);
	}
	await until("particles", (n) => n > 0);
	await open(
		"edited.json",
		JSON.stringify({
			...source,
			id: "edited",
			name: "Edited dust pool",
			category: "mine",
		}),
	);
	assert.equal(await message.textContent(), "");
	await page.getByRole("button", { name: /Edited dust pool/ }).waitFor();
	await page.selectOption("#category", "mine");
	const [download] = await Promise.all([
		page.waitForEvent("download"),
		page.click("#save"),
	]);
	assert.equal(download.suggestedFilename(), "edited.particles.json");
	assert.equal(
		JSON.parse(await readFile(await download.path(), "utf8")).id,
		"edited",
	);
	await tab("Usage");
	assert.match(await example.inputValue(), /effectDocument: ParticleDocument/);
	await page.click("#copy");
	await page.getByText("Copied", { exact: true }).waitFor();
	assert.equal(
		(await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
			"\r\n",
			"\n",
		),
		await example.inputValue(),
	);
	await page.click("#turn");
	await page.waitForTimeout(500);
	await until("particles", (n) => n > 0);

	// Keyboard: the arrows change tabs, Tab reaches a preset and Enter plays it.
	await page.getByRole("tab", { name: "Usage" }).focus();
	await page.keyboard.press("ArrowRight");
	assert(await page.locator("#inspector").isVisible());
	await page.selectOption("#category", "");
	await page.fill("#search", "");
	await page.locator("#category").focus();
	await page.keyboard.press("Tab");
	await page.keyboard.press("Tab");
	await page.keyboard.press("Enter");
	const focused = await page.evaluate(() => [
		document.activeElement.dataset.effect,
		document.activeElement.getAttribute("aria-pressed"),
	]);
	assert.deepEqual(focused, ["settling-dust", "true"]);
	assert(
		await page.evaluate(() => {
			document.querySelector("#tab-source").click();
			document.querySelector("#open").focus();
			return document.activeElement.id === "open";
		}),
		"the import control takes the focus",
	);

	// Showcase: every caption appears and then it starts over.
	await page.click("#mode-showcase");
	assert(!(await page.locator("#list").isVisible()));
	await page.fill("#speed", "2");
	const captions = [];
	const caption = page.locator("#caption");
	const deadline = Date.now() + patient(30000);
	while (captions.length < 10 || captions.at(-1) !== captions[0]) {
		assert(Date.now() < deadline, `captions: ${captions.join(" | ")}`);
		const text = await caption.textContent();
		if (text && text !== captions.at(-1)) {
			captions.push(text);
			await page.screenshot({
				path: `${output}/showcase-${captions.length}.png`,
			});
		}
		await page.waitForTimeout(40);
	}
	console.log(`showcase looped after ${captions.length - 1} captions`);
	await until("effects", (n) => n >= 5);
	await page.click("#pause");
	await page.waitForTimeout(150);
	const still = await shot();
	await page.waitForTimeout(300);
	assert.equal(changed(still, await shot()), 0, "the showcase pauses");
	await page.click("#mode-presets");
	await until("effects", (n) => n <= 1);

	// Phone width
	await page.setViewportSize({ width: 390, height: 844 });
	const fits = async (where) => {
		await page.waitForTimeout(250);
		const wide = await page.evaluate(() =>
			[...document.querySelectorAll("button, input, select, textarea, p, dl")]
				.filter((e) => e.checkVisibility() && !e.closest("#list"))
				.filter((e) => {
					const { left, right } = e.getBoundingClientRect();
					return left < -0.5 || right > innerWidth + 0.5;
				})
				.map((e) => e.id || e.getAttribute("aria-label") || e.textContent),
		);
		assert.deepEqual(wide, [], `${where} controls outside the page`);
		assert.equal(
			await page.evaluate(() => document.documentElement.scrollWidth),
			390,
			where,
		);
		await page.screenshot({ path: `${output}/phone-${where}.png` });
	};
	for (const name of ["Inspector", "JSON", "Usage"]) {
		await tab(name);
		await fits(name.toLowerCase());
	}
	await tab("Inspector");
	const additive = field("Emitter 1 additive");
	await additive.fill("7");
	await additive.scrollIntoViewIfNeeded();
	await page.waitForTimeout(100);
	const shown = await message.boundingBox();
	assert(
		shown.y >= 844 * 0.42 && shown.y + shown.height < 844,
		"the problem stays in view next to a field far below it",
	);
	await page.screenshot({ path: `${output}/phone-problem.png` });
	await additive.fill("0");
	await page.click('[data-effect="energy-burst"]');
	await until("particles", (n) => n > 0);
	const canvas = await page.locator("canvas").boundingBox();
	assert(canvas.y >= 0 && canvas.width === 390, "the preview stays in view");
	await page.click("#mode-showcase");
	await fits("showcase");
	await page.click("#mode-presets");

	assert.deepEqual(errors, []);
	await page.evaluate(() => dispatchEvent(new Event("pagehide")));
	await page.waitForTimeout(300);
	assert.deepEqual(errors, [], "cleanup");
	console.log("particle playground passed");
} finally {
	await browser.close();
	await server.close();
}
