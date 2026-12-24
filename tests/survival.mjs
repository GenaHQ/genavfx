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
	const portraits = page.locator(".sv-portrait");
	assert.equal(await portraits.count(), 6);
	const offsets = await portraits.evaluateAll((nodes) =>
		nodes.map((node) => getComputedStyle(node).backgroundPositionX),
	);
	assert.equal(new Set(offsets).size, 6);
	await portraits.first().evaluate(async (node) => {
		const image = new Image();
		image.src = getComputedStyle(node).backgroundImage.slice(5, -2);
		await image.decode();
		if (image.naturalWidth !== image.naturalHeight * 6)
			throw Error("Invalid portrait strip");
	});
	const titan = button("Ember Titan");
	const top = () => titan.evaluate((el) => el.getBoundingClientRect().top);
	const resting = await top();
	await titan.hover();
	await page.waitForTimeout(230);
	assert.ok((await top()) < resting, "Card should rise on hover");
	await page.mouse.down();
	await page.waitForTimeout(100);
	assert.ok((await top()) > resting, "Card should sink on press");
	await page.mouse.up();
	await page.mouse.move(0, 0);
	await page.waitForTimeout(250);
	await page
		.locator(".sv-roster")
		.screenshot({ path: "test-results/ui/survival-buttons.png" });
	// Reassigning either canvas dimension clears the WebGL drawing buffer.
	const canvas = page.locator(".survival > canvas");
	const monitor = await canvas.evaluateHandle((element) => {
		const changes = [];
		const observer = new MutationObserver((records) => {
			for (const record of records) changes.push(record.attributeName);
		});
		observer.observe(element, { attributeFilter: ["width", "height"] });
		return { element, changes, observer };
	});
	for (const index of [2, 1, 3, 5, 4, 0, 2, 4]) {
		const card = page.locator(".sv-heroes button").nth(index);
		await card.click();
		await page.evaluate(
			() =>
				new Promise((resolve) =>
					requestAnimationFrame(() => requestAnimationFrame(resolve)),
				),
		);
		assert.equal(await card.getAttribute("aria-pressed"), "true");
	}
	const resets = await monitor.evaluate(({ observer, changes, element }) => {
		observer.disconnect();
		return element.isConnected ? changes : ["canvas replaced"];
	});
	await monitor.dispose();
	assert.deepEqual(resets, [], "Hero swaps must preserve the WebGL canvas");
	await page.getByLabel("Auto attack").selectOption("11");
	await page.getByLabel("Ultimate · Q").selectOption("13");
	const skillIcons = await page
		.locator(".sv-picker .sv-badge")
		.evaluateAll((nodes) => nodes.map((node) => node.style.color));
	assert.equal(skillIcons.length, 2);
	await button("Begin run").click();
	await page.locator(".sv-bar").waitFor();
	const barIcons = await page
		.locator(".sv-bar .sv-badge")
		.evaluateAll((nodes) => nodes.map((node) => node.style.color));
	assert.deepEqual([barIcons[0], barIcons[2]], skillIcons);
	await snap("ready");
	await page.keyboard.down("KeyD");
	await page.keyboard.press("Space");
	await page.keyboard.press("KeyQ");
	await page.locator(".sv-bar button:disabled").last().waitFor();
	await page.keyboard.up("KeyD");
	await page.waitForTimeout(800);
	await snap("play");
	await page.keyboard.press("Escape");
	await button("Resume").waitFor();
	await snap("paused");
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
	assert.equal(await page.locator(".sv-choice .sv-badge").count(), 3);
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
