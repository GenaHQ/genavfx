// Drive the temporal track in Chrome. The development server serves the page, so this also checks the local watch
// mode. First the effects alone, with a renderer of their own: crossings, shifts, materials and disposal. Then the
// page: playback, reverse, seek, branches and settings. With --benchmark it prints measurements instead.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { createServer } from "vite";
import { patient } from "./ci-timeout.mjs";
import { probe } from "./visual/temporal-probe.mjs";

const output = "test-results/temporal";
const port = 4296;
const address = `http://127.0.0.1:${port}`;
await mkdir(output, { recursive: true });
const server = await createServer({
	root: "examples/three-temporal",
	server: { host: "127.0.0.1", port, strictPort: true },
	logLevel: "warn",
});
await server.listen();
const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: [
		"--enable-unsafe-swiftshader",
		"--enable-precise-memory-info",
		"--js-flags=--expose-gc",
	],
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
async function open() {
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
	// The development server compiles every module on the first request of a run, which
	// takes far longer on a busy machine than anything the page does afterwards.
	await page.goto(address, { timeout: patient(60000) });
	await page
		.locator('#cues i[data-cue="dash"]')
		.first()
		.waitFor({ state: "attached" });
	return { page, errors };
}

async function verifyEffects() {
	const { page, errors } = await open();
	const { checks, pictures } = await page.evaluate(probe);
	for (const [name, url] of Object.entries(pictures))
		await writeFile(
			`${output}/${name}.png`,
			Buffer.from(url.split(",")[1], "base64"),
		);
	for (const { name, pass, seen } of checks)
		console.log(`${pass ? "ok  " : "FAIL"} ${name}: ${seen}`);
	assert(checks.length > 20);
	assert.deepEqual(
		checks.filter(({ pass }) => !pass),
		[],
	);
	assert.deepEqual(errors, []);
	await page.close();
}

