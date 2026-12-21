import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { PNG } from "pngjs";
import { inBrowser } from "./browser.mjs";

export async function bake(page, effect, options) {
	const { url, metadata } = await page.evaluate(
		async ({ effect, options }) => {
			const { png, metadata } = await window.capture.exportSpriteSheet(
				effect,
				options,
			);
			const url = await new Promise((resolve, reject) => {
				const reader = new FileReader();
				reader.onload = () => resolve(reader.result);
				reader.onerror = () => reject(reader.error);
				reader.readAsDataURL(png);
			});
			return { url, metadata };
		},
		{ effect, options },
	);
	const bytes = Buffer.from(url.split(",")[1], "base64");
	const image = PNG.sync.read(bytes);
	if (
		image.width !== metadata.width ||
		image.height !== metadata.height ||
		metadata.frames.length !== options.frameCount * options.directions
	)
		throw Error("Atlas metadata mismatch");
	for (const f of metadata.frames) {
		if (
			f.x < 0 ||
			f.y < 0 ||
			f.x + f.width > image.width ||
			f.y + f.height > image.height
		)
			throw Error("Frame outside atlas");
	}
	return { bytes, metadata, image };
}
export async function save(prefix, { bytes, metadata }, flag = "w") {
	await mkdir(dirname(prefix), { recursive: true });
	const json = `${JSON.stringify(metadata, null, 2)}\n`;
	await writeFile(`${prefix}.png`, bytes, { flag });
	await writeFile(`${prefix}.json`, json, { flag });
	if (
		!(await readFile(`${prefix}.png`)).equals(bytes) ||
		(await readFile(`${prefix}.json`, "utf8")) !== json
	)
		throw Error("Atlas write verification failed");
	console.log(
		prefix,
		metadata.width,
		metadata.height,
		metadata.frames.length,
		"frames",
	);
}
export function withExporter(run) {
	return inBrowser("packages/recorder/src/index.ts", run);
}
