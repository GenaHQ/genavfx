// Shrink existing test captures into the JPEG images used by the README files.
//
//   node tools/capture/readme-media.mjs
//
// Run `bun run smoke`, `bun run test-lab` and `bun run test-character` first.
// They write the source captures. Review the images before committing them.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = new URL("../../", import.meta.url);
const width = 960;
const images = [
	["test-results/studio.png", "studio.jpg"],
	["test-results/lab/showcases.png", "lab-showcases.jpg"],
	["test-results/lab/Celestial Rebirth.png", "lab-editor.jpg"],
	["test-results/character/cast.png", "character.jpg"],
];

await mkdir(new URL("docs/media/", root), { recursive: true });
const browser = await chromium.launch({
	channel: process.env.CI ? undefined : "chrome",
});
try {
	const page = await browser.newPage({ viewport: { width, height: 800 } });
	for (const [source, name] of images) {
		const png = await readFile(new URL(source, root));
		await page.setContent(
			`<style>body{margin:0}img{display:block;width:${width}px}</style><img src="data:image/png;base64,${png.toString("base64")}">`,
		);
		const image = page.locator("img");
		await image.evaluate((element) => element.decode());
		const jpeg = await image.screenshot({ type: "jpeg", quality: 82 });
		const output = new URL(`docs/media/${name}`, root);
		await writeFile(output, jpeg);
		console.log(fileURLToPath(output), `${Math.round(jpeg.length / 1024)} KiB`);
	}
} finally {
	await browser.close();
}
