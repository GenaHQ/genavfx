// Vite entry: loads the runtime and mounts the workspace for the current URL.
import { createRuntime } from "@genavfx/core";
import { createRoot } from "react-dom/client";
// The base and the shared frame load before each workspace layout, so a
// workspace can adjust the frame.
import "./studio.css";
import "./workspace-frame.css";
import armorModel from "./astral-guard.glb?inline&url";
import "./catalog.css";
import { Lab } from "./lab";
import { thumbnails } from "./player";
import { Scenes } from "./scenes";
import { Studio } from "./studio";
import { Survival } from "./survival";
import { loadArmor } from "./survival-hero-armor";

// The shared skin loads after every workspace layout.
import "./ink-and-flame-skin.css";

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
		} else
			root.render(<Studio runtime={runtime} images={thumbnails(runtime)} />);
	})
	.catch((error) => root.render(<div role="alert">{String(error)}</div>));
