import { loadArmor } from "../../apps/studio/src/survival-hero-armor";
import { comboStage } from "../../apps/studio/src/combat/combo-stage";

const model = new URL(
	"../../apps/studio/src/astral-guard.glb",
	import.meta.url,
);
await loadArmor(await Bun.file(model).arrayBuffer());

export { comboStage };
