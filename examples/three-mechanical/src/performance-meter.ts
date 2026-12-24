// Counters of the last frame, refreshed four times a second.
import type { MechanicalEffects } from "@genavfx/three/mechanical";
import type { WebGLRenderer } from "three";
import { make } from "./dom";

export function createPerformanceMeter(list: HTMLElement) {
	const names = [
		"fps",
		"frame ms",
		"particles",
		"effects",
		"handles",
		"draw calls",
		"line vertices",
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
		mechanical: MechanicalEffects,
		renderer: WebGLRenderer,
	) => {
		frames++;
		busy += milliseconds;
		const elapsed = performance.now() - since;
		if (elapsed < 250) return;
		const { particles, effects, handles, vertices } =
			mechanical.getStatistics();
		for (const [i, text] of [
			((frames * 1000) / elapsed).toFixed(0),
			(busy / frames).toFixed(2),
			particles,
			effects,
			handles,
			renderer.info.render.calls,
			vertices,
		].entries())
			values[i].textContent = String(text);
		since += elapsed;
		frames = 0;
		busy = 0;
	};
}
