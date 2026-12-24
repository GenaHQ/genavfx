// How to open each workspace. Its code loads when it is opened, so a workspace
// does not pay for the others. A standalone file is built with this module cut
// down to the one page it holds: see tools/offline.mjs.
import type { Runtime } from "@genavfx/core";
import type { ReactNode } from "react";
import type { Workspace } from "./workspace-links";

export interface WorkspacePage {
	/** Load what the page needs besides its code. */
	prepare?: () => Promise<void>;
	/** How many runtimes the page draws with. It disposes them when it closes. */
	runtimes?: number;
	show: (runtimes: Runtime[]) => ReactNode;
}
export const pages: Partial<Record<Workspace, () => Promise<WorkspacePage>>> = {
	Lab: () => import("./pages/lab"),
	VFX: () => import("./pages/vfx"),
	Combat: () => import("./pages/combat"),
	Scenes: () => import("./pages/scenes"),
	Survival: () => import("./pages/survival"),
	Character: () => import("./pages/character"),
};
