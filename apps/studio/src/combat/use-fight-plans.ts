// State of the Fight Plans editor: the plan being edited, the fighters and the
// plans that can be loaded. Every change goes to the stage at once.
import { Combo, type FightStep } from "@genavfx/combat";
import { useState } from "react";
import { directed } from "./cinema-director";
import {
	type Cast,
	defaultHeroes,
	readPlans,
	writePlans,
} from "./fight-plan-storage";
import { samplePlans } from "./sample-plans";

interface Draft {
	steps: FightStep[];
	plan?: Combo;
	selected: number;
}
/** Tell the bundled plans from the saved ones among the choices of the library. */
export const samplePrefix = "sample:";
export const savedPrefix = "saved:";
const samples = new Map(
	Object.entries(samplePlans).map(([name, steps]) => [
		samplePrefix + name,
		steps,
	]),
);
export type FightPlans = ReturnType<typeof useFightPlans>;

export function useFightPlans({
	seed,
	show,
	leave,
}: {
	/** The steps a first plan starts with. */
	seed: () => FightStep[];
	show: (plan: Combo, index: number, cast: Cast) => void;
	leave: () => void;
}) {
	const [open, setOpen] = useState(false);
	const [draft, setDraft] = useState<Draft>({ steps: [], selected: 0 });
	const [cast, setCast] = useState(defaultHeroes);
	const [saved, setSaved] = useState(readPlans);
	const [choice, setChoice] = useState("");
	const [name, setName] = useState("");
	const [status, setStatus] = useState("");
	const { steps, selected } = draft;
	const key = name.trim();

	function apply(next: FightStep[], index: number, heroes = cast) {
		// Without a stage there is no first plan to edit.
		if (!next.length) return;
		const plan = new Combo(next);
		setDraft({ steps: next, plan, selected: index });
		setCast(heroes);
		setStatus("");
		show(plan, index, heroes);
	}
	return {
		open,
		steps,
		/** The beats of the plan being edited. Empty until the editor opens. */
		beats: draft.plan?.beats ?? [],
		selected,
		cast,
		saved: [...saved.keys()],
		choice,
		choose: setChoice,
		name,
		rename(next: string) {
			setName(next);
			setStatus("");
		},
		canSave: !!key && !!steps.length,
		/** Whether saving would replace a plan of the same name. */
		replaces: saved.has(key),
		status,
		toggle() {
			setOpen(!open);
			if (open) return leave();
			apply(steps.length ? steps : seed(), selected);
		},
		setHero(side: number, hero: number) {
			apply(steps, selected, side ? [cast[0], hero] : [hero, cast[1]]);
		},
		select(index: number) {
			if (!draft.plan) return;
			setDraft({ ...draft, selected: index });
			show(draft.plan, index, cast);
		},
		change(change: Partial<FightStep>) {
			apply(
				steps.map((step, i) =>
					i === selected ? { ...directed(step), ...change } : step,
				),
				selected,
			);
		},
		add() {
			if (!steps.length) return;
			const at = selected + 1;
			apply(
				[...steps.slice(0, at), { ...steps[selected] }, ...steps.slice(at)],
				at,
			);
		},
		remove() {
			const next = steps.filter((_, i) => i !== selected);
			apply(next, Math.min(selected, next.length - 1));
		},
		move(from: number, to: number) {
			if (from === to || from < 0 || to < 0 || to >= steps.length) return;
			const next = steps.filter((_, i) => i !== from);
			next.splice(to, 0, steps[from]);
			apply(next, to);
		},
		load() {
			const sample = samples.get(choice);
			const title = sample ? "" : choice.slice(savedPrefix.length);
			const plan = sample
				? { steps: sample, cast: defaultHeroes }
				: saved.get(title);
			if (!plan) return;
			setName(title);
			apply(plan.steps, 0, plan.cast);
		},
		save() {
			const next = new Map(saved).set(key, { steps, cast });
			setSaved(next);
			setChoice(savedPrefix + key);
			setStatus(writePlans(next) ? "Saved" : "Saved for this session only");
		},
	};
}
