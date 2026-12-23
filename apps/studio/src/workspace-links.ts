// Where each workspace lives, as seen from the page that is open.
// Built pages are single files that link to one another by repository path,
// from disk and on the project site alike. One server can also hold every
// workspace under a path of its own. While developing, each app has its own
// dev server on neighbouring ports: Studio first, Combat two above it and
// Character three above it.
export const workspaces = [
	"Lab",
	"VFX",
	"Combat",
	"Scenes",
	"Survival",
	"Character",
] as const;
export type Workspace = (typeof workspaces)[number];
/** The app that serves a workspace. Studio serves four of them. */
export type WorkspaceApp = "Studio" | "Combat" | "Character";

const ports: Record<WorkspaceApp, number> = {
	Studio: 0,
	Combat: 2,
	Character: 3,
};
const files: Record<Workspace, string> = {
	Lab: "apps/studio/dist/GenaVFX-Lab.html",
	VFX: "apps/studio/dist/GenaVFX.html",
	Combat: "examples/three-combat/dist/GenaVFX-Combat.html",
	Scenes: "apps/studio/dist/GenaVFX-Scenes.html",
	Survival: "apps/studio/dist/GenaVFX-Survival.html",
	Character: "examples/three-character/dist/GenaVFX-Character.html",
};
const paths: Record<Workspace, string> = {
	Lab: "/lab",
	VFX: "/",
	Combat: "/combat/",
	Scenes: "/scenes",
	Survival: "/survival",
	Character: "/character/",
};
const appOf = (name: Workspace): WorkspaceApp =>
	name === "Combat" || name === "Character" ? name : "Studio";

/** The link to `name` from a page that `from` serves. */
export function workspaceHref(name: Workspace, from: WorkspaceApp) {
	const to = appOf(name);
	if (location.protocol === "file:" || location.pathname.endsWith(".html"))
		return to === from
			? `./${files[name].split("/").pop()}`
			: `../../../${files[name]}`;
	if (!import.meta.env.DEV) return paths[name];
	const url = new URL(to === "Studio" ? paths[name] : "/", location.href);
	url.port = String(Number(location.port) - ports[from] + ports[to]);
	return url.href;
}

/** Bring the open workspace's tab into view where the tabs scroll sideways. */
export function revealCurrentTab() {
	document
		.querySelector(".workspace-nav > [aria-current]")
		?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

/** Point the static workspace links of a plain HTML page at the right place. */
export function linkWorkspaces(from: WorkspaceApp) {
	revealCurrentTab();
	// A built page already links by repository path in its own markup.
	if (location.protocol === "file:" || location.pathname.endsWith(".html"))
		return;
	for (const a of document.querySelectorAll<HTMLAnchorElement>(
		"a[data-workspace]",
	))
		a.href = workspaceHref(a.dataset.workspace as Workspace, from);
}
