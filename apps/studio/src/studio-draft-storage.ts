// Browser-local draft key and the effect the Studio opens with.
import { presets, type Runtime } from "@genavfx/core";

export const storage = "genavfx.studio.v1";
export function initial(runtime: Runtime) {
	const preset = presets.find(
		(p) => p.id === new URLSearchParams(location.search).get("preset"),
	);
	if (preset) return preset;
	try {
		const saved = localStorage.getItem(storage);
		if (saved) return runtime.loadEffect(saved);
	} catch (error) {
		console.warn(error);
	}
	return presets[0];
}
