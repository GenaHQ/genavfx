import type { Runtime } from "@genavfx/core";
import { Character } from "../character/character";

export const runtimes = 1;
export function show([runtime]: Runtime[]) {
	return <Character runtime={runtime} />;
}
