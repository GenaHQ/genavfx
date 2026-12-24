import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { patient } from "./ci-timeout.mjs";

const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const page = await browser.newPage({
		viewport: { width: 1440, height: 900 },
		reducedMotion: "reduce",
	});
	page.setDefaultTimeout(patient(18000));
	const errors = [];
	page.on("pageerror", (e) => errors.push(String(e)));
	await mkdir("test-results/ui", { recursive: true });
	await page.goto(
		new URL("../apps/studio/dist/GenaVFX.html", import.meta.url).href,
	);
	const photo = async (name) => {
		await page.waitForTimeout(480);
		await page.screenshot({ path: `test-results/ui/${name}.png` });
	};
	const link = (name) =>
		page.locator("nav[aria-label=Workspaces]").getByText(name, { exact: true });
	const mobile = async (name) => {
		for (const width of name === "VFX"
			? [320, 390, 600, 740, 820]
			: [320, 390, 820]) {
			await page.setViewportSize({ width, height: 844 });
			await photo(name + width);
			if (name === "VFX") {
				for (const title of [
					"Zoom out",
					"Reset camera",
					"Zoom in",
					"Effects",
					"Tune",
				]) {
					const ok = await page
						.getByTitle(title, { exact: true })
						.evaluate((el) => {
							const box = el.getBoundingClientRect();
							return el.contains(
								document.elementFromPoint(
									box.x + box.width / 2,
									box.y + box.height / 2,
								),
							);
						});
					assert(ok, `${title} at ${width}`);
				}
			}
			assert(
				await page.evaluate(
					() => document.documentElement.scrollWidth <= innerWidth,
				),
			);
		}
		await page.setViewportSize({ width: 1440, height: 900 });
	};
	await link("VFX").waitFor();
	await photo("VFX");
	await page.getByTitle("GenaVFX", { exact: true }).click();
	await photo("Workspaces");
	assert.equal(await page.locator("dialog[open] img").count(), 6);
	await page.keyboard.press("Escape");
	await page.getByTitle("Tune", { exact: true }).click();
	await photo("Tune");
	await page.getByTitle("Tune", { exact: true }).click();
	await page.getByLabel("Category").selectOption("ice");
	assert.equal(await page.locator(".library button").count(), 4);
	for (const name of ["Zoom in", "Zoom out", "Reset camera", "Grid", "Grid"])
		await page.getByTitle(name, { exact: true }).click();
	await page.getByTitle("Effects", { exact: true }).click();
	await mobile("VFX");
	await link("Lab").click();
	await page.getByRole("button", { name: "New", exact: true }).click();
	await page.getByTitle("Add Glacial Judgment", { exact: true }).click();
	await page.getByLabel("Time", { exact: true }).evaluate((el) => {
		el.value = "2.6";
		el.dispatchEvent(new Event("input", { bubbles: true }));
	});
	await photo("Lab");
	await mobile("Lab");
	await link("Combat").click();
	await page.locator("#attacks button").first().waitFor();
	await photo("Combat");
	await mobile("Combat");
	await link("Scenes").click();
	await page.getByLabel("Close scene library").click();
	await link("Survival").click();
	await page.getByText("Begin run").waitFor();
	await mobile("Survival");
	await link("Character").click();
	await page.locator("#bone").filter({ hasText: /./ }).waitFor();
	await photo("Character");
	await mobile("Character");
	await link("VFX").click();
	await page.locator("#track").waitFor({ state: "attached" });
	assert.deepEqual(errors, []);
	console.log("Workspace navigation and responsive layouts passed");
} finally {
	await browser.close();
}
