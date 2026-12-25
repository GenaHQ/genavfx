// Plays the sculpted ultimates from the library of the Studio, as part of browser.mjs.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { PNG } from "pngjs";

const scrub = (page, time) =>
	page.getByLabel("Timeline").evaluate((track, value) => {
		track.value = value;
		track.dispatchEvent(new Event("input", { bubbles: true }));
	}, time);
const picture = (page) =>
	page
		.locator("canvas")
		.first()
		.evaluate((c) => c.toDataURL().split(",")[1]);
const choose = (page, id) =>
	page.locator(`.library [data-effect="${id}"]`).click();

/** A graphics card rounds a few hundred pixels differently in every draw, even for
 * identical commands. The software rasterizer allows an exact comparison. */
async function verifyScrubbing(url, ids) {
	const browser = await chromium.launch({
		channel: process.env.CI ? undefined : "chrome",
		args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
	});
	try {
		const page = await browser.newPage({
			viewport: { width: 1000, height: 760 },
		});
		await page.goto(url);
		for (const id of ids) {
			await choose(page, id);
			await scrub(page, 1);
			const early = await picture(page);
			await scrub(page, 1.7);
			assert.notEqual(await picture(page), early, `${id} does not move`);
			await scrub(page, 1);
			assert(
				(await picture(page)) === early,
				`${id} differs after scrubbing back`,
			);
		}
	} finally {
		await browser.close();
	}
}

export async function verifySummons(page) {
	const button = (title) => page.locator(`button[title="${title}"]`);

	const lit = (png) => {
		const { data } = PNG.sync.read(Buffer.from(png, "base64"));
		let count = 0;
		for (let i = 0; i < data.length; i += 4)
			if (data[i + 3] > 200 && Math.max(data[i], data[i + 1], data[i + 2]) > 60)
				count++;
		return count;
	};

	await page.getByLabel("Category").selectOption("summon");
	const ids = await page
		.locator(".library button")
		.evaluateAll((all) => all.map((b) => b.dataset.effect));
	assert.equal(ids.length, 33);
	const pictures = new Set();
	for (const id of ids) {
		await choose(page, id);
		await scrub(page, 1.5);
		const png = await picture(page);
		const count = lit(png);
		console.log(id, count);
		assert(count > 2000, `${id} is hard to see`);
		pictures.add(png);
	}
	assert.equal(pictures.size, 33);
	// The palms share one dragon, so three of them stand for all.
	await verifyScrubbing(
		page.url(),
		ids.filter((id, i) => !/-palm$/.test(id) || i % 6 === 0),
	);

	await choose(page, "white-tiger");
	assert.match(
		await page.locator(".frame-title").innerText(),
		/white tiger\s+summon · one-shot/i,
	);

	// A form drawn by code has no document, seed or parameters.
	for (const title of ["Export JSON", "Randomize seed"])
		assert(await button(title).isDisabled(), title);
	assert(await page.getByLabel("Seed", { exact: true }).isDisabled());
	await button("Tune").click();
	assert.equal(
		await page.getByRole("heading", { name: "Properties" }).count(),
		0,
	);
	assert(
		await page
			.locator(".inspector button", { hasText: "instance" })
			.isDisabled(),
	);
	await page.waitForFunction(
		() => document.getElementById("instances").textContent === "1",
	);
	await button("Stop").click();
	await page.waitForFunction(
		() => document.getElementById("instances").textContent === "0",
	);
	assert.equal(lit(await picture(page)), 0);
	await button("Hide inspector").click();

	await button("Loop").click();
	const looping = page.locator(".frame-title", {
		hasText: /white tiger.*loop/i,
	});
	await looping.waitFor();
	await page.reload();
	await looping.waitFor();
	await page.getByLabel("Category").selectOption("");
}
