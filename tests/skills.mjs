// Drive the skill effects in Chrome. The development server serves the page, so this also checks the local watch mode.
// First every effect on every quality, repeated moments, full pools and disposal by their pixels. Then the page: its
// buttons, its clock and its settings. With --benchmark it prints measurements instead.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { createServer } from "vite";
import { patient } from "./ci-timeout.mjs";
import { benchmark } from "./visual/skills-benchmark.mjs";
import { probeAlone, probePage } from "./visual/skills-probe.mjs";

const output = "test-results/skills";
const port = 4298;
const address = `http://127.0.0.1:${port}`;
await mkdir(output, { recursive: true });
const server = await createServer({
	root: "examples/three-skills",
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

async function open(query = "") {
	const page = await browser.newPage({
		viewport: { width: 1280, height: 760 },
		permissions: ["clipboard-read", "clipboard-write"],
	});
	page.setDefaultTimeout(patient(15000));
	const errors = [];
	page.on("pageerror", (e) => errors.push(String(e)));
	page.on("console", (m) => {
		if (["error", "warning"].includes(m.type())) errors.push(m.text());
	});
	// The first request of a run compiles every module.
	await page.goto(address + query, { timeout: patient(60000) });
	await page.waitForFunction(() => window.skillsPage, null, {
		timeout: patient(60000),
	});
	return { page, errors };
}

async function verifyEffects() {
	const { page, errors } = await open("/?effect=ring-dust&time=0.1&clean");
	const found = [];
	for (const probe of [probePage, probeAlone]) {
		const { checks, pictures } = await page.evaluate(probe);
		found.push(...checks);
		for (const [name, url] of Object.entries(pictures))
			await writeFile(
				`${output}/${name}.png`,
				Buffer.from(url.split(",")[1], "base64"),
			);
	}
	for (const { name, pass, seen } of found)
		console.log(`${pass ? "ok  " : "FAIL"} ${name}: ${seen}`);
	assert(found.length > 60, `${found.length} checks`);
	assert.deepEqual(
		found.filter(({ pass }) => !pass),
		[],
	);
	// Reading the pixels back is slow, and Chrome says so.
	assert.deepEqual(
		errors.filter((text) => !/ReadPixels/.test(text)),
		[],
	);
	await page.close();
}

async function verifyPage() {
	const { page, errors } = await open();
	const stat = async (name) =>
		Number(await page.locator(`[data-stat="${name}"]`).textContent());
	const clock = async () =>
		Number.parseFloat(await page.locator("#clock").textContent());
	/** The numbers of the page follow its next frames, which take their time on a busy machine. */
	const settle = async (what, read, good) => {
		let value = await read();
		for (let i = 0; i < 100 && !good(value); i++) {
			await page.waitForTimeout(100);
			value = await read();
		}
		assert(good(value), `${what}: ${value}`);
		return value;
	};
	// It opens with the crowded fight, which plays.
	assert.equal(
		await page.locator('#effects [aria-pressed="true"]').textContent(),
		"crowd",
	);
	await settle("the clock runs", clock, (time) => time > 1);
	await settle(
		"skills in the crowd",
		() => stat("instances"),
		(n) => n > 10,
	);
	assert((await stat("effect calls")) <= 14);

	// A button shows one effect from its beginning, with a program to copy.
	await page.click("#play");
	const buttons = page.locator("#effects button");
	assert.equal(await buttons.count(), 38);
	await page.getByRole("button", { name: "beam-frost", exact: true }).click();
	await settle("the clock starts anew", clock, (time) => time === 0);
	assert.match(await page.locator("#example").inputValue(), /\.beam\(/);
	if (!(await page.locator("#copy").isVisible()))
		await page.locator("details:has(#copy) summary").click();
	await page.click("#copy");
	await page.getByText("Copied", { exact: true }).waitFor();
	assert.match(
		await page.evaluate(() => navigator.clipboard.readText()),
		/new SkillEffects/,
	);
	await page.locator("#seek").fill("0.7");
	await settle("the slider seeks", clock, (time) => time === 0.7);
	const calls = () => stat("effect calls");
	const triangles = () => stat("triangles");
	await settle("one class is drawn", calls, (n) => n === 1);
	const high = await triangles();
	await page.selectOption("#quality", "low");
	await settle("low draws less", triangles, (n) => n > 0 && n < high);
	await page.selectOption("#quality", "off");
	await settle("off draws nothing", calls, (n) => n === 0);
	await page.selectOption("#quality", "high");
	for (const pipeline of ["hdr", "canvas"]) {
		await page.selectOption("#pipeline", pipeline);
		await page.waitForTimeout(300);
	}
	await page.click("#play");
	await settle("it plays on", clock, (time) => time > 0.7);
	assert.deepEqual(errors, []);
	await page.close();

	// The address freezes a moment.
	const frozen = await open("/?effect=chain&time=0.14&quality=medium");
	await frozen.page.waitForTimeout(400);
	assert.equal(await frozen.page.locator("#clock").textContent(), "0.14 s");
	assert.equal(await frozen.page.locator("#quality").inputValue(), "medium");
	assert.deepEqual(frozen.errors, []);
	await frozen.page.close();
}

try {
	if (process.argv.includes("--benchmark")) {
		const { page } = await open("/?effect=ring-dust&time=0.1&clean");
		await benchmark(page, await browser.version());
	} else {
		await verifyEffects();
		await verifyPage();
		console.log("Skill effects: every effect, pools, disposal and page passed");
	}
} finally {
	await browser.close();
	await server.close();
}
