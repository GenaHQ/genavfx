import { chromium } from "playwright";
import { build } from "vite";

// Serve the bundled module entirely in memory. No dev server or external requests.
export async function inBrowser(entry, run, { software = true } = {}) {
	const result = await build({
		configFile: false,
		logLevel: "error",
		build: {
			write: false,
			minify: false,
			lib: { entry, formats: ["es"] },
			rolldownOptions: { output: { codeSplitting: false } },
		},
	});
	const chunks = result
		.flatMap((bundle) => bundle.output)
		.filter((file) => file.type === "chunk");
	if (chunks.length !== 1) throw Error("Expected one browser entry");
	const browser = await chromium.launch({
		channel: process.env.CI ? undefined : "chrome",
		args: software
			? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
			: ["--enable-precise-memory-info", "--enable-gpu"],
	});
	try {
		const page = await browser.newPage();
		const errors = [];
		page.on("pageerror", (e) => errors.push(String(e)));
		page.on("console", (m) => {
			if (m.type() === "error") errors.push(m.text());
		});
		await page.route("**/*", (route) => {
			const url = route.request().url();
			if (url === "http://localhost/")
				return route.fulfill({
					contentType: "text/html",
					body: '<link rel="icon" href="data:,">',
				});
			if (url === "http://localhost/entry.js")
				return route.fulfill({
					contentType: "text/javascript",
					body: chunks[0].code,
				});
			return route.abort();
		});
		await page.goto("http://localhost/");
		await page.evaluate(async () => {
			window.capture = await import("/entry.js");
		});
		const output = await run(page);
		if (errors.length) throw Error(errors.join("\n"));
		return output;
	} finally {
		await browser.close();
	}
}
