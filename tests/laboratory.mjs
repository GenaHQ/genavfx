import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { inBrowser } from "../tools/capture/browser.mjs";

const dir = "test-results/lab";
await mkdir(dir, { recursive: true });
await inBrowser(
	"tests/visual/laboratory.ts",
	async (page) => {
		for (const primitives of [true, false]) {
			const { png, counts } = await page.evaluate(
				(p) => window.capture.capture(p),
				primitives,
			);
			const name = primitives ? "primitives" : "showcases";
			await writeFile(`${dir}/${name}.png`, Buffer.from(png, "base64"));
			console.log(name, counts);
			assert(counts.every((x) => x > 10));
		}
		if (process.argv.includes("--benchmark")) {
			const session = await page.context().newCDPSession(page);
			await page.exposeFunction("collectHeap", async () => {
				await session.send("HeapProfiler.collectGarbage");
			});
			const results = [];
			for (const n of [1, 10, 25, 50]) {
				const row = await page.evaluate((n) => window.capture.benchmark(n), n);
				results.push(row);
				console.log(row);
				await writeFile(
					`${dir}/measurements.json`,
					JSON.stringify(results, null, 2),
				);
			}
		}
	},
	{ software: false },
);
