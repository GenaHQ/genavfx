import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { PNG } from "pngjs";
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
	page.setDefaultTimeout(patient(12000));
	const errors = [];
	page.on("console", (m) => {
		if (m.type() === "error") {
			console.error(m.text());
			errors.push(m.text());
		}
	});
	page.on("pageerror", (e) => {
		console.error(e);
		errors.push(String(e));
	});
	await mkdir("test-results/combat", { recursive: true });
	await page.goto(
		new URL("../apps/studio/dist/GenaVFX-Combat.html", import.meta.url).href,
	);
	await page.waitForFunction(
		() =>
			document.querySelector("#phase")?.textContent ||
			document.querySelector("#notice")?.hidden === false,
	);
	const noError = async () =>
		assert.equal(
			await page.locator("#notice").isVisible(),
			false,
			await page.locator("#notice").innerText(),
		);
	await noError();
	const seek = async (t) =>
		page.locator("#time").evaluate((el, t) => {
			el.value = t;
			el.dispatchEvent(new Event("input", { bubbles: true }));
		}, t);
	const mode = page.locator("#cinema");
	assert.equal(await mode.innerText(), "Side");
	const buttons = page.locator("#attacks button");
	const ultimates = [
		"Heaven's Judgment",
		"Black Hole",
		"Thunder Dragon",
		"Time Fracture",
		"Crimson Moon",
		"Ice Prison",
		"Dimensional Rift",
		"Phoenix Rebirth",
		"Solar Nova",
		"Tidal Serpent",
		"Gravity Lance",
		"Jade Cyclone",
		"Starfall",
		"Aurora Prism",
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
	];
	assert.equal(await buttons.count(), 59);
	assert.equal(
		await page.locator("#attacks h2").textContent(),
		"Ultimate Skills",
	);
	assert.deepEqual(
		await page.locator("#attacks h2 ~ button").allTextContents(),
		ultimates,
	);
	for (let i = 0; i < 59; i++) {
		await buttons.nth(i).click();
		await seek(1.25);
		const frame = async () =>
			PNG.sync.read(
				await page.locator("canvas").screenshot({ animations: "disabled" }),
			).data;
		const charging = await frame();
		await seek(1.84);
		const travel = await frame();
		let changed = 0;
		for (let j = 0; j < travel.length; j += 4)
			if (Math.abs(travel[j] - charging[j]) > 40) changed++;
		assert(changed > 1000);
		const name = await buttons.nth(i).innerText();
		await page.screenshot({ path: `test-results/combat/${name}.png` });
		await mode.click();
		assert.equal(await mode.innerText(), "Cinema");
		const cinema = await frame();
		assert(!travel.equals(cinema));
		await seek(0.94);
		const windup = await frame();
		assert(!cinema.equals(windup));
		if (i === 2) {
			await seek(1.083);
			const low = await frame();
			let highlights = 0;
			// Restrict to the arena, excluding the overlaid inspector and playback controls.
			for (let y = 110; y < 750; y++)
				for (let x = 20; x < 1100; x++) {
					const k = (y * 1440 + x) * 4;
					if (low[k] > 120 && low[k + 1] > 80) highlights++;
				}
			assert(highlights > 1500, "Hammer must clear the rail");
		}
		await seek(1.84);
		// Compare rendered frames using the same RGB budget as the 360° orbit check.
		const replay = await frame();
		let error = 0;
		for (let j = 0; j < replay.length; j++)
			error += Math.abs(replay[j] - cinema[j]);
		console.log(name, "seek RGB delta", error);
		assert(error < 50000, `${name} must reproduce the shot on seek`);
		await page.screenshot({ path: `test-results/combat/cinema-${name}.png` });
		await seek(2.09);
		assert.equal(
			await page.locator("#markers span:visible").first().innerText(),
			"✕ HIT",
		);
		await page.locator("#shield").check();
		const melee =
			i < 3 ||
			(i >= 6 && i < 10) ||
			["Time Fracture", "Crimson Moon"].includes(name);
		await seek(melee ? 2.06 : 1.96);
		assert.equal(
			await page.locator("#markers span:visible").first().innerText(),
			"◇ BLOCK",
		);
		if (i === 3)
			await page.screenshot({ path: "test-results/combat/shield.png" });
		await mode.click();
		await page.locator("#shield").uncheck();
		console.log(name, "hit and block");
	}
	await buttons.nth(2).click();
	const elements = page.locator("#elements");
	for (const [pair, reaction] of [
		["Fire + Ice", "Steam"],
		["Water + Lightning", "Chain Lightning"],
		["Wind + Fire", "Fire Tornado"],
		["Ice + Hammer", "Ice Shatter"],
		["Dark + Light", "Eclipse"],
		["Earth + Fire", "Magma"],
	]) {
		await elements.selectOption(pair);
		await seek(6.15);
		assert.equal(
			await page.locator("#markers span").first().innerText(),
			reaction,
		);
	}
	await page.locator("#shield").check();
	await seek(6.1);
	assert.equal(
		await page.locator("#markers span").first().innerText(),
		"◇ BLOCK",
	);
	await page.locator("#shield").uncheck();
	await page.locator("#combo button").nth(1).click();
	await seek(1.45 + 1.15 + 1.05 + 1.2);
	assert.equal(
		await page.locator("#markers span").first().innerText(),
		"Magma",
	);
	await page.locator("#combo button").first().click();
	await elements.selectOption("");
	assert.equal(await page.locator("#time").getAttribute("max"), "4");
	await buttons.nth(5).click();
	await page.locator("#count").selectOption("3");
	await seek(2.15);
	await verifyOrbit(page, "combat");
	await mode.click();
	await page.screenshot({ path: "test-results/combat/cinema-area.png" });
	await verifyOrbit(page, "combat-cinema");
	await mode.click();
	assert.equal(await page.locator("#markers span:visible").count(), 3);
	await page.screenshot({ path: "test-results/combat/area.png" });
	await seek(1.7);
	await page.evaluate(() => {
		window.hits = [];
		document.addEventListener("impact", (e) => {
			window.hits.push(e.detail);
			// Pause here: a slow machine would play on before the test could do it.
			if (window.hits.length === 3) document.querySelector("#play").click();
		});
	});
	await page.locator("#speed").selectOption("2");
	await page.locator("#play").click();
	await page.waitForFunction(() => window.hits.length >= 3);
	assert.deepEqual(
		await page.evaluate(() => window.hits.map((h) => h.target)),
		[0, 1, 2],
	);
	await page.locator("#origin").selectOption("hand");
	await page.locator("#offsets input").first().fill("0.2");
	await page.keyboard.press("Tab");
	for (const option of await page.locator("#weapon option").allTextContents())
		await page.locator("#weapon").selectOption(option);
	const positions = Buffer.from(
		new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer,
	);
	const model = JSON.stringify({
		asset: { version: "2.0" },
		scene: 0,
		scenes: [{ nodes: [0] }],
		nodes: [{ mesh: 0 }],
		meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
		buffers: [
			{
				uri:
					"data:application/octet-stream;base64," +
					positions.toString("base64"),
				byteLength: 36,
			},
		],
		bufferViews: [{ buffer: 0, byteLength: 36 }],
		accessors: [
			{
				bufferView: 0,
				componentType: 5126,
				count: 3,
				type: "VEC3",
				min: [0, 0, 0],
				max: [1, 1, 0],
			},
		],
	});
	const json = Buffer.from(model.padEnd(Math.ceil(model.length / 4) * 4));
	const header = Buffer.from(
		new Uint32Array([0x46546c67, 2, json.length + 20, json.length, 0x4e4f534a])
			.buffer,
	);
	for (const [name, buffer] of [
		["target.gltf", json],
		["target.glb", Buffer.concat([header, json])],
	]) {
		await page
			.locator("#model")
			.setInputFiles({ name, buffer, mimeType: "application/octet-stream" });
		await page.locator("#reset").waitFor();
		if (name === "target.gltf") {
			const external = JSON.parse(model);
			external.buffers[0].uri = "external.bin";
			await page.locator("#model").setInputFiles({
				name,
				buffer: Buffer.from(JSON.stringify(external)),
				mimeType: "application/octet-stream",
			});
			await page.locator("#notice").waitFor();
			assert.match(await page.locator("#notice").innerText(), /self-contained/);
		}
		await page.locator("#reset").click();
	}
	await noError();
	assert.deepEqual(errors, []);
} finally {
	await browser.close();
}
