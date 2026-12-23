import {
	attacks as baseAttacks,
	Combo,
	elements,
	type FightStep,
	isFightStep,
	techniques,
	ultimateSkills,
} from "@genavfx/combat";
import { heroes } from "../../../apps/studio/src/hero-roster";
import {
	directorFields,
	moves,
	responseLabel,
	techniqueLabel,
} from "./cinema-director";
import { elementLabel } from "./element-types";
import { samplePlans } from "./sample-plans";
import "./fight-plans.css";

type Cast = readonly [number, number];
export const defaultHeroes: Cast = [0, 2];
function validCast(value: unknown): value is Cast {
	return (
		Array.isArray(value) &&
		value.length === 2 &&
		value.every((id) => Number.isInteger(id) && id >= 0 && id < heroes.length)
	);
}
const storage = "genavfx.combat.plans.v1";
function readPlans() {
	const plans = new Map<string, { steps: FightStep[]; cast: Cast }>();
	try {
		const entries = JSON.parse(localStorage.getItem(storage) ?? "[]");
		if (Array.isArray(entries))
			for (const entry of entries) {
				if (!Array.isArray(entry)) continue;
				const [name, steps, cast] = entry;
				if (
					typeof name === "string" &&
					name.trim() &&
					Array.isArray(steps) &&
					steps.length &&
					steps.every(isFightStep)
				)
					plans.set(name, {
						steps,
						cast: validCast(cast) ? cast : defaultHeroes,
					});
			}
	} catch {
		/* File URLs may disable storage. Editing still works in memory. */
	}
	return plans;
}
function get<T extends HTMLElement = HTMLButtonElement>(id: string) {
	return document.getElementById(id) as T;
}
const colors = ["Blue", "Red"];

