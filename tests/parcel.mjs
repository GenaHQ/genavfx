// Drive the parcel pile in Chrome. The development server serves the page, so this also checks the local watch mode.
// First the effects alone, with a renderer of their own: pictures before and after, order of patches, rigid boxes and
// disposal. Then the page with its buttons. With --benchmark it prints measurements instead.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { createServer } from "vite";
import { patient } from "./ci-timeout.mjs";
import { probe } from "./visual/parcel-probe.mjs";

const output = "test-results/parcel";
const port = 4299;
const address = `http://127.0.0.1:${port}`;
await mkdir(output, { recursive: true });
const server = await createServer({
	root: "examples/three-parcel",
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
		viewport: { width: 1100, height: 760 },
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
	await page.locator('[data-stat="programs"]').waitFor({ state: "attached" });
	await page.waitForFunction(
		() =>
			Number(document.querySelector('[data-stat="programs"]').textContent) > 0,
	);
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
	assert(checks.length > 60);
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
				// The numbers change by themselves.
				style: "header, #controls { visibility: hidden !important; }",
			}),
		).data;
	const memory = async () => {
		await settle();
		return [
			await stat("geometries"),
			await stat("textures"),
			await stat("programs"),
		];
	};
	await settle();
	const solid = await shot("page");
	const programs = await stat("programs");

	// Every button changes the picture, and the closed pile comes back.
	await page.click("#xray");
	await until("progress", (n) => n === 1);
	const glass = await shot("page-xray");
	assert(
		changed(solid, glass) > 40000,
		`${changed(solid, glass)} glass pixels`,
	);
	await page.click("#xray");
	await until("progress", (n) => n === 0);
	await settle();
	assert.equal(changed(solid, await shot()), 0, "closed x-ray");
	for (const name of ["cardboard-scraps", "tape-snap", "packing-peanuts"]) {
		await page.locator("#speed").fill("0.1");
		await page.click(`#${name}`);
		await until("particles", (n) => n > 5);
		await page.locator("#speed").fill("1");
		await until("particles", (n) => n === 0);
	}
	await page.locator("#speed").fill("0.1");
	for (const id of ["ripple", "heart-puff", "burst"]) {
		await page.click(`#${id}`);
		if (id === "burst") {
			// It opens inside the pile, so look through.
			await page.click("#xray");
			await page.locator("#speed").fill("1");
			await page.waitForTimeout(250);
			await page.locator("#speed").fill("0.1");
		}
		// A tenth of the speed: a wave needs a moment to reach the next parcels.
		await page.waitForTimeout(1800);
		const seen = changed(solid, await shot(`page-${id}`));
		assert(seen > 200, `${seen} pixels of ${id}`);
	}
	await page.click("#xray");
	await page.locator("#speed").fill("1");
	await page.click("#paw-steps");
	await until("particles", (n) => n > 6);
	await shot("page-paw-steps");
	await page.click("#paw-steps");
	await until("particles", (n) => n === 0);
	await page.click("#fold");
	await settle();

	// A click on a parcel takes it out, and a reset brings it back.
	await until("progress", (n) => n === 0);
	await page.locator("canvas").click({ position: { x: 550, y: 330 } });
	await until("particles", (n) => n > 5);
	await until("particles", (n) => n === 0);
	await settle();
	const taken = changed(solid, await shot("page-taken"));
	assert(taken > 1500, `${taken} pixels without a parcel`);
	await page.click("#take");
	await page.click("#reset");
	await settle();
	assert.equal(changed(solid, await shot()), 0, "reset");
	assert.equal(await stat("programs"), programs, "programs after everything");

	// Loading and unloading keeps nothing on the GPU.
	await page.uncheck("#loaded");
	const bare = await memory();
	for (let i = 0; i < 4; i++) {
		await page.check("#loaded");
		const full = await memory();
		assert(full[0] > bare[0], `${full} with effects, ${bare} without`);
		await page.uncheck("#loaded");
		assert.deepEqual(await memory(), bare, `round ${i}`);
	}
	console.log(`resources without effects: ${bare}`);
	await page.check("#loaded");
	await page.check("#reduced");
	await page.click("#xray");
	await until("progress", (n) => n === 1);
	await page.click("#burst");
	await settle();
	await page.click("#xray");

	// Phone width
	await page.setViewportSize({ width: 390, height: 844 });
	await settle();
	const outside = await page.evaluate(() =>
		[...document.querySelectorAll("button, input, dl")]
			.filter((e) => {
				const { left, right } = e.getBoundingClientRect();
				return left < -0.5 || right > innerWidth + 0.5;
			})
			.map((e) => e.id),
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
		const { benchmark } = await import("./visual/parcel-benchmark.mjs");
		await benchmark(browser, address);
	} else {
		await verifyEffects();
		await verifyPage();
		console.log("parcel track passed");
	}
} finally {
	await browser.close();
	await server.close();
}