async function verifyPage() {
	const { page, errors } = await open();
	const stat = async (name) =>
		Number(await page.locator(`[data-stat="${name}"]`).textContent());
	const until = async (name, test) => {
		const deadline = Date.now() + patient(15000);
		let seen = await stat(name);
		while (!test(seen)) {
			assert(Date.now() < deadline, `${name} stayed at ${seen}`);
			await page.waitForTimeout(50);
			seen = await stat(name);
		}
	};
	const settle = () => page.waitForTimeout(500);
	const shot = async (name) =>
		PNG.sync.read(
			await page.locator("canvas").screenshot({
				path: name && `${output}/${name}.png`,
				// The numbers of the panels change by themselves.
				style: "header, aside, #controls { visibility: hidden !important; }",
			}),
		).data;
	const seek = async (tick) => {
		await page.locator("#seek").fill(String(tick));
		await settle();
	};
	const clock = async () =>
		Number.parseFloat(await page.locator("#clock").textContent());
	const mark = async (type, index = 0) =>
		Math.round(
			(Number.parseFloat(
				await page
					.locator(`#cues [data-cue="${type}"]`)
					.nth(index)
					.evaluate((e) => e.style.left),
			) *
				1440) /
				100,
		);
	await page.locator("aside summary").nth(1).click();

	// The page plays, and the same tick gives the same counts after going elsewhere.
	await page.waitForTimeout(1200);
	assert((await clock()) > 0.5);
	const portal = await mark("portal");
	const dash = await mark("dash");
	for (const [name, tick] of [
		["run", 300],
		["dash", dash + 14],
		["portal-closed", portal - 85],
		["portal-crossing", portal + 8],
		["outfit", portal + 26],
		["second-era", portal + 160],
	]) {
		await seek(tick);
		await shot(name);
	}
	await seek(dash + 14);
	const before = await shot();
	const counts = [await stat("instances"), await stat("particles")];
	assert(counts[0] > 100 && counts[1] > 0, String(counts));
	await seek(900);
	await seek(dash + 14);
	assert.deepEqual([await stat("instances"), await stat("particles")], counts);
	assert(
		changed(before, await shot()) < 20,
		`${changed(before, await shot())} pixels after a seek`,
	);

	// Cross a portal forward and backward.
	const branches = await stat("branch");
	for (let i = 0; i < 4; i++) {
		await seek(portal - 20);
		await page.click("#play");
		await page.waitForTimeout(700);
		assert((await clock()) * 60 > portal);
		await page.click("#reverse");
		await page.waitForTimeout(500);
		if (i === 0) await shot("rewind");
		await page.click("#play");
	}
	assert.equal(await stat("effect errors"), 0);
	assert.equal((await stat("sweeping")) <= 1, true);
	await seek(portal - 60);
	assert.equal(await stat("sweeping"), 0);
	// Going on after a rewind is a new branch.
	await page.click("#play");
	await page.click("#reverse");
	await page.waitForTimeout(300);
	await page.click("#reverse");
	await until("branch", (n) => n > branches);

	// Shift the origin while everything plays, and while it stands still.
	await page.click("#play");
	await settle();
	const still = await shot();
	const shifts = await stat("shifts");
	await page.click("#shift");
	await settle();
	assert.equal(await stat("shifts"), shifts + 1);
	const moved = changed(still, await shot());
	assert(moved < 400, `${moved} pixels changed with the origin`);
	await page.click("#play");
	for (let i = 0; i < 5; i++) {
		await page.click("#shift");
		await page.waitForTimeout(120);
	}

	// Without the vehicle the effects on it are gone, and nothing fails.
	await page.uncheck("#body");
	await settle();
	await page.click("#reverse");
	await settle();
	await page.click("#reverse");
	await settle();
	assert.equal(await stat("effect errors"), 0);
	await page.check("#body");

	// Settings
	await page.click("#play");
	await seek(320);
	const high = await stat("instances");
	const calls = await stat("effect calls");
	assert(calls <= 12, `${calls} draw calls`);
	await page.selectOption("#quality", "low");
	await until("instances", (n) => n > 0 && n < high * 0.6);
	assert((await stat("draw calls")) < 40);
	await shot("low-quality");
	await page.check("#reduced");
	await settle();
	await shot("reduced-motion");
	await page.selectOption("#quality", "off");
	await until("instances", (n) => n === 0);
	assert.equal(await stat("particles"), 0);
	await shot("effects-off");
	await page.selectOption("#quality", "high");
	await page.uncheck("#reduced");
	await page.locator("#rate").fill("24");
	await page.locator("#rate").dispatchEvent("change");
	await page.locator("#trail").fill("0");
	await settle();

	// Loading and unloading keeps nothing on the GPU.
	const memory = async () => {
		await settle();
		return [
			await stat("geometries"),
			await stat("textures"),
			await stat("programs"),
		];
	};
	await page.uncheck("#loaded");
	const bare = await memory();
	for (let i = 0; i < 4; i++) {
		await page.check("#loaded");
		const full = await memory();
		assert(full[0] > bare[0] + 5);
		await page.uncheck("#loaded");
		assert.deepEqual(await memory(), bare, `round ${i}`);
	}
	console.log(`resources without effects: ${bare}`);
	await page.check("#loaded");

	// Usage follows the settings and can be copied.
	await page.locator("#usage summary").click();
	await page.fill("#seed", "42");
	await page.locator("#seed").dispatchEvent("change");
	for (const name of await page.locator("#snippet option").allTextContents()) {
		await page.selectOption("#snippet", name);
		const text = await page.locator("#example").inputValue();
		assert.match(text, /from "@genavfx\/(core|three\/temporal)"/);
	}
	await page.selectOption("#snippet", "portal");
	assert.match(await page.locator("#example").inputValue(), /seed: 42/);
	await page.click("#copy");
	await page.getByText("Copied", { exact: true }).waitFor();

	// Phone width
	await page.setViewportSize({ width: 390, height: 844 });
	await settle();
	const outside = await page.evaluate(() =>
		[...document.querySelectorAll("button, input, select, textarea, p, dl")]
			.filter((e) => e.checkVisibility())
			.filter((e) => {
				const { left, right } = e.getBoundingClientRect();
				return left < -0.5 || right > innerWidth + 0.5;
			})
			.map((e) => e.id || e.textContent),
	);
	assert.deepEqual(outside, []);
	await page.screenshot({ path: `${output}/phone.png` });
	assert.deepEqual(errors, []);
	await page.evaluate(() => dispatchEvent(new Event("pagehide")));
	await page.waitForTimeout(300);
	assert.deepEqual(errors, [], "cleanup");
	await page.close();
}

try {
	if (process.argv.includes("--benchmark")) {
		const { benchmark } = await import("./visual/temporal-benchmark.mjs");
		await benchmark(browser, address);
	} else {
		await verifyEffects();
		await verifyPage();
		console.log("temporal track passed");
	}
} finally {
	await browser.close();
	await server.close();
}
