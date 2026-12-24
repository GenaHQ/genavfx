// Drive the built mechanical bench in Chrome: every effect must show, and the settings, playback, seek, search,
// document and usage controls must work, also on a phone. With --benchmark it prints counters instead.
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { preview } from "vite";
import { patient } from "./ci-timeout.mjs";

const output = "test-results/mechanical";
const address = "http://127.0.0.1:4294";
await mkdir(output, { recursive: true });
const server = await preview({
	root: "examples/three-mechanical",
	preview: { host: "127.0.0.1", port: 4294, strictPort: true },
});
const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: ["--enable-unsafe-swiftshader"],
});

const changed = (a, b) => {
	let count = 0;
	for (let i = 0; i < a.length; i += 4)
		if (
			Math.abs(a[i] - b[i]) +
				Math.abs(a[i + 1] - b[i + 1]) +
				Math.abs(a[i + 2] - b[i + 2]) >
			18
		)
			count++;
	return count;
};
function helpers(page) {
	const stat = async (name) =>
		Number(await page.locator(`[data-stat="${name}"]`).textContent());
	return {
		stat,
		until: async (name, test) => {
			const deadline = Date.now() + patient(15000);
			let seen = await stat(name);
			while (!test(seen)) {
				assert(Date.now() < deadline, `${name} stayed at ${seen}`);
				await page.waitForTimeout(50);
				seen = await stat(name);
			}
		},
		set: async (key, value) => {
			const field = page.locator(`[data-setting="${key}"]`);
			if (typeof value === "boolean") await field.setChecked(value);
			else await field.fill(String(value));
		},
	};
}

async function benchmark() {
	const page = await browser.newPage({
		viewport: { width: 1280, height: 760 },
	});
	const { stat, set } = helpers(page);
	await page.goto(address);
	await page.locator("#list button").first().waitFor();
	const gpu = await page.evaluate(() => {
		const gl = document.createElement("canvas").getContext("webgl2");
		const info = gl.getExtension("WEBGL_debug_renderer_info");
		return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
	});
	console.log(`Chrome ${browser.version()}, ${gpu}, 1280 × 760\n`);
	console.log(
		"| Scenario | Frame ms, median | Frame ms, highest | FPS, median | Most particles | Most draw calls | Most handles | Most line vertices |",
	);
	console.log("|---|---|---|---|---|---|---|---|");
	for (const [label, effect, settings] of [
		["Bench without effects", "airflow", { on: false }],
		["1 impact", "impact", { copies: 1, impulse: 8 }],
		["10 impacts at once", "impact", { copies: 10, impulse: 8 }],
		["50 impacts at once", "impact", { copies: 50, impulse: 8 }],
		["1 path pulse", "pulse", { copies: 1 }],
		["20 path pulses", "pulse", { copies: 20, duration: 4 }],
	]) {
		await page.click(`[data-effect="${effect}"]`);
		for (const [key, value] of Object.entries(settings)) await set(key, value);
		await page.waitForTimeout(1500);
		const names = [
			"frame ms",
			"fps",
			"particles",
			"draw calls",
			"handles",
			"line vertices",
		];
		const seen = names.map(() => []);
		for (let i = 0; i < 40; i++) {
			for (const [k, name] of names.entries()) seen[k].push(await stat(name));
			await page.waitForTimeout(130);
		}
		for (const list of seen) list.sort((a, b) => a - b);
		const [ms, fps, particles, calls, handles, vertices] = seen;
		console.log(
			`| ${label} | ${ms[20]} | ${ms.at(-1)} | ${fps[20]} | ${particles.at(-1)} | ${calls.at(-1)} | ${handles.at(-1)} | ${vertices.at(-1)} |`,
		);
	}
}

