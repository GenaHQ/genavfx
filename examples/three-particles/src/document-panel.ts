// Tabs beside the preview: inspector, JSON with import and export, and the usage example.
import type { ParticleDocument } from "@genavfx/core";
import { $, input } from "./dom";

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

/** Show a problem, or clear it. */
export function report(problem?: string) {
	$("message").textContent = problem ?? "";
}

/** Read a document from text. The stage checks the values afterwards. */
function parse(text: string): ParticleDocument {
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch (error) {
		throw Error(`This is not valid JSON. ${(error as Error).message}`);
	}
	if (typeof value !== "object" || !value || Array.isArray(value))
		throw Error("A particle document is a JSON object with emitters.");
	return value as ParticleDocument;
}

/** The parser counts lines in compact text that nobody sees. */
export const readable = (error: unknown) =>
	(error instanceof Error ? error.message : String(error)).replace(
		/ at line \d+ column \d+$/,
		"",
	);

/** @param load Tries a document and throws when it is invalid. */
export function createDocumentPanel(load: (d: ParticleDocument) => void) {
	const editor = $<HTMLTextAreaElement>("json");
	const example = $<HTMLTextAreaElement>("example");
	let id = "";
	function apply(text: string, name?: string) {
		try {
			load(parse(text));
			report();
		} catch (error) {
			report(name ? `${name}: ${readable(error)}` : readable(error));
		}
	}
	wireTabs();
	$("apply").onclick = () => apply(editor.value);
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
		show(document: ParticleDocument) {
			id = document.id;
			editor.value = JSON.stringify(document, null, 2);
		},
		showUsage(text: string) {
			if (example.value === text) return;
			example.value = text;
			$("copied").textContent = "";
		},
	};
}
