import { createRuntime, presets } from "../../packages/core/src";
import { Preview } from "../../packages/three/src";

const frame = () =>
	new Promise<number>((resolve) =>
		requestAnimationFrame(() => resolve(performance.now())),
	);
const heap = () =>
	(performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
		?.usedJSHeapSize ?? null;

export async function run() {
	const start = performance.now();
	const runtime = await createRuntime();
	const initMs = performance.now() - start;
	const canvas = Object.assign(document.createElement("canvas"), {
		width: 640,
		height: 360,
	});
	document.body.append(canvas);
	const preview = new Preview(canvas);
	const gl = canvas.getContext("webgl2");
	if (!gl) throw Error("Missing WebGL2");
	const info = gl.getExtension("WEBGL_debug_renderer_info");
	const renderer = info
		? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
		: "Unavailable";
	try {
		runtime.setView(preview.getView());
		const shaderStart = performance.now();
		preview.warmUp();
		gl.finish();
		const warmUpMs = performance.now() - shaderStart;
		const programs = preview.getPerformance().programs;
		if (programs !== 2) throw Error("Both programs must be ready");
		const results = [];
		for (const scenario of [
			1,
			10,
			25,
			50,
			100,
			"Auto",
			"Frustum",
			"Distance",
			"Screen",
		] as const) {
			const count = typeof scenario === "number" ? scenario : 100;
			runtime.configure({ quality: scenario === "Auto" ? "Auto" : "Ultra" });
			const view = preview.getView();
			if (scenario === "Screen") {
				// Orthographic zoom-out for a 36px projected motif.
				for (const i of [0, 5]) view.matrix[i] *= 0.1;
			}
			runtime.setView(view);
			const tiers: Record<string, number> = {};
			let rendered = runtime.getPerformance();

			const defs = presets
				.slice(0, 3)
				.map((e) => runtime.compileEffect({ ...e, emission: 1000 }));
			const ids = Array.from({ length: count }, (_, i) =>
				runtime.spawnEffect(
					defs[i % 3],
					[
						scenario === "Frustum" && i >= 10 ? 50 : 0,
						0,
						scenario === "Distance" ? -60 : 0,
					],
					2026 + i,
				),
			);
			const times: number[] = [];
			let cpu = 0;
			let last = await frame();
			for (let i = scenario === "Auto" ? -120 : -15; i < 120; i++) {
				const start = performance.now();
				runtime.updateRuntime(1 / 60);
				if (i >= 0) cpu += performance.now() - start;
				const packets = runtime.getRenderPackets();
				if (scenario === "Screen")
					for (let j = 0; j < packets.length; j += 10) {
						packets[j] *= 0.1;
						packets[j + 1] *= 0.1;
						packets[j + 3] *= 0.1;
					}
				preview.render(packets);
				const now = await frame();
				if (i >= 0) {
					times.push(now - last);
					// Feedback after this draw selects the next frame, not this one.
					rendered = runtime.getPerformance();
					const tier = rendered.quality;
					tiers[tier] = (tiers[tier] ?? 0) + 1;
				}
				runtime.recordFrame(now - last);
				last = now;
			}
			const gpu = preview.getPerformance();
			if (
				gpu.drawCalls !== 2 ||
				gpu.programs !== programs ||
				(scenario !== "Auto" &&
					runtime.getStatistics().particles !==
						(scenario === "Frustum"
							? 10000
							: scenario === "Distance" || scenario === "Screen"
								? 45000
								: count * 1000))
			)
				throw Error("Unexpected render workload");
			times.sort((a, b) => a - b);
			results.push({
				scenario: typeof scenario === "number" ? "Ultra" : scenario,
				tiers,
				...rendered,
				...gpu,
				heapBytes: heap(),
				fps: 120000 / times.reduce((a, b) => a + b),
				medianMs: (times[59] + times[60]) / 2,
				p95Ms: times[113],
				p99Ms: times[118],
				cpuMs: cpu / 120,
			});
			for (const id of ids) runtime.destroyEffect(id);
			for (const def of defs) runtime.releaseEffect(def);
		}
		runtime.setView(preview.getView());
		const samples: (ReturnType<typeof runtime.getPerformance> &
			ReturnType<typeof preview.getPerformance> & {
				cycles: number;
				retainedHeap: number;
				heapBytes: number | null;
			})[] = [];
		// Exercise both batches and free the slots every cycle. Check the high-water marks.
		const def = runtime.compileEffect({ ...presets[0], emission: 32 });
		for (let i = 0; i <= 5000; i++) {
			const ids = Array.from({ length: 20 }, () => runtime.spawnEffect(def));
			runtime.updateRuntime(1 / 60);
			preview.render(runtime.getRenderPackets());
			for (const id of ids) runtime.destroyEffect(id);
			runtime.updateRuntime(0);
			preview.render(runtime.getRenderPackets());
			if (i % 500 === 0) {
				await frame();
				samples.push({
					cycles: i,
					retainedHeap: await (
						window as Window &
							typeof globalThis & { collectHeap: () => Promise<number> }
					).collectHeap(),
					...runtime.getPerformance(),
					...preview.getPerformance(),
					heapBytes: heap(),
				});
			}
		}
		runtime.releaseEffect(def);
		preview.trim();
		const trimmed = preview.getPerformance();
		if (
			samples[samples.length - 1].retainedHeap >
			samples[0].retainedHeap + 1048576
		)
			throw Error("Retained heap grew more than 1 MiB");
		if (
			gl.getError() ||
			gl.isContextLost() ||
			trimmed.gpuBytes >= samples[0].gpuBytes ||
			samples.some(
				(s) =>
					s.active ||
					s.instances ||
					s.drawCalls ||
					s.programs !== programs ||
					s.wasmBytes !== samples[0].wasmBytes ||
					s.gpuBytes !== samples[0].gpuBytes ||
					s.geometries !== samples[0].geometries,
			)
		)
			throw Error("Resource stress check failed");
		return {
			renderer,
			browser: navigator.userAgent,
			initMs,
			warmUpMs,
			programs,
			results,
			samples,
			trimmed,
		};
	} finally {
		runtime.disposeRuntime();
		preview.dispose();
		canvas.remove();
	}
}
