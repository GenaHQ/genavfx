// Vite entry: loads the runtime and mounts the workspace for the current URL.
import { createRuntime } from "@genavfx/core";
import { createRoot } from "react-dom/client";
import { thumbnails } from "./player";
// Stylesheets cascade in import order: Scenes, then Studio, then Lab.
import { Scenes } from "./scenes";
import "./studio.css";
import "./catalog.css";
import { Lab } from "./lab";
import { Studio } from "./studio";
import { Survival } from "./survival";
import { loadArmor } from "./survival-hero-armor";

const root = createRoot(document.getElementById("root") as HTMLElement);
root.render("Loading GenaVFX…");
createRuntime()
	.then(async (runtime) => {
		if (/\/survival\/?$|\/GenaVFX-Survival\.html$/i.test(location.pathname)) {
			runtime.disposeRuntime();
			document.title = "GenaVFX · Survival";
			await loadArmor();
			root.render(<Survival />);
		} else if (
			/\/scenes\/?$|\/GenaVFX-Scenes\.html$/i.test(location.pathname)
		) {
			runtime.disposeRuntime();
			document.title = "GenaVFX · Scenes";
			root.render(<Scenes />);
		} else if (/\/lab\/?$|\/GenaVFX-Lab\.html$/i.test(location.pathname)) {
			runtime.disposeRuntime();
			document.title = "GenaVFX · VFX Laboratory";
			root.render(<Lab />);
		} else
			root.render(<Studio runtime={runtime} images={thumbnails(runtime)} />);
	})
	.catch((error) => root.render(<div role="alert">{String(error)}</div>));
