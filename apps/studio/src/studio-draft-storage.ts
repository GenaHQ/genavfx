// Browser-local draft key and the effect the Studio opens with.
import { type ParticleStage, presets, type Runtime } from "@genavfx/core";
import { type LibraryEffect, library, readEffect } from "./library-effects";

export const storage = "genavfx.studio.v1";
export function initial(runtime: Runtime, stage: ParticleStage): LibraryEffect {
	const preset = library.find(
		(p) => p.id === new URLSearchParams(location.search).get("preset"),
	);
	if (preset) return preset;
	try {
		const saved = localStorage.getItem(storage);
		if (saved) return readEffect(saved, runtime, stage);
	} catch (error) {
		console.warn(error);
	}
	return presets[0];
}
