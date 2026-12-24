import type { ParticleDocument } from "./particles";

/** Most particles per meter that a document may ask for. */
const densest = 200;

/**
 * Prepare a document for a world of another size, such as a toy machine measured in centimeters.
 *
 * `scale` of `ParticleStage.play` multiplies sizes, distances and starting speeds. Forces and the particles per meter
 * belong to the world and keep their values, so a small effect falls, drifts and thins out as if it were large. The
 * returned copy looks the same at `scale` as the original does at 1. Pass it to `ParticleStage.define` to replace a
 * bundled preset for everything that plays it by its id.
 * @param scale Value that will be passed to `play`, above 0. The gravity of the stage stays in real m/s².
 * @throws RangeError for a scale that is not above 0.
 */
export function fitScale(
	document: ParticleDocument,
	scale: number,
): ParticleDocument {
	if (!(scale > 0 && Number.isFinite(scale)))
		throw RangeError("scale must be above 0");
	const copy = structuredClone(document);
	for (const emitter of copy.emitters) {
		for (const force of ["gravity", "wind", "attract"] as const) {
			const value = emitter[force];
			if (value !== undefined) emitter[force] = value * scale;
		}
		if (emitter.turbulence) emitter.turbulence.strength *= scale;
		if (emitter.perMeter !== undefined)
			emitter.perMeter = Math.min(densest, emitter.perMeter / scale);
	}
	return copy;
}
