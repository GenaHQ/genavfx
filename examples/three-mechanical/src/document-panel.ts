// Tabs beside the preview: settings, the particle document as JSON, and the usage example.
import type { ParticleDocument } from "@genavfx/core";
import { $, input } from "./dom";

/** Show a problem, or clear it. */
export function report(problem = "") {
	$("message").textContent = problem;
}
function wireTabs() {
	const tabs = [...document.querySelectorAll<HTMLElement>("[role=tab]")];
	const open = (tab: HTMLElement) => {
		for (const other of tabs) {
			const active = other === tab;
			other.setAttribute("aria-selected", String(active));
			other.tabIndex = active ? 0 : -1;
			$(other.getAttribute("aria-controls") as string).hidden = !active;
		}
	};
	for (const [i, tab] of tabs.entries()) {
		tab.onclick = () => open(tab);
		tab.onkeydown = (event) => {
			const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
			if (!step) return;
			const next = tabs[(i + step + tabs.length) % tabs.length];
			open(next);
			next.focus();
		};
	}
}
const readable = (error: unknown) =>
	(error instanceof Error ? error.message : String(error)).replace(
		/ at line \d+ column \d+$/,
		"",
	);

/**
 * @param load Defines a document in the stage and throws when it is invalid.
 * @param restore Puts the bundled document back.
 */
export function createDocumentPanel(
	load: (document: ParticleDocument) => void,
	restore: () => void,
) {
	const editor = $<HTMLTextAreaElement>("json");
	const example = $<HTMLTextAreaElement>("example");
	let id = "";
	function apply(text: string, name?: string) {
		try {
			const value: unknown = JSON.parse(text);
			if (typeof value !== "object" || !value || Array.isArray(value))
				throw Error("A particle document is a JSON object with emitters.");
			const next = value as ParticleDocument;
			if (next.id !== id)
				throw Error(`This effect plays "${id}". Keep that id in the document.`);
			load(next);
			report();
		} catch (error) {
			report(name ? `${name}: ${readable(error)}` : readable(error));
		}
	}
	wireTabs();
	$("apply").onclick = () => apply(editor.value);
	$("original").onclick = () => {
		restore();
		report();
	};
	$("save").onclick = () => {
		const link = document.createElement("a");
		link.href = URL.createObjectURL(
			new Blob([editor.value], { type: "application/json" }),
		);
		link.download = `${id}.particles.json`;
		link.click();
		URL.revokeObjectURL(link.href);
	};
	input("open").onchange = async () => {
		const file = input("open").files?.[0];
		if (!file) return;
		const text = await file.text();
		// Choosing the same file again must fire once more.
		input("open").value = "";
		apply(text, file.name);
	};
	$("copy").onclick = async () => {
		try {
			await navigator.clipboard.writeText(example.value);
			$("copied").textContent = "Copied";
		} catch {
			example.focus();
			example.select();
			$("copied").textContent = "Selected. Copy it with your keyboard.";
		}
	};
	return {
		/** Show the document of the effect, or that it has none. */
		show(document?: ParticleDocument) {
			id = document?.id ?? "";
			$("source-note").textContent = document
				? `Particles of this effect: ${document.name}`
				: "This effect draws lines only and has no particle document.";
			editor.value = document ? JSON.stringify(document, null, 2) : "";
			for (const name of ["apply", "original", "save"])
				$<HTMLButtonElement>(name).disabled = !document;
			input("open").disabled = editor.readOnly = !document;
		},
		showUsage(text: string) {
			if (example.value === text) return;
			example.value = text;
			$("copied").textContent = "";
		},
	};
}
