import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { build } from "vite";

const entry = fileURLToPath(new URL("./portraits.mjs", import.meta.url));
const bundle = await build({
	configFile: false,
	build: { write: false, lib: { entry, name: "portraits", formats: ["iife"] } },
});
const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
	args: ["--enable-unsafe-swiftshader"],
});
try {
	const page = await browser.newPage({ offline: true });
	page.on("pageerror", console.error);
	await page.addScriptTag({ content: bundle[0].output[0].code });
	const url = await page.evaluate(() => window.portraits);
	await writeFile(
		new URL("../../src/previews/survival-portraits.webp", import.meta.url),
		Buffer.from(url.split(",")[1], "base64"),
	);
} finally {
	await browser.close();
}
