import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const p = await browser.newPage({
		offline: true,
		viewport: { width: 960, height: 640 },
	});
	const errors = [];
	p.on("pageerror", (e) => errors.push(e.message));
	await mkdir("test-results/ui", { recursive: true });
	await p.goto(
		new URL("../apps/studio/dist/GenaVFX-Survival.html", import.meta.url).href,
	);
	const total = p.locator(".sv-hud .sv-total strong");
	const snap = (key) =>
		p.screenshot({ path: `test-results/ui/survival-damage-${key}.png` });
	await p.getByText("Begin run").click();
	assert.equal(await total.innerText(), "0");
	const hit = (kind) =>
		p.locator(`.sv-hits [data-kind="${kind}"]:visible`).first();
	await hit("normal").waitFor({ timeout: 60000 });
	await p.keyboard.press("Escape");
	await p.getByText("Resume").waitFor();
	assert.equal(await hit("normal").textContent(), "14");
	assert.equal(await total.innerText(), "14");
	await p.getByText("Resume").click();
	// Upgrade the ultimate on level-up without casting it again.
	await p.evaluate(() => {
		const dialog = document.querySelector(".survival");
		const observer = new MutationObserver(() => {
			const choice = dialog.querySelectorAll(".sv-choice")[1];
			if (choice) choice.click();
		});
		observer.observe(dialog, { childList: true, subtree: true });
	});
	await p.keyboard.press("q");
	await hit("ultimate").waitFor({ timeout: 60000 });
	await snap("ultimate");
	await p.setViewportSize({ width: 390, height: 844 });
	await hit("received").waitFor({ timeout: 90000 });
	await snap("received");
	await p.locator(".sv-modal .sv-total").waitFor({ timeout: 180000 });
	assert(Number(await total.innerText()) > 14);
	assert.equal(
		await p.locator(".sv-modal .sv-total strong").innerText(),
		await total.innerText(),
	);
	await snap("result");
	console.log("Final damage", await total.innerText());
	await p.getByText("Play again").click();
	assert.equal(await total.innerText(), "0");
	assert.equal(await p.locator(".sv-hits span:visible").count(), 0);
	assert.deepEqual(errors, []);
} finally {
	await browser.close();
}
