// Plays particle effects from the library of the Studio, as part of browser.mjs.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

export async function verifyParticleEffects(page) {
	const click = (title) => page.locator(`button[title="${title}"]`).click();
	const choose = (id) => page.locator(`.library [data-effect="${id}"]`).click();
	const picture = () =>
		page
			.locator("canvas")
			.first()
			.evaluate((c) => c.toDataURL());
	const count = (id) =>
		page.evaluate((i) => Number(document.getElementById(i).textContent), id);
	const scrub = (time) =>
		page.getByLabel("Timeline").evaluate((track, value) => {
			track.value = value;
			track.dispatchEvent(new Event("input", { bubbles: true }));
		}, time);

	await page.getByLabel("Category").selectOption("ink");
	assert.equal(await page.locator(".library button").count(), 4);
	await page.getByLabel("Category").selectOption("");
	await page.getByLabel("Search effects").fill("fireflies");
	assert.equal(await page.locator(".library button").count(), 1);
	await page.getByLabel("Search effects").fill("");

	await choose("energy-burst");
	assert.match(
		await page.locator(".catalog-info").innerText(),
		/energy burst\s+energy · one-shot/i,
	);
	assert(await page.getByTitle("Loop", { exact: true }).isDisabled());
	// The effect ends by itself and leaves an empty picture.
	await page.getByTitle("Play", { exact: true }).waitFor();
	const empty = await picture();
	await scrub(0.2);
	const early = await picture();
	assert.notEqual(early, empty);
	await scrub(0.4);
	assert.notEqual(await picture(), early);
	await scrub(0.2);
	assert.equal(await picture(), early, "scrubbing back gives the same picture");

	await click("Tune");
	assert.equal(
		await page.getByRole("heading", { name: "Properties" }).count(),
		0,
	);
	await page.getByText("Add instance", { exact: false }).first().click();
	await page.waitForFunction(
		() => document.getElementById("instances").textContent === "2",
	);
	assert((await count("particles")) > 0);
	await click("Stop");
	await page.waitForFunction(
		() => document.getElementById("particles").textContent === "0",
	);
	await page.getByText("Remove instance", { exact: false }).first().click();
	await click("Hide inspector");

	const result = page.waitForEvent("download");
	await click("Export JSON");
	const file = await result;
	assert.equal(file.suggestedFilename(), "energy-burst.particles.json");
	const document = JSON.parse(await readFile(await file.path(), "utf8"));
	document.id = "my-burst";
	document.name = "My Burst";
	await page.locator("input[type=file]").setInputFiles({
		name: "my-burst.particles.json",
		mimeType: "application/json",
		buffer: Buffer.from(JSON.stringify(document)),
	});
	const name = page.locator(".catalog-info", { hasText: "My Burst" });
	await name.waitFor();
	await page.getByLabel("Seed", { exact: true }).fill("42");
	await page.keyboard.press("Tab");
	await page.reload();
	await name.waitFor();
	assert.equal(
		await page.getByLabel("Seed", { exact: true }).inputValue(),
		"42",
	);
}
