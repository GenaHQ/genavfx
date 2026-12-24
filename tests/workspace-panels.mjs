import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const page = await browser.newPage({
		offline: true,
		reducedMotion: "reduce",
	});
	const errors = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("request", (r) => {
		if (/^https?:/.test(r.url())) errors.push(r.url());
	});
	const selector = (s) => page.locator(s);
	const button = (name) => page.getByRole("button", { name, exact: true });
	async function fold(control) {
		const ids = (await control.getAttribute("aria-controls")).split(" ");
		for (const open of [false, true]) {
			await control.click();
			assert.equal(await control.getAttribute("aria-expanded"), String(open));
			for (const id of ids)
				assert.equal(await selector(`#${id}`).isVisible(), open, id);
		}
	}
	for (const width of [1366, 320]) {
		await page.setViewportSize({ width, height: 820 });
		for (const tab of ["Lab", "VFX", "Combat", "Scenes", "Survival"]) {
			const path =
				tab === "Combat"
					? "../examples/three-combat/dist/GenaVFX-Combat.html"
					: "../apps/studio/dist/GenaVFX" +
						(tab === "VFX" ? "" : `-${tab}`) +
						".html";
			await page.goto(new URL(path, import.meta.url).href);
			if (tab === "Lab") {
				for (const name of ["Layers", "Properties", "Timeline"])
					await fold(button(name));
			} else if (tab === "VFX") {
				const effects = page.getByTitle("Effects", { exact: true });
				if ((await effects.getAttribute("aria-expanded")) === "false")
					await effects.click();
				await page.getByLabel("Search effects").fill("ice");
				await page.getByTitle("Hide effects").click();
				await effects.click();
				assert.equal(
					await page.getByLabel("Search effects").inputValue(),
					"ice",
				);
				await page.getByTitle("Tune", { exact: true }).click();
				await selector(".stats summary").click();
				assert(await selector("#heapBytes").isVisible());
				await page.getByTitle("Hide inspector").click();
				assert(!(await selector("#tuning-panel").isVisible()));
			} else if (tab === "Combat") {
				await selector("#attacks button").first().waitFor();
				await fold(selector("#tools-toggle"));
				await selector("#plans").click();
				await selector("#blue-hero").selectOption("3");
				await fold(selector("#tools-toggle"));
				assert.equal(await selector("#blue-hero").inputValue(), "3");
			} else if (tab === "Scenes") {
				await page.getByLabel("Scene theme").selectOption("Time Fracture");
				const count = await selector(".scene-card").count();
				assert(count > 0 && count < 8);
				await button("Close scene library").click();
				await fold(selector('[aria-controls="scene-grade scene-view"]'));
			} else {
				const hero = selector(".sv-heroes button").last();
				await hero.click();
				const toggle = selector(".sv-selection summary");
				await toggle.click();
				assert(!(await hero.isVisible()));
				await toggle.click();
				assert.equal(await hero.getAttribute("aria-pressed"), "true");
			}
			assert(
				await page.evaluate(
					() => document.documentElement.scrollWidth <= innerWidth,
				),
				tab,
			);
			console.log(tab, width);
		}
	}
	assert.deepEqual(errors, []);
} finally {
	await browser.close();
}
