import type { Runtime } from "@genavfx/core";
import type { Preview } from "@genavfx/three";
import { Activity } from "lucide-react";
import type { ReactNode } from "react";

const groups = {
	"Playback · last 120 frames": {
		median: "Median",
		p95: "P95",
		p99: "P99",
		frameMs: "Smoothed frame",
		cpuMs: "CPU simulation · avg",
		gpuMs: "GPU time",
	},
	Effects: {
		active: "Active",
		culled: "Culled",
		reduced: "Reduced",
		pooled: "Pooled",
		reused: "Reused",
	},
	"Instanced rendering": {
		drawCalls: "Draw calls",
		triangles: "Triangles",
		programs: "Shader programs",
		geometries: "Geometries",
		textures: "Textures",
	},
	Memory: {
		wasmBytes: "Wasm",
		gpuBytes: "GPU buffers · est.",
		heapBytes: "JS heap",
	},
};

export function PerformanceDashboard({ children }: { children: ReactNode }) {
	return (
		<section className="stats" aria-label="Performance dashboard">
			<h3>
				<Activity />
				Performance
				<span id="quality" />
			</h3>
			<div className="readings">
				<div>
					Avg FPS
					<span id="fps" />
				</div>
				<div>
					Particles
					<span id="particles" />
				</div>
				<div>
					Instances
					<span id="instances" />
				</div>
			</div>
			{children}
			<details>
				<summary>Detailed metrics</summary>
				{Object.entries(groups).map(([heading, metrics]) => (
					<div className="metrics" key={heading}>
						<h4>{heading}</h4>
						{Object.entries(metrics).map(([id, label]) => (
							<div className="row" key={id}>
								{label}
								<span id={id} />
							</div>
						))}
					</div>
				))}
			</details>
		</section>
	);
}

function memory(bytes: number) {
	return bytes < 1048576
		? `${(bytes / 1024).toFixed(1)} KiB`
		: `${(bytes / 1048576).toFixed(2)} MiB`;
}

// Only playback samples enter the rolling window. Pausing keeps the last
// timings available for inspection while edits still refresh resource counts.
export function dashboardSampler(
	runtime: Runtime,
	preview: Preview,
	particleStatistics: () => { effects: number; particles: number },
) {
	const liveFps = document.getElementById("live-fps");
	const outputs = document.querySelectorAll<HTMLElement>(".stats span[id]");
	const frames = new Float64Array(120);
	const costs = new Float64Array(frames.length);
	let count = 0;
	let nextRefresh = 0;
	return (frameMs: number, cpuMs: number) => {
		if (frameMs > 0) {
			const slot = count++ % frames.length;
			frames[slot] = frameMs;
			costs[slot] = cpuMs;
			if (performance.now() < nextRefresh) return;
		}
		nextRefresh = performance.now() + 250;
		const sorted = frames.slice(0, count).sort();
		const n = sorted.length;
		const percentile = (p: number) =>
			n ? `${sorted[Math.ceil(n * p) - 1].toFixed(2)} ms` : "—";
		const stats = runtime.getPerformance();
		const extra = particleStatistics();
		const gpu = preview.getPerformance();
		const heap = (
			performance as Performance & {
				memory?: { usedJSHeapSize: number };
			}
		).memory;
		const values: Record<string, string | number> = {
			...stats,
			...gpu,
			active: stats.active + extra.effects,
			instances: stats.instances + extra.effects,
			particles: stats.particles + extra.particles,
			fps: n ? Math.round((1000 * n) / sorted.reduce((a, b) => a + b)) : "—",
			median: n
				? `${((sorted[(n - 1) >> 1] + sorted[n >> 1]) / 2).toFixed(2)} ms`
				: "—",
			p95: percentile(0.95),
			p99: percentile(0.99),
			frameMs: stats.frameMs > 0 ? `${stats.frameMs.toFixed(2)} ms` : "—",
			cpuMs: n ? `${(costs.reduce((a, b) => a + b) / n).toFixed(3)} ms` : "—",
			gpuMs: gpu.gpuMs == null ? "Unavailable" : `${gpu.gpuMs.toFixed(2)} ms`,
			wasmBytes: memory(stats.wasmBytes),
			gpuBytes: memory(gpu.gpuBytes),
			heapBytes: heap ? memory(heap.usedJSHeapSize) : "Unavailable",
		};
		if (liveFps) liveFps.textContent = String(values.fps);
		for (const output of outputs) {
			const value = String(values[output.id]);
			if (output.textContent !== value) output.textContent = value;
		}
	};
}
