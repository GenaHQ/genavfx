// Changing workspaces inside the open page: from the menu, the chooser and the
// history, without loading the document again or keeping the old one alive.
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { patient } from "./ci-timeout.mjs";

const shots = "test-results/workspace-switching";
const base = "http://127.0.0.1:4295";
const titles = JSON.parse(
	await readFile("apps/studio/src/workspaces.json", "utf8"),
);
const names = Object.keys(titles);
// What tells the page of a workspace from the others.
const mains = {
	Lab: ".lab",
	VFX: ".catalog",
	Combat: "#combat",
	Scenes: ".scenes",
	Survival: ".survival",
	Character: "#character",
};
const pathOf = (name) => (name === "VFX" ? "/" : `/${name.toLowerCase()}`);
let server;
let browser;
try {
	await mkdir(shots, { recursive: true });
	server = await preview({
		root: "apps/studio",
		preview: { host: "127.0.0.1", port: 4295, strictPort: true },
	});
	browser = await chromium.launch({
		channel: process.env.CI ? undefined : "chrome",
		args: ["--enable-unsafe-swiftshader"],
	});
	const context = await browser.newContext({
		viewport: { width: 1440, height: 900 },
		reducedMotion: "reduce",
	});
	const page = await context.newPage();
	page.setDefaultTimeout(patient(20000));
	const problems = [];
	page.on("pageerror", (e) => problems.push(String(e)));
	page.on("console", (m) => {
		// Browsers warn when a page holds too many WebGL contexts.
		if (m.type() === "error" || /WebGL contexts|CONTEXT_LOST/.test(m.text()))
			problems.push(m.text());
	});
	let documents = 0;
	page.on("request", (request) => {
		if (request.isNavigationRequest()) documents++;
	});
	// Count the loops that ask for frames: one that a workspace left running
	// would add to those of the next.
	await page.addInitScript(() => {
		const ask = window.requestAnimationFrame.bind(window);
		window.framesAsked = 0;
		window.requestAnimationFrame = (step) => {
			window.framesAsked++;
			return ask(step);
		};
	});
	const loops = () =>
		page.evaluate(
			() =>
				new Promise((resolve) => {
					const from = window.framesAsked;
					let left = 20;
					const step = () => {
						if (left--) requestAnimationFrame(step);
						else resolve(Math.round((window.framesAsked - from) / 20) - 1);
					};
					requestAnimationFrame(step);
				}),
		);
	const tab = (name) =>
		page.locator(".workspace-nav > a").filter({ hasText: name });
	const opened = async (name) => {
		await page.waitForFunction(
			([name, title, main]) =>
				document
					.querySelector(".workspace-nav > [aria-current]")
					?.textContent.trim() === name &&
				document.title === title &&
				document.querySelector(`#root main${main} canvas`),
			[name, titles[name], mains[name]],
		);
		assert.equal(new URL(page.url()).pathname, pathOf(name));
		assert.equal(await page.locator("#root main").count(), 1);
	};
	const closeLibrary = async () => {
		// Scenes opens on its library, a dialog over the menu.
		if (await page.locator("dialog[open]").count())
			await page.keyboard.press("Escape");
	};

	await page.goto(base);
	await opened("VFX");
	const firstLoops = {};
	for (let round = 0; round < 3; round++)
		for (const name of names) {
			await tab(name).click();
			await opened(name);
			await closeLibrary();
			const count = await loops();
			firstLoops[name] ??= count;
			assert.equal(count, firstLoops[name], `${name} loops, round ${round}`);
			if (round !== 1)
				await page.screenshot({
					path: `${shots}/${name.toLowerCase()}-${round ? "again" : "first"}.png`,
				});
		}
	assert.equal(documents, 1, "The document loads once");

	// Back and Forward follow the menu.
	await tab("Lab").click();
	await opened("Lab");
	await page.goBack();
	await opened(names.at(-1));
	await page.goForward();
	await opened("Lab");
	assert.equal(documents, 1);

	// The last click wins, however quickly the clicks follow.
	await page.evaluate(() => {
		const links = document.querySelectorAll(".workspace-nav > a");
		for (const name of ["Combat", "Character", "VFX", "Survival"])
			[...links].find((a) => a.textContent.trim() === name).click();
	});
	await opened("Survival");
	await page.waitForTimeout(500);
	await opened("Survival");

	// The chooser closes behind its link, and the keyboard keeps its place.
	await page.getByRole("button", { name: "GenaVFX", exact: true }).click();
	await page.locator(".workspace-dialog[open] a", { hasText: "Lab" }).click();
	await opened("Lab");
	assert.equal(await page.locator("dialog[open]").count(), 0);
	await tab("VFX").focus();
	await page.keyboard.press("Enter");
	await opened("VFX");
	assert.equal(
		await page.evaluate(() => document.activeElement.textContent.trim()),
		"VFX",
	);

	// A click with Ctrl still opens another tab.
	const [other] = await Promise.all([
		context.waitForEvent("page"),
		tab("Lab").click({ modifiers: ["ControlOrMeta"] }),
	]);
	await other.waitForLoadState();
	assert.equal(new URL(other.url()).pathname, "/lab");
	await other.close();
	await opened("VFX");
	assert.deepEqual(problems, []);

	// A slow download shows the loading text under the marked tab. When a new
	// release has removed the file, the page starts over at the same address.
	const slow = await context.newPage();
	slow.setDefaultTimeout(patient(20000));
	let broken = true;
	await slow.route(/\/assets\/combat-.*\.js/, async (route) => {
		if (!broken) return route.continue();
		await new Promise((resolve) => setTimeout(resolve, 900));
		broken = false;
		await route.fulfill({ status: 404, body: "" });
	});
	await slow.goto(`${base}/lab`);
	await slow.locator("#root canvas").first().waitFor();
	await slow.locator(".workspace-nav > a", { hasText: "Combat" }).click();
	await slow.getByText("Loading GenaVFX…").waitFor();
	assert.equal(
		await slow.locator(".workspace-nav > [aria-current]").innerText(),
		"Combat",
	);
	await slow.screenshot({ path: `${shots}/loading.png` });
	await slow.locator("#combat canvas").waitFor();
	assert.equal(new URL(slow.url()).pathname, "/combat");
	assert.equal(broken, false);
	console.log(
		`Six workspaces changed in place, frame loops ${JSON.stringify(firstLoops)}`,
	);
} finally {
	await browser?.close();
	await server?.close();
}
