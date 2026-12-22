// Undo and redo history for the effect being edited.
import type { Effect, Runtime } from "@genavfx/core";
import { useCallback, useState } from "react";
import { initial } from "./studio-draft-storage";

export function useEffectHistory(runtime: Runtime) {
	const [history, setHistory] = useState(() => ({
		list: [initial(runtime)],
		index: 0,
	}));
	const { list, index } = history;
	const effect = list[index];
	function edit(next: Effect) {
		if (JSON.stringify(next) === JSON.stringify(effect)) return;
		const past = list.slice(0, index + 1).slice(-100);
		setHistory({ list: [...past, next], index: past.length });
	}
	const move = useCallback((direction: number) => {
		setHistory((h) => ({
			...h,
			index: Math.max(0, Math.min(h.index + direction, h.list.length - 1)),
		}));
	}, []);
	return { list, index, effect, edit, move };
}
