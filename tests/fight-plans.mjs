import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { patient } from "./ci-timeout.mjs";

const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
	p.setDefaultTimeout(patient(15000));
	const errors = [];
	p.on("pageerror", (e) => errors.push(String(e)));
	p.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text());
	});
	await mkdir("test-results/combat", { recursive: true });
	await p.goto(
		new URL("../apps/studio/dist/GenaVFX-Combat.html", import.meta.url).href,
	);
	const ready = () => p.locator("#attacks button").first().waitFor();
	await ready();
	const rows = p.locator("#sequence button");
	const seek = (t) => p.locator("#time").fill(String(t));
	const steps = [
		[0, 0, "guard"],
		[1, 3, "dodge"],
		[0, 1, "hit"],
		[1, 2, "guard"],
		[0, 4, "dodge"],
		[1, 5, "hit"],
	];
	const click = (id) => p.locator(`#${id}`).click();
	// Fight Plans opens at its top, also when the hidden tools were scrolled.
	const scrolled = (to) =>
		p.locator("#combat-tools").evaluate((el, top) => {
			if (top !== undefined) el.scrollTop = top;
			return el.scrollTop;
		}, to);
	assert.ok((await scrolled(300)) > 0);
	await click("tools-toggle");
	await click("plans");
	assert.equal(await scrolled(), 0);
	const blue = p.locator("#blue-hero"),
		red = p.locator("#red-hero");
	assert.equal(await blue.locator("option").count(), 6);
	assert.deepEqual(
		await blue.locator("option").allTextContents(),
		await red.locator("option").allTextContents(),
	);
	for (let i = 0; i < 6; ++i) {
		await blue.selectOption(String(i));
		await red.selectOption(String(i));
		assert.equal(await blue.inputValue(), String(i));
		assert.equal(await red.inputValue(), String(i));
	}
	await blue.selectOption("1");
	await click("cinema");
	for (const [i, [actor, index, response]] of steps.entries()) {
		if (i) await click("add-step");
		await p.locator("#fighter").selectOption(String(actor));
		await p.locator("#technique").selectOption({ index });
		await p.locator("#response").selectOption(response);
	}
	assert.equal(await rows.count(), 6);
	assert.equal(await rows.filter({ hasText: "Counter" }).count(), 4);
	await click("up-step");
	assert.match(await rows.nth(4).innerText(), /Solar Furnace/);
	await click("down-step");
	await rows.first().scrollIntoViewIfNeeded();
	await rows.nth(1).dragTo(rows.first(), { steps: 8 });
	assert.match(await rows.first().innerText(), /Frost Needle/);
	await click("down-step");
	assert.match(await rows.first().innerText(), /Crescent Cleave/);
	await p.locator("#approach").selectOption("Step");
	await p.locator("#plan-name").fill("Blue vs Red");
	await click("save-plan");
	await blue.selectOption("3");
	await red.selectOption("3");
	await p.locator("#plan-name").fill("Mirror");
	await click("save-plan");
	await click("remove-step");
	assert.equal(await rows.count(), 5);
	await p.reload();
	await ready();
	await click("plans");
	await p.locator("#plan-library").selectOption("Mirror");
	await click("load-plan");
	assert.equal(await blue.inputValue(), "3");
	assert.equal(await red.inputValue(), "3");
	await p.locator("#plan-library").selectOption("Blue vs Red");
	await click("load-plan");
	assert.equal(await blue.inputValue(), "1");
	assert.equal(await red.inputValue(), "5");
	await click("cinema");
	assert.equal(await rows.count(), 6);
	await rows.nth(1).click();
	assert.equal(await p.locator("#approach").inputValue(), "Step");
	assert.equal(await p.locator("#fighter").inputValue(), "1");
	await seek(1.87);
	assert.equal(await p.locator("#phase").textContent(), "Dodge");
	await rows.nth(3).click();
	await seek(4.16);
	assert.equal(await p.locator("#phase").textContent(), "Block");
	await p.screenshot({ path: "test-results/combat/fight-plans.png" });
	await p.evaluate(() => {
		window.hits = [];
		document.addEventListener("impact", (e) => {
			window.hits.push([e.detail.target, e.detail.blocked]);
			// Pause here: a slow machine would play on before the test could do it.
			if (window.hits.length === 4) document.querySelector("#play").click();
		});
	});
	await p.locator("#speed").selectOption("2");
	await click("restart");
	// A frame advances playback by at most 0.1 s, so this takes dozens of frames.
	// Runners without a GPU can need more than a second for each.
	await p.waitForFunction(() => window.hits.length >= 4, undefined, {
		timeout: 180000,
	});
	assert.deepEqual(await p.evaluate(() => window.hits), [
		[1, true],
		[1, false],
		[0, true],
		[0, false],
	]);
	const options = p.locator("#plan-library optgroup:first-of-type option");
	assert.equal(await options.count(), 62);
	assert.equal(await p.locator("#technique option").count(), 59);
	const ultimateNames = await p
		.locator('#technique optgroup[label="Ultimate Skills"] option')
		.allTextContents();
	assert.deepEqual(
		ultimateNames,
		await p.locator("#attacks h2 ~ button").allTextContents(),
	);
	assert.equal(ultimateNames.length, 47);
	const loadSample = async (key) => {
		await p.locator("#plan-library").selectOption(`sample:${key}`);
		await click("load-plan");
		assert.equal(await blue.inputValue(), "0");
		assert.equal(await red.inputValue(), "2");
		assert.equal(await p.locator("#plan-name").inputValue(), "");
	};
	const samples = await options.allTextContents();
	const scripts = samples.filter((name) => ultimateNames.includes(name));
	assert.deepEqual(scripts, [
		"Solar Nova",
		"Tidal Serpent",
		"Gravity Lance",
		"Jade Cyclone",
		"Starfall",
		"Aurora Prism",
		"Heaven's Judgment",
		"Thunder Dragon",
		"Crimson Moon",
		"Phoenix Rebirth",
		"Black Hole",
		"Imperial Dragon",
		"Vermilion Phoenix",
		"White Tiger",
		"Black Tortoise",
		"Dharma Colossus",
		"Myriad Swords",
		"Buddha Palm",
		"Kun Peng",
		"Thunder Suanni",
		"Six Realms Wheel",
		"Bell of Ages",
		"Nine-Leaf Sword",
		"Mirrored Selves",
		"Divine Willow",
		"Heavenly Tribulation",
		"Repentant Dragon Palm",
		"Soaring Dragon Palm",
		"Field Dragon Palm",
		"Wild Goose Palm",
		"Hidden Dragon Palm",
		"River Dragon Palm",
		"Coiling Dragon Palm",
		"Abyss Dragon Palm",
		"Twin Dragon Palm",
		"Tail Sweep Palm",
		"Sudden Dragon Palm",
		"Six Dragon Palm",
		"Cloud Dragon Palm",
		"Waning Dragon Palm",
		"Warring Dragon Palm",
		"Frost Dragon Palm",
		"Ram Horn Palm",
		"Quaking Dragon Palm",
	]);
	const played = new Set();
	for (const script of scripts) {
		await loadSample(script);
		assert.equal(await rows.count(), 4);
		assert.equal(await p.locator("#shots button").count(), 4);
		for (let i = 0; i < 4; i++) {
			await rows.nth(i).click();
			const skill = await p.locator("#technique").inputValue();
			if (!ultimateNames.includes(skill)) continue;
			// Selecting a row previews 61% of the beat. Contact is at 68%.
			const preview = Number(await p.locator("#time").inputValue());
			await seek(preview - 0.46);
			if (!played.has(skill))
				await p.screenshot({ path: `test-results/combat/plan-${skill}.png` });
			played.add(skill);
			await seek(preview + 0.35);
			assert.ok(await p.locator("#markers span:visible").count(), skill);
		}
	}
	assert.deepEqual(played, new Set(ultimateNames));
	await loadSample("Solar Nova");
	const opposing = p.locator("#opposing-ultimate");
	assert.equal(await opposing.inputValue(), "Black Hole");
	assert.equal(await p.locator("#response").inputValue(), "ultimate");
	await opposing.selectOption("Jade Cyclone");
	await p.locator("#fighter").selectOption("1");
	await p.locator("#plan-name").fill("Twin cast");
	await click("save-plan");
	await p.reload();
	await ready();
	await click("plans");
	await p.locator("#plan-library").selectOption("Twin cast");
	await click("load-plan");
	await click("cinema");
	assert.equal(await opposing.inputValue(), "Jade Cyclone");
	assert.equal(await p.locator("#fighter").inputValue(), "1");
	await seek(3.16);
	assert.equal(await p.locator("#phase").textContent(), "Ultimate Clash");
	assert.equal(await p.locator("#markers span:visible").count(), 1);
	await p.locator("#response").selectOption("clash");
	assert.equal(await opposing.isVisible(), false);
	await p.locator("#technique").selectOption("Whirlwind");
	assert.equal(await p.locator("#ultimate-response").isDisabled(), true);
	const legacy = samples.filter((name) => !ultimateNames.includes(name));
	const elemental = legacy.slice(0, 6),
		titles = legacy.slice(6);
	for (const [i, key] of elemental.entries()) {
		await loadSample(key);
		const n = i === 3 ? 3 : 1;
		await rows.nth(n).click();
		const t = Number(await p.locator("#time").inputValue());
		await seek(t + 0.17);
		assert.equal(await p.locator("#markers span").first().innerText(), key);
		await seek(t + 0.34);
		await p.screenshot({ path: `test-results/combat/element-${i}.png` });
		await seek(t - 0.25);
		await seek(t + 0.17);
		assert.equal(await p.locator("#markers span").first().innerText(), key);
	}
	await loadSample("Chain Lightning");
	await rows.nth(1).click();
	await p.locator("#action").selectOption("");
	const t = Number(await p.locator("#time").inputValue());
	await seek(t + 0.17);
	assert.equal(await p.locator("#markers span").first().innerText(), "✕ HIT");
	await p.locator("#element").selectOption("wind");
	await p.locator("#plan-name").fill("Wind");
	await click("save-plan");
	for (const key of titles.slice(0, 6)) {
		await loadSample(key);
		const shots = p.locator("#shots button");
		assert.equal(await shots.count(), await rows.count());
		for (let i = 0; i < (await rows.count()); i++) {
			await shots.nth(i).click();
			const t = await p.locator("#time").evaluate((el) => Number(el.value));
			await seek(t + 0.13);
			if (i === 1 || (key === "Shield Break" && i === 3))
				await p.screenshot({
					path:
						"test-results/combat/direct-" +
						key.replaceAll(" ", "-") +
						"-" +
						i +
						".png",
				});
		}
	}
	await loadSample("Perfect Parry");
	assert.equal(await p.locator("#response").inputValue(), "parry");
	assert.match(await rows.nth(1).innerText(), /Counter/);
	await p.locator("#director summary").click();
	await p.locator("#shot").selectOption("bullet");
	await p.locator("#shot-speed").selectOption("0.5");
	await p.locator("#shot-shake").fill("1.5");
	await p.locator("#shot-depth").fill("0.6");
	await p.locator("#action").selectOption("teleport");
	await p.locator("#afterimage").uncheck();
	await p.locator("#plan-name").fill("Director");
	await click("save-plan");
	await p.reload();
	await ready();
	await click("plans");
	await p.locator("#plan-library").selectOption("Wind");
	await click("load-plan");
	await rows.nth(1).click();
	assert.equal(await p.locator("#element").inputValue(), "wind");
	await p.locator("#plan-library").selectOption("Director");
	await click("load-plan");
	for (const [id, value] of Object.entries({
		shot: "bullet",
		"shot-speed": "0.5",
		"shot-shake": "1.5",
		"shot-depth": "0.6",
		action: "teleport",
		response: "parry",
	}))
		assert.equal(await p.locator(`#${id}`).inputValue(), value);
	assert.equal(await p.locator("#afterimage").isChecked(), false);
	await click("cinema");
	for (const key of titles.slice(6)) {
		await loadSample(key);
		assert.ok((await rows.count()) >= 4);
		assert.ok(await rows.filter({ hasText: key }).count());
	}
	await rows.nth(5).click();
	await seek(6.65);
	await p.screenshot({ path: "test-results/combat/vault-breaker.png" });
	await click("remove-step");
	await p.locator("#plan-name").fill("Vault Breaker");
	await click("save-plan");
	assert.equal(await rows.count(), 5);
	await loadSample("Vault Breaker");
	assert.equal(await rows.count(), 6);
	await p.locator("#plan-library").selectOption("saved:Vault Breaker");
	await click("load-plan");
	assert.equal(await rows.count(), 5);
	// A plan may even be named like the value of a bundled one.
	await p.locator("#plan-name").fill("sample:Vault Breaker");
	await click("save-plan");
	await loadSample("Vault Breaker");
	await p.locator("#plan-library").selectOption("saved:sample:Vault Breaker");
	await click("load-plan");
	assert.equal(await rows.count(), 5);
	await rows.nth(1).click();
	await p.setViewportSize({ width: 320, height: 760 });
	await click("up-step");
	assert.equal(
		await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
		true,
	);
	await click("plans");
	assert.equal(await p.locator("#time").getAttribute("max"), "4");
	assert.deepEqual(errors, []);
	console.log(
		"Mixed attacks, both fighters, reordering, persistence, camera, mobile and impact events passed",
	);
} finally {
	await browser.close();
}