export function fightPlans(
	seed: () => FightStep[],
	apply: (
		plan: Combo | undefined,
		index: number,
		cast?: [number, number],
	) => void,
) {
	const toggle = get("plans"),
		editor = get("plan-editor"),
		quick = get("quick");
	const list = get("sequence"),
		attacker = get<HTMLSelectElement>("fighter");
	const attack = get<HTMLSelectElement>("technique"),
		approach = get<HTMLSelectElement>("approach"),
		response = get<HTMLSelectElement>("response");
	const name = get<HTMLInputElement>("plan-name"),
		library = get<HTMLSelectElement>("plan-library");
	const save = get("save-plan"),
		load = get("load-plan"),
		status = get("plan-status");
	const selectors = [
		get<HTMLSelectElement>("blue-hero"),
		get<HTMLSelectElement>("red-hero"),
	] as const;
	for (const field of selectors) {
		for (const [id, [title]] of heroes.entries())
			field.add(new Option(title, String(id)));
		field.onchange = () => refresh(selected);
	}
	function setRoster(pair: readonly [number, number]) {
		for (const [i, field] of selectors.entries()) field.selectedIndex = pair[i];
	}
	setRoster(defaultHeroes);
	function roster(): [number, number] {
		return [selectors[0].selectedIndex, selectors[1].selectedIndex];
	}
	const director = directorFields();
	const element = get<HTMLSelectElement>("element");
	for (const key of elements) element.add(new Option(elementLabel(key), key));
	const saved = readPlans();
	const attacks = techniques();
	const samples = document.createElement("optgroup");
	samples.label = "Fight Plans";
	const personal = document.createElement("optgroup");
	personal.label = "Saved plans";
	const templates = new Map<HTMLOptionElement, FightStep[]>();
	for (const [title, steps] of Object.entries(samplePlans)) {
		const option = new Option(title, `sample:${title}`);
		samples.append(option);
		templates.set(option, steps);
	}
	library.append(samples, personal);
	let draft: FightStep[] = [],
		selected = 0,
		drag = -1;
	const opposing = get<HTMLSelectElement>("opposing-ultimate");
	const clash = get<HTMLOptionElement>("ultimate-response");
	for (const skill of ultimateSkills) opposing.add(new Option(skill, skill));
	const group = document.createElement("optgroup");
	group.label = "Ultimate Skills";
	const base = document.createElement("optgroup");
	base.label = "Base attacks";
	const variants = document.createElement("optgroup");
	variants.label = "Variants";
	attack.append(base, variants, group);
	for (const [index, item] of attacks.entries()) {
		const section = index < baseAttacks.length ? base : variants;
		const ultimate = index >= attacks.length - ultimateSkills.length;
		(ultimate ? group : section).append(new Option(item, item));
	}
	for (const key of saved.keys()) personal.append(new Option(key, key));
	function select(index: number) {
		selected = index;
		const step = draft[index];
		get("step-title").textContent = `Attack ${index + 1} / ${draft.length}`;
		attacker.value = String(step.attacker);
		attack.value = step.attack;
		element.value = step.element ?? "";
		approach.value = step.dash ? "Dash" : "Step";
		get("response-label").textContent = `${colors[1 - step.attacker]} response`;
		clash.disabled = !ultimateSkills.some((name) => name === step.attack);
		response.value = step.opposingUltimate ? "ultimate" : step.outcome;
		get("opponent-field").hidden = !step.opposingUltimate;
		get("opponent-label").textContent = `${colors[1 - step.attacker]} ultimate`;
		opposing.value =
			step.opposingUltimate ??
			ultimateSkills[step.attack === ultimateSkills[0] ? 1 : 0];
		for (const option of Array.from(attack.options))
			option.disabled = !!step.opposingUltimate && option.parentNode !== group;
		director.set(step);
		get("up-step").disabled = !index;
		get("down-step").disabled = index === draft.length - 1;
		get("remove-step").disabled = draft.length === 1;
		for (const [i, button] of Array.from(list.children).entries())
			button.setAttribute("aria-pressed", String(i === index));
		const row = list.children[index] as HTMLElement;
		const offset =
			row.getBoundingClientRect().top - list.getBoundingClientRect().top;
		if (offset < 0) list.scrollTop += offset;
		else if (offset + row.offsetHeight > list.clientHeight)
			list.scrollTop += offset + row.offsetHeight - list.clientHeight;
	}
	function move(from: number, to: number) {
		if (from === to || from < 0 || to < 0 || to >= draft.length) return;
		draft.splice(to, 0, ...draft.splice(from, 1));
		refresh(to);
	}
	function refresh(index: number) {
		const plan = new Combo(draft);
		status.textContent = "";
		list.replaceChildren(
			...plan.beats.map((beat, i) => {
				const b = document.createElement("button");
				b.draggable = true;
				b.dataset.side = String(beat.attacker);
				const number = document.createElement("span");
				number.textContent = String(i + 1);
				const label = document.createElement("div");
				label.textContent = techniqueLabel(beat);
				const info = document.createElement("small");
				info.textContent = [
					colors[beat.attacker],
					beat.action ? moves[beat.action] : beat.dash ? "Dash" : "Step",
					beat.counter ? "Counter" : "",
					responseLabel(beat),
					beat.element ? elementLabel(beat.element) : "",
				]
					.filter(Boolean)
					.join(" · ");
				label.append(info);
				b.append(number, label);
				b.onclick = () => {
					select(i);
					apply(plan, i, roster());
				};
				b.ondragstart = (e) => {
					drag = i;
					e.dataTransfer?.setData("text/plain", String(i));
				};
				b.ondragover = (e) => {
					if (drag >= 0) {
						e.preventDefault();
						b.classList.add("drop");
					}
				};
				b.ondragleave = () => b.classList.remove("drop");
				b.ondragend = () => {
					drag = -1;
					b.classList.remove("drop");
				};
				b.ondrop = (e) => {
					e.preventDefault();
					b.classList.remove("drop");
					move(drag, i);
					drag = -1;
				};
				return b;
			}),
		);
		select(index);
		for (const field of selectors) {
			const portrait = field.previousElementSibling as HTMLElement;
			portrait.style.backgroundPositionX = `${field.selectedIndex * 20}%, center`;
		}
		apply(plan, index, roster());
	}
	toggle.onclick = () => {
		const open = editor.hidden;
		toggle.setAttribute("aria-pressed", String(open));
		editor.hidden = !open;
		quick.hidden = open;
		if (!open) {
			apply(undefined, 0);
			return;
		}
		if (!draft.length) draft = seed();
		refresh(selected);
	};
	for (const field of [
		attacker,
		attack,
		approach,
		response,
		opposing,
		element,
		...director.fields,
	])
		field.onchange = () => {
			draft[selected] = {
				...director.read(),
				element: (element.value as FightStep["element"]) || undefined,
				attacker: attacker.value === "0" ? 0 : 1,
				attack: attacks[attack.selectedIndex],
				dash: approach.value === "Dash",
				outcome:
					response.value === "ultimate"
						? "clash"
						: (response.value as FightStep["outcome"]),
				opposingUltimate:
					response.value === "ultimate"
						? ultimateSkills[opposing.selectedIndex]
						: undefined,
			};
			refresh(selected);
			if (field.closest("#director")) {
				const cinema = get("cinema");
				if (cinema.getAttribute("aria-pressed") !== "true") cinema.click();
			}
		};
	get("add-step").onclick = () => {
		draft.splice(selected + 1, 0, { ...draft[selected] });
		refresh(selected + 1);
	};
	get("remove-step").onclick = () => {
		draft.splice(selected, 1);
		refresh(Math.min(selected, draft.length - 1));
	};
	get("up-step").onclick = () => move(selected, selected - 1);
	get("down-step").onclick = () => move(selected, selected + 1);
	name.oninput = () => {
		save.disabled = !name.value.trim();
		save.textContent = saved.has(name.value.trim()) ? "Update" : "Save";
		status.textContent = "";
	};
	library.onchange = () => {
		load.disabled = !library.value;
	};
	load.onclick = () => {
		const sample = templates.get(library.selectedOptions[0]);
		const personalPlan = sample ? undefined : saved.get(library.value);
		const steps = sample ?? personalPlan?.steps;
		if (!steps) return;
		setRoster(personalPlan?.cast ?? defaultHeroes);
		draft = structuredClone(steps);
		name.value = sample ? "" : library.value;
		name.dispatchEvent(new Event("input"));
		refresh(0);
	};
	save.onclick = () => {
		const key = name.value.trim();
		if (!saved.has(key)) personal.append(new Option(key, key));
		saved.set(key, { steps: structuredClone(draft), cast: roster() });
		library.selectedIndex = 1 + templates.size + [...saved.keys()].indexOf(key);
		load.disabled = false;
		save.textContent = "Update";
		try {
			localStorage.setItem(
				storage,
				JSON.stringify(
					[...saved].map(([title, { steps, cast }]) => [title, steps, cast]),
				),
			);
			status.textContent = "Saved";
		} catch {
			status.textContent = "Saved for this session only";
		}
	};
	return (index: number) => {
		if (editor.hidden) return;
		for (const [i, b] of Array.from(list.children).entries())
			b.classList.toggle("playing", i === index);
	};
}
