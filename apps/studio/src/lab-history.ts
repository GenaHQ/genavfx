// Undo history of the Lab document. Pure functions, so tests can run them
// without a page. The hook in use-lab-history.ts keeps one in React state.
import type { DocumentVFX } from "@genavfx/core";

type Entry = {
	doc: DocumentVFX;
	/** Selected layer. */
	index: number;
	/** Names the run of edits this entry collects, such as one field or one drag. */
	run?: string;
	time: number;
};
export type LabHistory = {
	list: Entry[];
	at: number;
	/** Document as it was opened or last saved. */
	clean: DocumentVFX;
};
export type LabEdit = (
	doc: DocumentVFX,
	index: number,
) => { doc: DocumentVFX; index?: number };

const depth = 100;
/** Edits of one field this close together, in milliseconds, undo as one step. */
export const pause = 1000;

export function openHistory(doc: DocumentVFX): LabHistory {
	return { list: [{ doc, index: 0, time: 0 }], at: 0, clean: doc };
}

/** Apply an edit. It joins the last step when both belong to the same run. */
export function editHistory(
	history: LabHistory,
	change: LabEdit,
	time: number,
	run?: string,
	within = pause,
): LabHistory {
	const { list, at, clean } = history;
	const now = list[at];
	const next = change(now.doc, now.index);
	if (JSON.stringify(next.doc) === JSON.stringify(now.doc)) return history;
	const joins =
		run !== undefined &&
		run === now.run &&
		time - now.time <= within &&
		// Undo has to be able to return to what was saved.
		now.doc !== clean;
	const past = list.slice(0, joins ? at : at + 1).slice(-depth);
	return {
		list: [
			...past,
			{ doc: next.doc, index: next.index ?? now.index, run, time },
		],
		at: past.length,
		clean,
	};
}

/** Undo with -1 and redo with 1. Stops at either end. */
export function stepHistory(history: LabHistory, by: number): LabHistory {
	const at = Math.max(0, Math.min(history.at + by, history.list.length - 1));
	return at === history.at ? history : { ...history, at };
}

/** Select a layer. This is not a step of its own. */
export function selectInHistory(history: LabHistory, index: number) {
	const list = [...history.list];
	list[history.at] = { ...list[history.at], index };
	return { ...history, list };
}

export function saveHistory(history: LabHistory, doc: DocumentVFX) {
	return { ...history, clean: doc };
}
