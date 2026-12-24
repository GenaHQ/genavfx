// Opens workspaces inside the page that is already loaded. The menu, Back and
// Forward change the workspace in place, so its code, models and Wasm load once.
import { createRuntime } from "@genavfx/core";
import { type MouseEvent, type ReactNode, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import {
	type Workspace,
	workspaceAt,
	workspaceHref,
	workspaceTitle,
} from "./workspace-links";
import { WorkspaceNav } from "./workspace-nav";
import { pages, type WorkspacePage } from "./workspace-pages";

/** How long a change may take before the loading text replaces the old page. */
const patience = 200;
const available = Object.keys(pages) as Workspace[];
let root: Root;
let current: Workspace;
const menus = new Set<() => void>();
/** Counts the changes. One that a later change overtook must not show. */
let latest = 0;
let wasm: Promise<void> | undefined;
const loading = new Map<Workspace, Promise<WorkspacePage>>();

function watch(menu: () => void) {
	menus.add(menu);
	return () => menus.delete(menu);
}
/** The workspace that is open, or about to be. */
export const useWorkspace = () => useSyncExternalStore(watch, () => current);

/** Let the browser draw what has changed. Hidden tabs do not draw. */
const drawn = () =>
	new Promise<void>((resolve) => {
		setTimeout(resolve, 100);
		requestAnimationFrame(() => setTimeout(resolve));
	});

/** The workspace in the address bar. */
function asked(): Workspace {
	const name = workspaceAt(location.pathname);
	// A standalone file holds one workspace, whatever name it was saved under.
	return available.includes(name) ? name : available[0];
}

/** Load the Wasm that every runtime shares. */
function loadWasm(): Promise<void> {
	if (!wasm) {
		wasm = createRuntime().then((runtime) => runtime.disposeRuntime());
		wasm.catch(() => {
			wasm = undefined;
		});
	}
	return wasm;
}

async function fetchPage(name: Workspace): Promise<WorkspacePage> {
	const [page] = await Promise.all([pages[name]?.(), loadWasm()]);
	if (!page) throw Error(`No workspace named ${name}`);
	await page.prepare?.();
	return page;
}

/** Load all that a workspace needs. The next call returns the same result. */
function load(name: Workspace): Promise<WorkspacePage> {
	const known = loading.get(name);
	if (known) return known;
	const result = fetchPage(name);
	loading.set(name, result);
	// A failed download may work the next time.
	result.catch(() => loading.delete(name));
	return result;
}

function show(node: ReactNode, focus: boolean) {
	const old = document.querySelectorAll<HTMLCanvasElement>("#root canvas");
	flushSync(() => root.render(node));
	// Browsers allow only a few WebGL contexts and free those of a removed
	// canvas late, so give them back now.
	for (const canvas of old)
		canvas
			.getContext("webgl2")
			?.getExtension("WEBGL_lose_context")
			?.loseContext();
	scrollTo(0, 0);
	if (focus)
		document
			.querySelector<HTMLElement>(".workspace-nav > [aria-current]")
			?.focus();
}

async function open(name: Workspace, focus = false) {
	const ticket = ++latest;
	const first = ticket === 1;
	current = name;
	document.title = workspaceTitle(name);
	for (const menu of menus) menu();
	const wait = () => {
		if (ticket === latest)
			show(
				<main className="frame">
					<WorkspaceNav />
					<div className="frame-body">Loading GenaVFX…</div>
				</main>,
				focus,
			);
	};
	if (first) wait();
	const timer = first ? 0 : setTimeout(wait, patience);
	try {
		// Building a workspace keeps the browser busy, so mark its tab first.
		const [page] = await Promise.all([load(name), drawn()]);
		if (ticket !== latest) return;
		const runtimes = await Promise.all(
			Array.from({ length: page.runtimes ?? 0 }, () => createRuntime()),
		);
		if (ticket === latest) show(page.show(runtimes), focus);
		else for (const runtime of runtimes) runtime.disposeRuntime();
	} catch (error) {
		if (ticket !== latest) return;
		// A new release of the site replaces the files this page would load, so
		// start over from the address, which already names the workspace.
		if (first) root.render(<div role="alert">{String(error)}</div>);
		else location.reload();
	} finally {
		clearTimeout(timer);
	}
}

/** Open a workspace from a click on its link, unless the browser should. */
export function follow(event: MouseEvent, name: Workspace) {
	if (
		// Links between standalone files lead to another document.
		!available.includes(name) ||
		event.button !== 0 ||
		event.ctrlKey ||
		event.metaKey ||
		event.shiftKey ||
		event.altKey
	)
		return;
	event.preventDefault();
	if (name === current) return;
	history.pushState(null, "", workspaceHref(name));
	// A click without a count came from the keyboard, which keeps its place.
	void open(name, event.detail === 0);
}

/** Fetch the other workspaces while the browser is idle. */
async function loadOthers() {
	const { connection } = navigator as { connection?: { saveData?: boolean } };
	if (connection?.saveData) return;
	for (const name of available) {
		await new Promise((resolve) => {
			if ("requestIdleCallback" in window)
				requestIdleCallback(resolve, { timeout: 2000 });
			else setTimeout(resolve, 500);
		});
		await load(name).catch(() => {});
	}
}

export async function start(element: HTMLElement) {
	root = createRoot(element);
	addEventListener("popstate", () => {
		const name = asked();
		if (name !== current) void open(name);
	});
	await open(asked());
	await loadOthers();
}
