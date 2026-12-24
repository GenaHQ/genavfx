// The workspaces, in the order of the menu, and where each of them lives.
// A server gives each one a path. A built page is a single file that links to
// the others beside it, from disk and on the project site alike.
import titles from "./workspaces.json";

export type Workspace = keyof typeof titles;
export const workspaces = Object.keys(titles) as Workspace[];
export const workspaceTitle = (name: Workspace) => titles[name];

const pathOf = (name: Workspace) =>
	name === "VFX" ? "/" : `/${name.toLowerCase()}`;
const fileOf = (name: Workspace) =>
	name === "VFX" ? "GenaVFX.html" : `GenaVFX-${name}.html`;

/** The workspace at a path. VFX is the one at the root. */
export function workspaceAt(path: string): Workspace {
	const at = path.toLowerCase().replace(/\/$/, "");
	return (
		workspaces.find(
			(name) =>
				at.endsWith(`/${fileOf(name).toLowerCase()}`) ||
				(name !== "VFX" && at.endsWith(pathOf(name))),
		) ?? "VFX"
	);
}

/** The link to a workspace from the page that is open. */
export function workspaceHref(name: Workspace) {
	return location.protocol === "file:" || location.pathname.endsWith(".html")
		? `./${fileOf(name)}`
		: pathOf(name);
}

/** Bring the open workspace's tab into view where the tabs scroll sideways. */
export function revealCurrentTab() {
	document
		.querySelector(".workspace-nav > [aria-current]")
		?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
