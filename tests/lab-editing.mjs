// Lab editing in a real browser: a new composition, its name, the stage tools,
// undo and the question before unsaved changes are dropped.
// Tests the built Studio, or a running server when given its address.
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { patient } from "./ci-timeout.mjs";

const port = 4296;
const base = process.argv[2] ?? `http://127.0.0.1:${port}`;
const server = process.argv[2]
	? null
	: await preview({
			root: "apps/studio",
			preview: { host: "127.0.0.1", port, strictPort: true },
		});
const shots = "test-results/lab-editing";
let browser;
try {
	await mkdir(shots, { recursive: true });
	browser = await chromium.launch({
		channel: process.env.CI ? undefined : "chrome",
		args: ["--enable-unsafe-swiftshader"],
	});
	const page = await browser.newPage({
		viewport: { width: 1440, height: 900 },
	});
	const errors = [];
	page.setDefaultTimeout(patient(14000));
	page.on("pageerror", (e) => errors.push(String(e)));
	page.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text());
	});
	const button = (name) => page.getByRole("button", { name, exact: true });
	const label = (name) => page.getByLabel(name, { exact: true });
	const tab = (name) => page.getByRole("tab", { name, exact: true });
	const layers = page.locator(".lab-list button");
	const dialog = page.getByRole("dialog");
	const number = async (name) => Number(await label(name).inputValue());
	const vector = (name) =>
		Promise.all(["X", "Y", "Z"].map((axis) => number(`${name} ${axis}`)));
	const type = async (name, value) => {
		await label(name).fill(String(value));
		// Enter leaves the field, so the number keys pick tools again.
		await label(name).press("Enter");
	};
	const seek = (time) =>
		label("Time").evaluate((el, value) => {
			const { set } = Object.getOwnPropertyDescriptor(
				HTMLInputElement.prototype,
				"value",
			);
			set.call(el, value);
			el.dispatchEvent(new Event("input", { bubbles: true }));
		}, String(time));
	const frames = (count = 3) =>
		page.evaluate(async (n) => {
			for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame);
		}, count);
	const calls = async () => {
		// The readings average a third of a second.
		await page.waitForTimeout(800);
		const text = await page.locator(".lab-metrics").textContent();
		return Number(text.match(/Draw calls (\d+)/)[1]);
	};
	const shot = (name) => page.screenshot({ path: `${shots}/${name}.png` });

	// The camera of a fresh Lab looks at (0, 0.7, 0) from (0, 4.9, 10).
	const tilt = Math.atan2(4.2, 10);
	async function stage() {
		const box = await page.locator("canvas").boundingBox();
		const perUnit = Math.min(box.width, box.height) / 5.8;
		return {
			box,
			perUnit,
			at: (x, y, z) => [
				box.x + box.width / 2 + x * perUnit,
				box.y +
					box.height / 2 -
					((y - 0.7) * Math.cos(tilt) - z * Math.sin(tilt)) * perUnit,
			],
		};
	}
	async function drag([x, y], dx, dy) {
		await page.mouse.move(x, y);
		await frames();
		await page.mouse.down();
		await page.mouse.move(x + dx, y + dy, { steps: 8 });
		await page.mouse.up();
		await frames();
	}

	await page.goto(`${base}/lab`);
	await page
		.getByText(/Draw calls/)
		.first()
		.waitFor();
	await button("Pause").click();
	await shot("opened");

	// A click on the tracks goes to that time, below the ruler too.
	const tracks = await page.locator("#lab-tracks").boundingBox();
	const ruler = await label("Time").boundingBox();
	await page.mouse.click(ruler.x + ruler.width * 0.7, tracks.y + 120);
	const at =
		(await number("Time")) / Number(await label("Time").getAttribute("max"));
	assert(Math.abs(at - 0.7) < 0.02, `the click went to ${at}`);

	// A new composition is empty. Nothing was changed, so nothing is asked.
	await button("New").click();
	assert.equal(await dialog.count(), 0);
	assert.equal(await label("Composition name").inputValue(), "Untitled");
	assert.equal(await layers.count(), 0);
	assert(await page.getByText(/No layers yet/).isVisible());
	await tab("Layers").click();
	for (const name of ["Save", "Play", "Remove", "Undo", "Redo", "Move"])
		assert(await button(name).isDisabled(), `${name} without layers`);
	await shot("new");

	await label("Layer type").selectOption("EnergySphere");
	await button("Add layer").click();
	assert.equal(await layers.count(), 1);
	assert(await button("Save").isEnabled());
	await seek(1.5);
	await type("Composition name", "Ember gate");

	// Moving along one axis changes that axis alone, and undoes in one step.
	const plain = await calls();
	await page.keyboard.press("2");
	assert.equal(await button("Move").getAttribute("aria-pressed"), "true");
	const view = await stage();
	await frames();
	await shot("move");
	assert.equal(await calls(), plain, "handles are not part of the readings");
	const [cx, cy] = view.at(0, 0, 0);
	const reach = view.box.height * 0.1;
	await drag([cx + reach, cy], view.perUnit, 0);
	const moved = await vector("position");
	assert(Math.abs(moved[0] - 1) < 0.04, `moved to ${moved}`);
	assert.deepEqual(moved.slice(1), [0, 0]);
	await page.keyboard.press("Control+z");
	assert.deepEqual(await vector("position"), [0, 0, 0]);
	await page.keyboard.press("Control+Shift+z");
	assert.deepEqual(await vector("position"), moved);
	await button("Undo").click();
	assert.equal(await label("Composition name").inputValue(), "Ember gate");

	await page.keyboard.press("4");
	await drag([cx + 1, cy - 1], 60, -60);
	const scale = await vector("scale");
	assert(scale[0] !== 1 && new Set(scale).size === 1, `scaled to ${scale}`);
	await shot("scale");
	await button("Undo").click();
	assert.deepEqual(await vector("scale"), [1, 1, 1]);

	await page.keyboard.press("3");
	await frames();
	await shot("rotate");
	// The camera sees the ring of the X axis edge on, as a line down the middle.
	await drag([cx, cy], 0, 70);
	const turned = await vector("rotation");
	assert(Math.abs(turned[0]) > 0.2, `turned to ${turned}`);
	assert.deepEqual(turned.slice(1), [0, 0]);
	assert.deepEqual(await vector("position"), [0, 0, 0]);
	await button("Undo").click();
	assert.deepEqual(await vector("rotation"), [0, 0, 0]);

	// A click selects the layer seen there. A drag turns the camera instead.
	await label("Layer type").selectOption("CrystalShard");
	await button("Add layer").click();
	await type("position X", -2);
	await type("position Y", 1);
	await page.keyboard.press("1");
	assert.equal(await button("Select").getAttribute("aria-pressed"), "true");
	assert.deepEqual(await vector("position"), [-2, 1, 0]);
	const selected = async () =>
		(await layers.evaluateAll((all) =>
			all.findIndex((el) => el.ariaPressed === "true"),
		)) + 1;
	assert.equal(await selected(), 2);
	await page.mouse.click(...view.at(0, 0, 0));
	assert.equal(await selected(), 1);
	await frames();
	await shot("select");
	await page.mouse.click(...view.at(-2, 1, 0));
	assert.equal(await selected(), 2);
	// The same clicks on a screen with two pixels per point.
	const cdp = await page.context().newCDPSession(page);
	const density = async (deviceScaleFactor) => {
		await cdp.send("Emulation.setDeviceMetricsOverride", {
			...page.viewportSize(),
			deviceScaleFactor,
			mobile: false,
		});
		await frames(6);
		assert.equal(
			await page.locator("canvas").evaluate((el) => el.width / el.clientWidth),
			deviceScaleFactor,
		);
	};
	await density(2);
	await page.mouse.click(...view.at(0, 0, 0));
	assert.equal(await selected(), 1);
	await page.mouse.click(...view.at(-2, 1, 0));
	assert.equal(await selected(), 2);
	await density(1);
	await page.mouse.click(view.box.x + view.box.width - 12, view.box.y + 12);
	assert.equal(await selected(), 2, "a click beside every layer");
	await drag(view.at(0, 0, 0), 40, 0);
	assert.equal(await selected(), 2, "a drag across a layer");

	// Unsaved changes are only dropped after a yes.
	const kept = async () => {
		await dialog.waitFor({ state: "detached" });
		assert.equal(await label("Composition name").inputValue(), "Ember gate");
		assert.equal(await layers.count(), 2);
	};
	await button("New").click();
	await dialog.waitFor();
	await shot("discard");
	await page.keyboard.press("Escape");
	await kept();
	await button("New").click();
	await button("Keep editing").click();
	await kept();
	const download = page.waitForEvent("download");
	await button("Save").click();
	const file = await download;
	assert.equal(file.suggestedFilename(), "Ember gate.json");
	const doc = JSON.parse(await readFile(await file.path(), "utf8"));
	assert.deepEqual(
		doc.layers.map((l) => l.kind),
		["EnergySphere", "CrystalShard"],
	);
	await button("New").click();
	assert.equal(await layers.count(), 0, "saved work opens the next at once");
	await tab("Layers").click();
	await button("Add layer").click();
	const input = page.locator("input[type=file]");
	await input.setInputFiles({
		name: "broken.json",
		buffer: Buffer.from("{}"),
		mimeType: "application/json",
	});
	await page.getByRole("alert").waitFor();
	assert.equal(await dialog.count(), 0, "a broken file replaces nothing");
	await button("Dismiss").click();
	await input.setInputFiles({
		name: "gate.json",
		buffer: Buffer.from(JSON.stringify(doc)),
		mimeType: "application/json",
	});
	await button("Discard changes").click();
	await kept();
	await button("New").click();
	assert.equal(await label("Composition name").inputValue(), "Untitled");

	// The last layer can go, and comes back.
	await tab("Layers").click();
	await button("Add layer").click();
	await button("Remove").click();
	assert.equal(await layers.count(), 0);
	await button("Undo").click();
	assert.equal(await layers.count(), 1);

	for (const [width, height] of [
		[1366, 768],
		[1024, 768],
		[390, 844],
		[320, 700],
	]) {
		await page.setViewportSize({ width, height });
		await button("Move").click();
		await frames(6);
		assert(
			await page.evaluate(
				() => document.documentElement.scrollWidth <= innerWidth,
			),
			`sideways scroll at ${width}`,
		);
		for (const name of ["New", "Load", "Save", "Move", "Undo", "Redo"]) {
			const box = await button(name).boundingBox();
			assert(
				box.x >= 0 && box.x + box.width <= width,
				`${name} outside ${width}`,
			);
		}
		await shot(`move-${width}`);
	}
	assert.deepEqual(errors, []);
	console.log("Lab new, rename, stage tools, undo and discard passed");
} finally {
	await browser?.close();
	await server?.close();
}
