import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { patient } from "./ci-timeout.mjs";
import { verifyOrbit } from "./orbit.mjs";

const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const page = await browser.newPage({
		viewport: { width: 1440, height: 900 },
	});
	page.setDefaultTimeout(patient(30000));
	const errors = [];
	page.on("pageerror", (e) => errors.push(String(e)));
	page.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text());
	});
	await mkdir("test-results/combat", { recursive: true });
	await page.goto(
		new URL(
			"../examples/three-combat/dist/GenaVFX-Combat.html",
			import.meta.url,
		).href,
	);
	const combo = (n) => page.locator("#combo button").nth(n - 1);
	const seek = (t) => page.locator("#time").fill(String(t));
	const shot = (name) =>
		page.screenshot({ path: `test-results/combat/combo-${name}.png` });
	await combo(1).waitFor();
	await page.locator("#cinema").click();
	assert.equal(await page.locator("#attacks button").count(), 26);
	for (let i = 0; i < 26; i++) {
		await page.locator("#attacks button").nth(i).click();
		const length = i % 6 === 0 ? 3 : (i % 6) + 1;
		await combo(length).click();
		assert.equal(await page.locator("#phases div").count(), length + 2);
		assert.equal(await page.locator("#training").isVisible(), false);
		await seek(i < 12 ? 0.95 : 1.8);
		await shot(i + 1);
		if (!i) {
			for (const [t, phase, mark] of [
				[0.4, "Dash", ""],
				[2.26, "Dodge", "Dodge"],
				[4.55, "Block", "◇ BLOCK"],
				[6.02, "Counter", "Counter"],
			]) {
				await seek(t);
				assert.equal(
					await page
						.locator("#phase")
						.innerText()
						.then((s) => s.toLowerCase()),
					phase.toLowerCase(),
				);
				assert.equal(
					(await page.locator("#markers span:visible").allTextContents()).join(
						"",
					),
					mark,
				);
				await shot(phase);
			}
			await verifyOrbit(page, "combo");
		}
	}
	await page.locator("#attacks button").first().click();
	await combo(3).click();
	await seek(0);
	await page.evaluate(() => {
		window.contacts = [];
		document.addEventListener("impact", (e) => {
			window.contacts.push(e.detail);
			// Pause here: a slow machine would play on before the test could do it.
			if (window.contacts.length === 4) document.querySelector("#play").click();
		});
	});
	await page.locator("#speed").selectOption("2");
	await page.locator("#play").click();
	// A frame advances playback by at most 0.1 s, so this takes dozens of frames.
	// Runners without a GPU can need more than a second for each.
	await page.waitForFunction(() => window.contacts.length >= 4, undefined, {
		timeout: 180000,
	});
	assert.deepEqual(
		await page.evaluate(() =>
			window.contacts.map((c) => [c.target, c.blocked]),
		),
		[
			[1, false],
			[1, false],
			[0, true],
			[1, false],
		],
	);
	await page.setViewportSize({ width: 390, height: 844 });
	await seek(4.55);
	await shot("phone");
	await combo(1).click();
	await seek(1.9);
	assert.equal(await page.locator("#training").isVisible(), true);
	assert.equal(await page.locator("#time").getAttribute("max"), "4");
	assert.deepEqual(errors, []);
	console.log(
		"All 26 attacks, dodge, guard, counter, orbit, playback events and return to training passed",
	);
} finally {
	await browser.close();
}
