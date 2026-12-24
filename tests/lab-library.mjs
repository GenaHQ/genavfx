// The library of the Lab: its sections, adding by click and by drag, and the
// compositions kept in the browser.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { patient } from "./ci-timeout.mjs";

const shots = "test-results/lab-library";
const base = "http://127.0.0.1:4291";
const storage = "genavfx.lab.fx.v1";
let server;
let browser;
try {
	await mkdir(shots, { recursive: true });
	server = await preview({
		root: "apps/studio",
		preview: { host: "127.0.0.1", port: 4291, strictPort: true },
	});
	browser = await chromium.launch({
		channel: process.env.CI ? undefined : "chrome",
		args: ["--enable-unsafe-swiftshader"],
	});
	const context = await browser.newContext({
		viewport: { width: 1440, height: 900 },
		reducedMotion: "reduce",
	});
	const errors = [];
	async function open() {
		const page = await context.newPage();
		page.setDefaultTimeout(patient(14000));
		page.on("pageerror", (e) => errors.push(String(e)));
		page.on("console", (m) => {
			if (m.type() === "error") errors.push(m.text());
		});
		await page.goto(`${base}/lab`);
		await page
			.getByText(/Draw calls/)
			.first()
			.waitFor();
		return page;
	}
	const page = await open();
	const button = (name) => page.getByRole("button", { name, exact: true });
	const label = (name) => page.getByLabel(name, { exact: true });
	const tab = (name) => page.getByRole("tab", { name, exact: true });
	const add = (name) => page.getByTitle(`Add ${name}`, { exact: true });
	const items = page.locator(".lab-items button[draggable]");
	const layers = page.locator(".lab-list button");
	const shot = (name) => page.screenshot({ path: `${shots}/${name}.png` });
	const value = async (name) => Number(await label(name).inputValue());
	const seek = (time) =>
		label("Time").evaluate((el, next) => {
			const { set } = Object.getOwnPropertyDescriptor(
				HTMLInputElement.prototype,
				"value",
			);
			set.call(el, next);
			el.dispatchEvent(new Event("input", { bubbles: true }));
		}, String(time));
	const near = (actual, wanted, slack, what) =>
		assert(Math.abs(actual - wanted) <= slack, `${what}: ${actual}, ${wanted}`);

	// A new composition starts in the library, whichever tab was open.
	await tab("Layers").click();
	assert(await layers.first().isVisible());
	await button("Library").click();
	assert(!(await page.locator("#lab-library").isVisible()));
	await button("New").click();
	assert.equal(await tab("Library").getAttribute("aria-selected"), "true");
	assert.equal(await layers.count(), 0);
	const counts = {};
	for (const name of ["Presets", "Blocks", "Parts", "My FX"]) {
		await button(name).click();
		counts[name] = await items.count();
	}
	assert.deepEqual(counts, { Presets: 5, Blocks: 20, Parts: 74, "My FX": 0 });
	assert(await button("Save to My FX").isDisabled(), "nothing to keep yet");
	assert(await page.getByText(/Nothing saved yet/).isVisible());

	// A click adds the whole preset, and one undo takes it away again.
	await button("Presets").click();
	await add("Glacial Judgment").click();
	assert.equal(await layers.count(), 13);
	assert.equal(await label("Composition name").inputValue(), "Untitled");
	await page.keyboard.press("Control+z");
	assert.equal(await layers.count(), 0);
	await button("Redo").click();
	assert.equal(await layers.count(), 13);

	// Items start at the playhead.
	await seek(1.5);
	await button("Parts").click();
	await label("Search library").fill("smoke");
	assert.equal(await items.count(), 3);
	await shot("parts");
	await items.first().click();
	assert.equal(await layers.count(), 14);
	assert.equal(await value("Delay"), 1.5);
	await label("Search library").fill("nothing like it");
	assert(await page.getByText("No matching items").isVisible());
	await label("Search library").fill("");

	// Dropped on the stage, an item lies on the ground under the pointer.
	await button("Blocks").click();
	async function drag(name, x, y, look) {
		const from = await add(name).boundingBox();
		await page.mouse.move(from.x + 30, from.y + from.height / 2);
		await page.mouse.down();
		await page.mouse.move(from.x + 60, from.y + from.height / 2, { steps: 3 });
		await page.mouse.move(x, y, { steps: 6 });
		// Entering an element and moving over it are two events.
		await page.mouse.move(x + 1, y);
		await page.mouse.move(x, y);
		await look?.();
		await page.mouse.up();
	}
	const stage = await page.locator("canvas").boundingBox();
	// The camera of a fresh Lab looks at (0, 0.7, 0) from (0, 4.9, 10).
	const tilt = Math.atan2(4.2, 10);
	const perUnit = Math.min(stage.width, stage.height) / 5.8;
	const [wantedX, wantedZ] = [1.5, 1];
	await drag(
		"MagicCircle",
		stage.x + stage.width / 2 + wantedX * perUnit,
		stage.y +
			stage.height / 2 -
			(-0.7 * Math.cos(tilt) - wantedZ * Math.sin(tilt)) * perUnit,
		() => shot("drag-stage"),
	);
	assert.equal(await layers.count(), 15);
	near(await value("position X"), wantedX, 0.02, "dropped at X");
	near(await value("position Z"), wantedZ, 0.02, "dropped at Z");
	assert.equal(await value("position Y"), 0);
	assert.equal(await value("Delay"), 1.5, "a stage drop uses the playhead");
	await button("Undo").click();
	assert.equal(await layers.count(), 14);

	// Dropped on the timeline, it starts at that time and stays in the middle.
	const track = await label("Time").boundingBox();
	const end = Number(await label("Time").getAttribute("max"));
	await drag(
		"EnergyBeam",
		track.x + track.width * 0.5,
		track.y + 40,
		async () => {
			assert(await page.locator(".lab-drop-line").isVisible());
			await shot("drag-timeline");
		},
	);
	assert(!(await page.locator(".lab-drop-line").isVisible()));
	assert.equal(await layers.count(), 15);
	near(await value("Delay"), end / 2, 0.02, "dropped at time");
	assert.equal(await value("position X"), 0);
	// Anywhere else the item goes back.
	await drag("EnergyBeam", 50, 600);
	assert.equal(await layers.count(), 15);
	assert.equal(await page.locator(".lab-dragging").count(), 0);

	// Too many layers for the rest: those items cannot be added.
	await button("Presets").click();
	for (let i = 0; i < 3; i++) await add("Celestial Rebirth").click();
	assert.equal(await layers.count(), 63);
	assert.equal(
		await items.evaluateAll((all) => all.every((b) => b.disabled)),
		true,
	);
	await button("Blocks").click();
	await add("AuraField").click();
	assert.equal(await layers.count(), 64);
	assert.equal(
		await items.evaluateAll((all) => all.every((b) => b.disabled)),
		true,
	);
	for (let i = 0; i < 4; i++) await button("Undo").click();
	assert.equal(await layers.count(), 15);

	// My FX keeps a composition under its name, over a reload.
	await button("My FX").click();
	await label("Composition name").fill("Frost gate");
	await button("Save to My FX").click();
	assert(await page.getByText("Saved", { exact: true }).isVisible());
	assert(await button("Update in My FX").isVisible());
	await shot("saved");
	await button("New").click();
	assert.equal(await page.getByRole("dialog").count(), 0, "it was kept");
	assert.equal(await layers.count(), 0);
	await add("Frost gate").click();
	assert.equal(await layers.count(), 15);
	await button("Undo").click();
	await button("Blocks").click();
	await add("AuraField").click();
	await label("Composition name").fill("Frost gate");
	await button("My FX").click();
	await button("Update in My FX").click();
	assert.equal(await items.count(), 1, "the same name is kept once");
	await label("Composition name").fill("Second");
	await button("Save to My FX").click();
	assert.deepEqual(await items.locator("span").allTextContents(), [
		"Second",
		"Frost gate",
	]);

	// Another page shows them, without the entries that are not valid.
	await page.evaluate((key) => {
		const list = JSON.parse(localStorage.getItem(key));
		localStorage.setItem(
			key,
			JSON.stringify([{ version: 9 }, null, ...list, { layers: [] }]),
		);
	}, storage);
	const other = await open();
	await other.getByRole("button", { name: "My FX", exact: true }).click();
	assert.deepEqual(await other.locator(".lab-items span").allTextContents(), [
		"Second",
		"Frost gate",
	]);
	await other.close();

	// Deleting can be taken back.
	await button("Delete Second").click();
	assert.equal(await items.count(), 1);
	await button("Restore Second").click();
	assert.equal(await items.count(), 2);
	await button("Delete Second").click();
	assert.equal(
		await page.evaluate((key) => JSON.parse(localStorage[key]).length, storage),
		1,
	);

	// A browser that refuses to store still keeps them for the session.
	await page.evaluate(() => {
		Storage.prototype.setItem = () => {
			throw new Error("full");
		};
	});
	await button("Save to My FX").click();
	assert(await page.getByText("Saved for this session only").isVisible());
	assert.equal(await items.count(), 2);

	// The arrow keys move between the tabs.
	await tab("Library").focus();
	await page.keyboard.press("ArrowRight");
	assert.equal(await tab("Layers").getAttribute("aria-selected"), "true");
	assert(await tab("Layers").evaluate((el) => el === document.activeElement));
	await page.keyboard.press("ArrowLeft");
	assert(await page.locator("#lab-side-Library").isVisible());

	for (const [width, height] of [
		[1366, 768],
		[1024, 768],
		[390, 844],
		[320, 700],
	]) {
		await page.setViewportSize({ width, height });
		for (const name of ["Presets", "Blocks", "Parts", "My FX"]) {
			await button(name).click();
			const boxes = await page
				.locator(
					"#lab-library button:visible, #lab-library input:visible, #lab-library .frame-panel-head small",
				)
				.evaluateAll((all) =>
					all.map((el) => {
						const { left, right } = el.getBoundingClientRect();
						return [left, right, el.scrollWidth - el.clientWidth, el.outerHTML];
					}),
				);
			for (const [left, right, cut, html] of boxes) {
				assert(left >= 0 && right <= width, `${html} outside ${width}`);
				assert(cut <= 1, `${html} is cut at ${width}`);
			}
		}
		assert(
			await page.evaluate(
				() => document.documentElement.scrollWidth <= innerWidth,
			),
			`sideways scroll at ${width}`,
		);
		await button("Presets").click();
		await shot(`library-${width}`);
	}
	assert.deepEqual(errors, []);
	console.log("Lab library sections, click, drag and My FX passed");
} finally {
	await browser?.close();
	await server?.close();
}
