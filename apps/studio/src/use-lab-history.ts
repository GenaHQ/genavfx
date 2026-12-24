// Keeps the Lab document, its selected layer and its undo history.
import type { DocumentVFX } from "@genavfx/core";
import { useCallback, useState } from "react";
import {
	editHistory,
	type LabEdit,
	openHistory,
	saveHistory,
	selectInHistory,
	stepHistory,
} from "./lab-history";

export function useLabHistory(first: DocumentVFX) {
	const [history, update] = useState(() => openHistory(first));
	const { doc, index } = history.list[history.at];
	const edit = useCallback((change: LabEdit, run?: string, within?: number) => {
		const time = Date.now();
		update((h) => editHistory(h, change, time, run, within));
	}, []);
	const move = useCallback(
		(by: number) => update((h) => stepHistory(h, by)),
		[],
	);
	const select = useCallback(
		(layer: number) => update((h) => selectInHistory(h, layer)),
		[],
	);
	const replace = useCallback(
		(next: DocumentVFX) => update(openHistory(next)),
		[],
	);
	return {
		doc,
		index,
		edit,
		move,
		select,
		replace,
		saved: () => update((h) => saveHistory(h, doc)),
		dirty: doc !== history.clean,
		canUndo: history.at > 0,
		canRedo: history.at < history.list.length - 1,
	};
}
