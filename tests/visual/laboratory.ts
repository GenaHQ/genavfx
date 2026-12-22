import { showcases } from "../../apps/studio/src/showcases";
import {
	Composition,
	createRuntime,
	kinds,
	makeLayer,
} from "../../packages/core/src";
import { LabRenderer } from "../../packages/three/src/lab";

const options = {
	wireframe: false,
	bounds: false,
	background: "#080b16",
	copies: 1,
};
export async function capture(
	primitives: boolean,
	angle = 0,
	elevation = Math.atan(0.42),
) {
	const runtime = await createRuntime();
	const canvas = document.createElement("canvas");
	const w = primitives ? 240 : 360,
		h = primitives ? 204 : 302;
	canvas.width = w;
	canvas.height = h;
	document.body.append(canvas);
	const view = new LabRenderer(canvas);
	view.setView(angle, elevation);
	const sheet = document.createElement("canvas");
	sheet.width = w * 5;
	sheet.height = (h + 30) * (primitives ? 4 : 5);
	const ctx = sheet.getContext("2d", { willReadFrequently: true });
	if (!ctx) throw Error("2D context unavailable");
	ctx.fillStyle = "#111623";
	ctx.fillRect(0, 0, sheet.width, sheet.height);
	ctx.fillStyle = "#dde8ff";
	ctx.font = "14px sans-serif";
	let i = 0;
	const counts: number[] = [];
	try {
		for (const doc of primitives
			? kinds.map((kind) => ({
					name: kind,
					version: 1,
					layers: [makeLayer(kind)],
				}))
			: showcases) {
			const clip = new Composition(JSON.stringify(doc));
			try {
				for (const t of primitives ? [1.72] : [0.5, 1.5, 2.5, 3.5, 4.5]) {
					const x = (i % 5) * w,
						y = Math.floor(i / 5) * (h + 30);
					view.render(clip.seek(t), t, options);
					ctx.drawImage(canvas, x, y, w, h);
					const rgb = ctx.getImageData(x, y, w, h).data;
					let lit = 0;
					for (let j = 0; j < rgb.length; j += 4)
						if (Math.max(rgb[j], rgb[j + 1], rgb[j + 2]) > 55) lit++;
					counts.push(lit);
					ctx.fillText(
						doc.name + (primitives ? "" : `   /   ${Math.round(t * 20)}%`),
						x + 12,
						y + h + 19,
					);
					i++;
				}
			} finally {
				clip.free();
			}
		}
		if (view.diagnostics.length) throw Error(view.diagnostics.join("\n"));
		view.dispose();
		let released = false;
		try {
			view.render(new Float32Array(), 0, options);
		} catch (error) {
			released = String(error).includes("disposed");
		}
		if (!released)
			throw Error("Renderer still accepts submissions after disposal");
		return { png: sheet.toDataURL().split(",")[1], counts };
	} finally {
		view.dispose();
		canvas.remove();
		runtime.disposeRuntime();
	}
}

export async function benchmark(n: number, index = 0, fullClip = false) {
	const runtime = await createRuntime();
	const canvas = document.createElement("canvas");
	canvas.width = 800;
	canvas.height = 600;
	document.body.append(canvas);
	const view = new LabRenderer(canvas);
	const gl = canvas.getContext("webgl2");
	if (!gl) throw Error("WebGL2 unavailable");
	const ext = gl.getExtension("WEBGL_debug_renderer_info");
	const device = ext
		? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
		: gl.getParameter(gl.RENDERER);
	const clips = Array.from(
		{ length: n },
		(_, j) =>
			new Composition(
				JSON.stringify({
					...showcases[index < 0 ? j % showcases.length : index],
					layers: showcases[
						index < 0 ? j % showcases.length : index
					].layers.map((l) => ({ ...l, seed: l.seed + j })),
				}),
			),
	);
	const cpu: number[] = [],
		gpu: number[] = [];
	const memory = () =>
		(performance as Performance & { memory?: { usedJSHeapSize: number } })
			.memory?.usedJSHeapSize;
	let lastQuery = 32;
	const sample = (i: number) => {
		const t = !fullClip ? 1.95 + (i % 32) * 0.021 : (((i % 32) + 0.5) * 5) / 32;
		const start = performance.now();
		const stats = view.render(
			clips.map((clip) => clip.seek(t)),
			t,
			{ ...options, copies: n },
		);
		const elapsed = performance.now() - start;
		if (i >= 32) {
			cpu.push(elapsed);
			if (stats.gpuMs != null && stats.gpuFrame > lastQuery) {
				gpu.push(stats.gpuMs);
				lastQuery = stats.gpuFrame;
			}
		}
		return stats;
	};
	try {
		const tick = () => new Promise(requestAnimationFrame);
		let stats = sample(0);
		for (let i = 1; i < 32; i++) {
			await tick();
			stats = sample(i);
		}
		const collect = (window as Window & { collectHeap?: () => Promise<void> })
			.collectHeap;
		await collect?.();
		const before = [memory(), runtime.getPerformance().wasmBytes, stats.bytes];
		let particles = 0,
			calls = 0,
			triangles = 0;
		for (let i = 32; i < 128; i++) {
			await tick();
			stats = sample(i);
			particles += stats.particles;
			calls += stats.calls;
			triangles += stats.triangles;
		}
		const mean = (data: number[]) =>
			data.length ? data.reduce((a, b) => a + b, 0) / data.length : null;
		await collect?.();
		const after = [memory(), runtime.getPerformance().wasmBytes, stats.bytes];
		if (gl.getError() !== 0) throw Error("WebGL error");
		return {
			device,
			n,
			cpu: mean(cpu),
			gpu: mean(gpu),
			gpuSamples: gpu.length,
			particles: particles / 96,
			calls: calls / 96,
			triangles: triangles / 96,
			before,
			after,
		};
	} finally {
		for (const clip of clips) clip.free();
		view.dispose();
		canvas.remove();
		runtime.disposeRuntime();
	}
}
