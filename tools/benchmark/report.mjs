import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { inBrowser } from "../capture/browser.mjs";

const out = "test-results/performance";
await mkdir(out, { recursive: true });
const report = await inBrowser(
	"tools/benchmark/browser.ts",
	async (page) => {
		const session = await page.context().newCDPSession(page);
		await page.exposeFunction("collectHeap", async () => {
			await session.send("HeapProfiler.collectGarbage");
			return (await session.send("Runtime.getHeapUsage")).usedSize;
		});
		return page.evaluate(() => window.capture.run());
	},
	{ software: process.argv.includes("--software") },
);
const dir = "apps/studio/dist/assets";
report.gzipBytes = {};
for (const name of await readdir(dir))
	report.gzipBytes[name] = gzipSync(await readFile(`${dir}/${name}`)).length;
const lines = [
	"# GenaVFX browser benchmark",
	"",
	report.renderer,
	"",
	report.browser,
	"",
	"640 × 360, 15 warm-up frames (120 for Auto) and 120 measured animation frames per load. Overlapping effects, 1,000 requested particles each. Frustum places 90 offscreen, Distance places all 70 m away, Screen simulates a 10× zoom out. Counts reflect the final frame. Fixed 1/60 s simulation step. CPU time covers the Wasm update. GPU time is the latest available asynchronous sample. Times in ms.",
	"",
	"Mode | Instances | Particles | FPS | Median | P95 | P99 | CPU | GPU | Draws | Triangles",
	"---|---|---|---|---|---|---|---|---|---|---",
];
for (const r of report.results)
	lines.push(
		[
			r.scenario,
			r.instances,
			r.particles,
			r.fps.toFixed(1),
			r.medianMs.toFixed(2),
			r.p95Ms.toFixed(2),
			r.p99Ms.toFixed(2),
			r.cpuMs.toFixed(3),
			r.gpuMs?.toFixed(2) ?? "Unavailable",
			r.drawCalls,
			r.triangles,
		].join(" | "),
	);
const s = report.samples.at(-1);
lines.push(
	"",
	`Wasm startup ${report.initMs.toFixed(2)} ms. Shader warm-up ${report.warmUpMs.toFixed(2)} ms for ${report.programs} programs.`,
	"",
	`100,000 spawn and destroy operations after preallocation. Wasm stayed at ${s.wasmBytes} bytes. Estimated geometry buffers stayed at ${s.gpuBytes} bytes before trim and fell to ${report.trimmed.gpuBytes} bytes after trim. No active instances remained. Retained JS heap after forced GC went from ${report.samples[0].retainedHeap} to ${s.retainedHeap} bytes. JS heap readings are browser estimates. No textures used.`,
	"",
);
console.log(lines.join("\n"));
await writeFile(`${out}/report.json`, `${JSON.stringify(report, null, 2)}\n`);
await writeFile(`${out}/report.md`, lines.join("\n"));