async function verify() {
	const page = await browser.newPage({
		viewport: { width: 1280, height: 760 },
		permissions: ["clipboard-read", "clipboard-write"],
	});
	page.setDefaultTimeout(patient(12000));
	const errors = [];
	page.on("pageerror", (e) => errors.push(String(e)));
	page.on("console", (m) => {
		if (["error", "warning"].includes(m.type())) errors.push(m.text());
	});
	const { stat, until, set } = helpers(page);
	const clip = { x: 240, y: 10, width: 700, height: 610 };
	const shot = async (name) =>
		PNG.sync.read(
			await page.screenshot({
				clip,
				path: name && `${output}/${name}.png`,
			}),
		).data;
	const choose = async (id) => {
		await page.click(`[data-effect="${id}"]`);
		// The counters refresh four times a second.
		await page.waitForTimeout(300);
	};
	const tab = (name) => page.getByRole("tab", { name }).click();
	const message = page.locator("#message");
	const editor = page.locator("#json");
	const example = page.locator("#example");
	await page.goto(address);
	await page.locator("#list button").first().waitFor();

	// Every effect draws something of its own: hide the effects of a paused frame and compare.
	const ids = await page
		.locator("[data-effect]")
		.evaluateAll((list) => list.map((button) => button.dataset.effect));
	assert.deepEqual(ids, [
		"sequence",
		"impact",
		"spring",
		"bell",
		"goal",
		"pulse",
		"split",
		"airflow",
		"magnet",
		"beam",
		"splash",
		"wake",
		"trail",
	]);
	// Slow motion, so that a capture meets the short effects as well.
	await page.click('[data-speed="0.25"]');
	const slow = ["impact", "spring", "bell", "goal", "splash"];
	for (const id of ids.slice(1)) {
		await page.click(`[data-speed="${slow.includes(id) ? 0.25 : 1}"]`);
		await choose(id);
		// A capture soon after the event, or once a lasting effect has built up.
		const once = ["impact", "bell", "goal", "splash"].includes(id);
		if (once) await page.click("#trigger");
		await page.waitForTimeout(
			{ goal: 1100, bell: 1400, wake: 1700 }[id] ?? (once ? 350 : 900),
		);
		await shot(id);
		if (id === "trail") {
			// The stage draws it, so it shows as one more draw call.
			await set("speed", 0);
			await page.waitForTimeout(1200);
			const still = await stat("draw calls");
			await set("speed", 6);
			await until("draw calls", (n) => n === still + 1);
		} else {
			const deadline = Date.now() + patient(15000);
			while (!((await stat("particles")) || (await stat("line vertices")))) {
				assert(Date.now() < deadline, `${id} shows nothing`);
				await page.waitForTimeout(50);
			}
		}
		console.log(
			id,
			`${await stat("particles")} particles, ${await stat("line vertices")} line vertices, ${await stat("draw calls")} draw calls`,
		);
	}
	await page.click('[data-speed="0.25"]');
	for (const material of ["metal", "rubber"]) {
		await choose("impact");
		await page.selectOption('[data-setting="material"]', material);
		await page.click("#trigger");
		await page.waitForTimeout(300);
		await shot(`impact-${material}`);
	}

	await choose("spring");
	await until("particles", (n) => n > 0);
	await page.waitForTimeout(150);
	await shot("spring-release");
	await page.click('[data-speed="1"]');

	// Strength and simultaneous impacts
	await choose("impact");
	await set("impulse", 0);
	await until("particles", (n) => n === 0);
	await page.waitForTimeout(1500);
	assert.equal(await stat("particles"), 0, "a touch shows nothing");
	await set("impulse", 9);
	await set("copies", 50);
	await until("particles", (n) => n > 300);
	await shot("impact-fifty");
	assert((await stat("draw calls")) < 24);

	// Scrubbing a pulse moves it although the page is paused.
	await choose("pulse");
	await set("run", false);
	await page.click("#pause");
	assert.equal(await page.locator("#pause").textContent(), "Resume");
	const places = [];
	for (const progress of [0.1, 0.5, 0.9]) {
		await set("progress", progress);
		await page.waitForTimeout(200);
		places.push(await shot(`pulse-${progress}`));
	}
	assert(changed(places[0], places[1]) > 60);
	assert(changed(places[1], places[2]) > 60);
	await page.waitForTimeout(300);
	assert.equal(changed(places[2], await shot()), 0, "pause holds the picture");
	await page.click("#pause");

	// Magnet ends and switching off
	await choose("magnet");
	await set("sway", false);
	await page.waitForTimeout(500);
	const near = await shot();
	await set("bx", 0.3);
	await set("by", 2.2);
	await page.waitForTimeout(200);
	assert(changed(near, await shot("magnet-moved")) > 400);
	await set("on", false);
	await until("line vertices", (n) => n === 0);

	// Air stays off, and comes back
	await choose("airflow");
	await set("on", false);
	await until("line vertices", (n) => n === 0);
	await set("on", true);
	await until("line vertices", (n) => n > 0);

	// Quality changes the lines and the budget, but not the time.
	const high = await stat("line vertices");
	await page.selectOption("#quality", "low");
	await until("line vertices", (n) => n > 0 && n < high);
	await tab("Usage");
	assert.match(await example.inputValue(), /setBudget\(0\.4, 1500\)/);
	assert.match(await example.inputValue(), /quality: "low"/);
	await page.selectOption("#quality", "high");

	// Search
	await page.fill("#search", "water");
	assert.equal(await page.locator("#list button").count(), 2);
	await page.fill("#search", "");
	assert.equal(await page.locator("#list button").count(), ids.length);

	// Usage follows the settings and can be copied.
	await choose("impact");
	await tab("Settings");
	await page.selectOption('[data-setting="material"]', "metal");
	await page.fill("#seed", "42");
	await tab("Usage");
	assert.match(await example.inputValue(), /impactResponse\("metal"/);
	assert.match(await example.inputValue(), /seed = 42/);
	await page.click("#copy");
	await page.getByText("Copied", { exact: true }).waitFor();
	assert.equal(
		(await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
			"\r\n",
			"\n",
		),
		await example.inputValue(),
	);

	// JSON: a document makes the round trip through the validator of the stage.
	await tab("JSON");
	const source = JSON.parse(await editor.inputValue());
	assert.equal(source.id, "snap-sparks");
	const edited = structuredClone(source);
	edited.emitters[1].burst = 60;
	await editor.fill(JSON.stringify(edited));
	await page.click("#apply");
	assert.equal(await message.textContent(), "");
	assert.deepEqual(JSON.parse(await editor.inputValue()), edited);
	await until("particles", (n) => n > 60);
	const [download] = await Promise.all([
		page.waitForEvent("download"),
		page.click("#save"),
	]);
	const file = await download.path();
	assert.deepEqual(JSON.parse(await readFile(file, "utf8")), edited);
	edited.emitters[1].burst = 9999;
	for (const [text, problem] of [
		["{ oops", /JSON/],
		[JSON.stringify(edited), /emitters\[1\]: burst must be 0–2000/],
		[JSON.stringify({ ...source, id: "other" }), /Keep that id/],
	]) {
		await editor.fill(text);
		await page.click("#apply");
		assert.match(await message.textContent(), problem);
	}
	await page.setInputFiles("#open", file);
	await page.waitForTimeout(150);
	assert.equal(await message.textContent(), "");
	await page.click("#original");
	assert.deepEqual(JSON.parse(await editor.inputValue()), source);
	await choose("pulse");
	assert(await page.locator("#apply").isDisabled());

	// Sequence: speeds, seeking and a rebuilt picture that is the same every time.
	await tab("Settings");
	await choose("sequence");
	const clock = async () =>
		Number.parseFloat(await page.locator("#clock").textContent());
	for (const speed of [0.25, 0.5, 2, 1]) {
		await page.click(`[data-speed="${speed}"]`);
		await page.click("#restart");
		// The clock shows the new run after the next frame.
		await page.waitForTimeout(100);
		const [from, start] = [await clock(), Date.now()];
		await page.waitForTimeout(1000);
		const pace = (await clock()) - from;
		const expected = ((Date.now() - start) / 1000) * speed;
		console.log(
			`${speed}× advanced ${pace.toFixed(2)} s, expected ${expected.toFixed(2)} s`,
		);
		if (!process.env.CI)
			assert(Math.abs(pace - expected) < 0.25 * speed + 0.1, `speed ${speed}`);
	}
	const seek = async (time) => {
		await page.locator("#seek").fill(String(time));
		await page.waitForTimeout(400);
		return shot(`sequence-${time}`);
	};
	const first = await seek(3.75);
	assert.equal(await page.locator("#pause").textContent(), "Resume");
	const counts = [await stat("particles"), await stat("handles")];
	assert(counts[0] > 0);
	for (const time of [0.7, 1.6, 2.2, 3.1, 5.6, 7.8]) await seek(time);
	const second = await seek(3.75);
	assert.deepEqual([await stat("particles"), await stat("handles")], counts);
	// The blades of the fan turn on, everything else is the same.
	assert(changed(first, second) < 1500, `${changed(first, second)} pixels`);
	await page.click("#pause");
	await page.waitForTimeout(300);
	assert((await clock()) > 3.8);
	await page.screenshot({ path: `${output}/page.png` });

	// Phone width
	await page.setViewportSize({ width: 390, height: 844 });
	for (const [id, name] of [
		["sequence", "Settings"],
		["impact", "Settings"],
		["impact", "JSON"],
		["impact", "Usage"],
	]) {
		await choose(id);
		await tab(name);
		await page.waitForTimeout(300);
		const outside = await page.evaluate(() =>
			[...document.querySelectorAll("button, input, select, textarea, p, dl")]
				.filter((e) => e.checkVisibility() && !e.closest("#list"))
				.filter((e) => {
					const { left, right } = e.getBoundingClientRect();
					return left < -0.5 || right > innerWidth + 0.5;
				})
				.map((e) => e.id || e.textContent),
		);
		assert.deepEqual(outside, [], `${name} controls outside the page`);
		await page.screenshot({
			path: `${output}/phone-${id}-${name.toLowerCase()}.png`,
		});
	}

	assert.deepEqual(errors, []);
	await page.evaluate(() => dispatchEvent(new Event("pagehide")));
	await page.waitForTimeout(300);
	assert.deepEqual(errors, [], "cleanup");
	console.log("mechanical bench passed");
}

try {
	if (process.argv.includes("--benchmark")) await benchmark();
	else await verify();
} finally {
	await browser.close();
	await server.close();
}
