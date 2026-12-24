// Frame rate, main-thread time and scene counters, refreshed four times a second.
import type { ParticleStage } from "@genavfx/core";
import type { WebGLRenderer } from "three";
import { make } from "./dom";

export function createPerformanceMeter(list: HTMLElement) {
	const names = [
		"fps",
		"frame ms",
		"effects",
		"particles",
		"draw calls",
		"triangles",
	];
	const values = names.map((name) => {
		const value = make("dd", { textContent: "–" });
		value.dataset.stat = name;
		list.append(make("div", {}, make("dt", { textContent: name }), value));
		return value;
	});
	let since = performance.now();
	let frames = 0;
	let busy = 0;
	/** Record one frame that took `milliseconds` of the main thread. Call after rendering. */
	return (
		milliseconds: number,
		stage: ParticleStage,
		renderer: WebGLRenderer,
	) => {
		frames++;
		busy += milliseconds;
		const elapsed = performance.now() - since;
		if (elapsed < 250) return;
		const { effects, particles } = stage.getStatistics();
		const { calls, triangles } = renderer.info.render;
		for (const [i, text] of [
			((frames * 1000) / elapsed).toFixed(0),
			(busy / frames).toFixed(1),
			effects,
			particles,
			calls,
			triangles.toLocaleString("en"),
		].entries())
			values[i].textContent = String(text);
		since += elapsed;
		frames = 0;
		busy = 0;
	};
}
