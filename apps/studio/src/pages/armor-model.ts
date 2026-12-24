// The armor that Combat, Scenes and Survival dress their heroes in.
import armorModel from "../astral-guard.glb?inline&url";
import { loadArmor } from "../survival-hero-armor";

let loading: Promise<void> | undefined;
/** Read the model. The three workspaces share the result. */
export function prepare() {
	loading ??= loadArmor(armorModel);
	return loading;
}
