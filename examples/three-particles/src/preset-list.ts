// Searchable list of effects.
import type { ParticleDocument } from "@genavfx/core";
import { $, input, make, select } from "./dom";

export function createPresetList(
	documents: Map<string, ParticleDocument>,
	choose: (id: string) => void,
) {
	let selected = "";
	function render() {
		const query = input("search").value.trim().toLowerCase();
		const category = select("category").value;
		const items = [...documents.values()].filter(
			(d) =>
				(!category || d.category === category) &&
				`${d.name} ${d.category}`.toLowerCase().includes(query),
		);
		$("list").replaceChildren(
			...items.map((d) => {
				const button = make(
					"button",
					{ onclick: () => choose(d.id) },
					d.name,
					make("small", { textContent: d.category }),
				);
				button.dataset.effect = d.id;
				button.setAttribute("aria-pressed", String(d.id === selected));
				return make("li", {}, button);
			}),
		);
	}
	function refresh(id: string) {
		selected = id;
		// Rebuilding the list would drop the keyboard focus.
		const focused = (document.activeElement as HTMLElement)?.dataset.effect;
		const current = select("category").value;
		const names = new Set([...documents.values()].map((d) => d.category));
		select("category").replaceChildren(
			new Option("All", ""),
			...[...names].sort().map((c) => new Option(c, c)),
		);
		select("category").value = names.has(current) ? current : "";
		render();
		if (focused)
			$("list")
				.querySelector<HTMLElement>(`[data-effect="${focused}"]`)
				?.focus({ preventScroll: true });
	}
	input("search").oninput = select("category").onchange = render;
	return { refresh };
}
