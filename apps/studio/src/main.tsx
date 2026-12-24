// Vite entry: loads the runtime and mounts the workspace for the current URL.
import { createParticleStage, createRuntime } from "@genavfx/core";
import { createRoot } from "react-dom/client";
import armorModel from "./astral-guard.glb?inline&url";
import { thumbnails } from "./player";
// Load the shared metal treatment after each workspace layout.
import { Scenes } from "./scenes";
import "./studio.css";
import "./catalog.css";
import { Lab } from "./lab";
import { Studio } from "./studio";
import { Survival } from "./survival";
import { loadArmor } from "./survival-hero-armor";

import "./workspace-metal.css";
import "./editor-metal.css";
// The VFX workspace has its own skin instead of the metal one.
import "./vfx-ink-and-flame-skin.css";

const root = createRoot(document.getElementById("root") as HTMLElement);
root.render("Loading GenaVFX…");
createRuntime()
	.then(async (runtime) => {
		if (/\/survival\/?$|\/GenaVFX-Survival\.html$/i.test(location.pathname)) {
			runtime.disposeRuntime();
			document.title = "GenaVFX · Survival";
			await loadArmor(armorModel);
			root.render(<Survival />);
		} else if (
			/\/scenes\/?$|\/GenaVFX-Scenes\.html$/i.test(location.pathname)
		) {
			runtime.disposeRuntime();
			document.title = "GenaVFX · Scenes";
			await loadArmor(armorModel);
			root.render(<Scenes />);
		} else if (/\/lab\/?$|\/GenaVFX-Lab\.html$/i.test(location.pathname)) {
			runtime.disposeRuntime();
			document.title = "GenaVFX · VFX Laboratory";
			root.render(<Lab />);
		} else {
			const stage = await createParticleStage();
			root.render(
				<Studio
					runtime={runtime}
					stage={stage}
					images={thumbnails(runtime, stage)}
				/>,
			);
		}
	})
	.catch((error) => root.render(<div role="alert">{String(error)}</div>));
