import {
	createParticleStage,
	type ParticleStage,
	type Runtime,
} from "@genavfx/core";
import { thumbnails } from "../player";
import { Studio } from "../studio";

export const runtimes = 1;
// One stage serves every visit. The page empties it when it closes.
let stage: ParticleStage;
export async function prepare() {
	stage = await createParticleStage();
}
// The presets never change, so their pictures are drawn once.
let images: Record<string, string> | undefined;
export function show([runtime]: Runtime[]) {
	images ??= thumbnails(runtime, stage);
	return <Studio runtime={runtime} stage={stage} images={images} />;
}
