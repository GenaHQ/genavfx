// The character the page opens with: a rigged model from Tripo Studio with the
// clips Idle, Cast, Slash and Walk. ASSETS-LICENSE.md has its source and terms.
import model from "./insect-girl.glb?inline&url";
import { parse, type Source } from "./load-character";

/** Parse a fresh copy. The page releases a character when another replaces it. */
export async function sampleCharacter(): Promise<Source> {
	const response = await fetch(model);
	return parse(await response.arrayBuffer());
}
