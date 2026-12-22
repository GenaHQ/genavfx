import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const page = await browser.newPage({
		viewport: { width: 1440, height: 900 },
		offline: true,
	});
	const errors = [];
	page.on("pageerror", (e) => {
		errors.push(e.message);
		console.error(e.message);
	});
	page.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text().slice(0, 300));
	});
	page.on("request", (r) => {
		if (/^https?:/.test(r.url())) errors.push(r.url());
	});
	await mkdir("test-results/ui", { recursive: true });
	const snap = async (name) =>
		page.screenshot({ path: `test-results/ui/survival-${name}.png` });
	await page.goto(
		new URL("../apps/studio/dist/GenaVFX-Survival.html", import.meta.url).href,
	);
	const button = (name) => page.getByRole("button", { name });
	await button("Begin run").waitFor();
	assert.equal(await page.locator(".sv-heroes button").count(), 6);
	assert.equal(
		await page.getByLabel("Auto attack").locator("option").count(),
		12,
	);
	assert.equal(
		await page.getByLabel("Ultimate · Q").locator("option").count(),
		14,
	);
	await page.waitForTimeout(800);
	await snap("roster");
	await button("Storm Sage").click();
	await page.getByLabel("Auto attack").selectOption("11");
	await page.getByLabel("Ultimate · Q").selectOption("13");
	await button("Begin run").click();
	await page.keyboard.down("KeyD");
	await page.keyboard.press("Space");
	await page.keyboard.press("KeyQ");
	await page.locator(".sv-bar button:disabled").last().waitFor();
	await page.keyboard.up("KeyD");
	await page.waitForTimeout(800);
	await snap("play");
	await page.keyboard.press("Escape");
	await button("Resume").click();
	await button("Pause").click();
	await button("Choose hero").click();
	await page.setViewportSize({ width: 390, height: 844 });
	await page.waitForTimeout(500);
	await snap("mobile");
	await button("Begin run").click();
	await page.locator(".sv-pad button").first().click();
	await snap("touch");
	const upgrade = page.locator(".sv-modal button");
	await upgrade.first().waitFor({ timeout: 60000 });
	assert.equal(await upgrade.count(), 3);
	await snap("upgrade");
	await page.keyboard.press("1");
	await page
		.locator(".sv-bar span")
		.filter({ hasText: /Storm Lance.*2/ })
		.waitFor();
	await upgrade.first().click({ timeout: 60000 });
	await page
		.locator(".sv-bar span")
		.filter({ hasText: /Evolved/ })
		.waitFor();
	await page.keyboard.press("Escape");
	await button("Choose hero").click();
	await button("Begin run").click();
	assert.match(await page.locator(".sv-hud").innerText(), /Level 1/);
	assert.deepEqual(errors, []);
	console.log("Offline Survival passed");
} finally {
	await browser.close();
}
