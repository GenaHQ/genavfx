import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { inBrowser } from "../tools/capture/browser.mjs";

const stage = process.argv[2];
assert(["before", "after"].includes(stage));
const dir = `test-results/quality/${stage}`;
await mkdir(dir, { recursive: true });
await inBrowser(
	process.argv[3] ?? "tests/visual/laboratory.ts",
	async (page) => {
		const session = await page.context().newCDPSession(page);
		await page.exposeFunction("collectHeap", async () => {
			await session.send("HeapProfiler.collectGarbage");
		});
		for (const [name, angle, elev] of [
			["front", 0, Math.atan(0.42)],
			["side", 1.23, 0.24],
			["high", -0.74, 1.04],
		]) {
			const { counts, png } = await page.evaluate(
				([a, b]) => window.capture.capture(false, a, b),
				[angle, elev],
			);
			await writeFile(`${dir}/${name}.png`, Buffer.from(png, "base64"));
			console.log(name, Math.min(...counts));
			assert.equal(counts.length, 25);
			assert(counts.every((n) => n > 10));
		}
		const results = [];
		for (const [n, index] of [
			[1, 0],
			[1, 1],
			[1, 2],
			[1, 3],
			[1, 4],
			[10, -1],
			[25, -1],
			[50, -1],
		]) {
			const row = await page.evaluate(
				([n, i]) => window.capture.benchmark(n, i, true),
				[n, index],
			);
			results.push({ ...row, index });
			console.log(n, index, row.cpu, row.gpu);
			await writeFile(
				`${dir}/performance.json`,
				JSON.stringify(results, null, 2),
			);
		}
	},
	{ software: false },
);
