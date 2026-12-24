// Form for the emitters of a document. Every change goes to `edit` at once.
import type { ParticleDocument, ParticleEmitter } from "@genavfx/core";
import { make } from "./dom";
import { type Field, fieldGroups, volumes } from "./inspector-fields";

type Tree = Record<string, unknown>;

function read(emitter: ParticleEmitter, path: readonly string[]): unknown {
	let value: unknown = emitter;
	for (const key of path) value = (value as Tree | undefined)?.[key];
	return value;
}
function write(
	emitter: ParticleEmitter,
	path: readonly string[],
	value: unknown,
) {
	let target = emitter as unknown as Tree;
	// Turbulence is the only optional object.
	if (path[0] === "turbulence")
		target.turbulence ??= { strength: 0, frequency: 1 };
	for (const key of path.slice(0, -1)) target = target[key] as Tree;
	target[path[path.length - 1]] = value;
}

/**
 * Show a document in `root`.
 * @param edit Tries the changed document and returns the problem, if any.
 * @param reset Restores the preset.
 */
export function createInspector(
	root: HTMLElement,
	edit: (draft: ParticleDocument) => string | undefined,
	reset: () => void,
	report: (problem?: string) => void,
) {
	let draft: ParticleDocument;
	let problem: string | undefined;
	const opened = new Set<number>([0]);

	function changed(control: HTMLElement) {
		const empty = [
			...root.querySelectorAll<HTMLInputElement>("input[type=number]"),
		].find((box) => box.value === "");
		const next = empty
			? `${empty.getAttribute("aria-label")} needs a number`
			: edit(structuredClone(draft));
		if (!next)
			for (const box of root.querySelectorAll("[aria-invalid]"))
				box.removeAttribute("aria-invalid");
		// A second edit may be fine while the first problem is still there.
		else if (next !== problem) control.setAttribute("aria-invalid", "true");
		problem = next;
		report(problem);
	}
	/** Rebuild the form after a change that adds or removes fields. */
	function restructure(control: HTMLElement) {
		changed(control);
		const key = control.dataset.key;
		render();
		const same = root.querySelector<HTMLElement>(`[data-key="${key}"]`);
		if (problem) same?.setAttribute("aria-invalid", "true");
		same?.focus({ preventScroll: true });
	}

	function control(emitter: ParticleEmitter, index: number, field: Field) {
		const { label, path } = field;
		const name = `Emitter ${index + 1} ${label.toLowerCase()}`;
		const key = `${index}.${path.join(".")}`;
		const tag = <T extends HTMLElement>(element: T, suffix = ""): T => {
			element.setAttribute("aria-label", name + suffix);
			element.dataset.key = key + suffix.replace(" ", ".");
			return element;
		};
		const row = make("div", { className: "field" }, make("span", {}, label));
		const value = read(emitter, path);
		if (field.kind === "choice") {
			const list = tag(make("select"));
			list.append(...field.options.map((o) => new Option(o, o)));
			list.value = String(value);
			list.onchange = () => {
				if (path[0] === "volume") {
					const kind = list.value as keyof typeof volumes;
					emitter.volume = structuredClone(volumes[kind]);
					restructure(list);
				} else {
					write(emitter, path, list.value);
					changed(list);
				}
			};
			row.append(list);
		} else if (field.kind === "check") {
			const box = tag(make("input", { type: "checkbox", checked: !!value }));
			box.onchange = () => {
				write(emitter, path, box.checked);
				changed(box);
			};
			row.append(box);
		} else if (field.kind === "range") {
			const pair = [...((value as number[] | undefined) ?? [0, 0])];
			for (const [i, suffix] of [" minimum", " maximum"].entries()) {
				const box = tag(
					make("input", { type: "number", step: String(field.step) }),
					suffix,
				);
				box.value = String(pair[i]);
				box.oninput = () => {
					pair[i] = box.valueAsNumber;
					write(emitter, path, [...pair]);
					changed(box);
				};
				row.append(box);
			}
		} else {
			const { step, min = 0, max, fallback = 0 } = field;
			const now = String(value ?? fallback);
			const slider = tag(make("input", { type: "range" }), " slider");
			Object.assign(slider, { min, max, step, value: now });
			const box = tag(make("input", { type: "number", step: String(step) }));
			box.value = now;
			const apply = (from: HTMLInputElement, to: HTMLInputElement) => {
				to.value = from.value;
				write(emitter, path, from.valueAsNumber);
				changed(box);
			};
			slider.oninput = () => apply(slider, box);
			box.oninput = () => apply(box, slider);
			row.append(slider, box);
		}
		return row;
	}

	function colors(emitter: ParticleEmitter, index: number) {
		const picker = (value: string, name: string, key: string) => {
			const box = make("input", { type: "color", value });
			box.setAttribute("aria-label", `Emitter ${index + 1} ${name}`);
			box.dataset.key = `${index}.${key}`;
			return box;
		};
		const list = emitter.colors.map((color, i) => {
			const box = picker(color, `color ${i + 1}`, `color${i}`);
			box.oninput = () => {
				emitter.colors[i] = box.value;
				changed(box);
			};
			return box;
		});
		const count = (text: string, name: string, change: () => void) => {
			const button = make("button", { textContent: text, type: "button" });
			button.setAttribute("aria-label", `Emitter ${index + 1} ${name}`);
			button.dataset.key = `${index}.${name}`;
			button.onclick = () => {
				change();
				restructure(button);
			};
			return button;
		};
		const add = count("+", "add color", () =>
			emitter.colors.push(emitter.colors[emitter.colors.length - 1]),
		);
		const remove = count("−", "remove color", () => emitter.colors.pop());
		add.disabled = emitter.colors.length > 7;
		remove.disabled = emitter.colors.length < 2;
		const ends = make("input", {
			type: "checkbox",
			checked: !!emitter.endColor,
		});
		ends.setAttribute("aria-label", `Emitter ${index + 1} use end color`);
		ends.dataset.key = `${index}.ends`;
		ends.onchange = () => {
			if (ends.checked) emitter.endColor = emitter.colors[0];
			else delete emitter.endColor;
			restructure(ends);
		};
		const end = make(
			"div",
			{ className: "field" },
			make("span", {}, "End color"),
			ends,
		);
		if (emitter.endColor) {
			const box = picker(emitter.endColor, "end color", "end");
			box.oninput = () => {
				emitter.endColor = box.value;
				changed(box);
			};
			end.append(box);
		}
		return [
			make(
				"div",
				{ className: "field colors" },
				make("span", {}, "Colors"),
				...list,
				add,
				remove,
			),
			end,
		];
	}

	function render() {
		const undo = make("button", { textContent: "Reset to preset" });
		undo.id = "reset-preset";
		undo.onclick = reset;
		root.replaceChildren(
			make("div", { className: "row" }, make("strong", {}, draft.name), undo),
			...draft.emitters.map((emitter, index) => {
				const details = make(
					"details",
					{ open: opened.has(index) },
					make("summary", {}, `Emitter ${index + 1} · ${emitter.sprite}`),
				);
				details.ontoggle = () => {
					if (details.open) opened.add(index);
					else opened.delete(index);
				};
				for (const [title, fields] of fieldGroups(emitter)) {
					const group = make("fieldset", {}, make("legend", {}, title));
					group.append(...fields.map((f) => control(emitter, index, f)));
					if (title === "Look") group.append(...colors(emitter, index));
					details.append(group);
				}
				return details;
			}),
		);
	}

	return {
		/** Show another document. Edits work on a copy. */
		show(document: ParticleDocument, resettable: boolean) {
			if (draft?.id !== document.id) {
				opened.clear();
				opened.add(0);
			}
			draft = structuredClone(document);
			problem = undefined;
			render();
			(root.querySelector("#reset-preset") as HTMLElement).hidden = !resettable;
		},
	};
}
