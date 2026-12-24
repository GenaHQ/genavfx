import type { Runtime } from "@genavfx/core";
import { thumbnails } from "../player";
import { Studio } from "../studio";

export const runtimes = 1;
// The presets never change, so their pictures are drawn once.
let images: Record<string, string> | undefined;
export function show([runtime]: Runtime[]) {
	images ??= thumbnails(runtime);
	return <Studio runtime={runtime} images={images} />;
}
