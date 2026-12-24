// My FX: the compositions kept in this browser, newest first. A name is kept
// once, so saving it again replaces the older one.
import { Composition, type DocumentVFX } from "@genavfx/core";
import { useState } from "react";

const storage = "genavfx.lab.fx.v1";

/** A stored entry as the runtime reads it, or null when it is not valid. */
function checked(entry: unknown): DocumentVFX | null {
	try {
		const composition = new Composition(JSON.stringify(entry));
		try {
			return JSON.parse(composition.serialize());
		} finally {
			composition.free();
		}
	} catch {
		return null;
	}
}

function read(): DocumentVFX[] {
	try {
		const entries = JSON.parse(localStorage.getItem(storage) ?? "[]");
		return Array.isArray(entries)
			? entries.map(checked).filter((doc) => doc !== null)
			: [];
	} catch {
		// File URLs may disable storage. Saving still works for this session.
		return [];
	}
}

/** Whether the browser kept the list. */
function write(list: DocumentVFX[]) {
	try {
		localStorage.setItem(storage, JSON.stringify(list));
		return true;
	} catch {
		return false;
	}
}

export function useLabFx() {
	const [saved, setSaved] = useState(read);
	const [status, setStatus] = useState("");
	const [deleted, setDeleted] = useState<DocumentVFX | null>(null);
	const without = (name: string) => saved.filter((doc) => doc.name !== name);
	function keep(list: DocumentVFX[], done: string) {
		setSaved(list);
		setStatus(write(list) ? done : `${done} for this session only`);
	}
	return {
		saved,
		status,
		/** The entry that was deleted last, until something else happens. */
		deleted,
		save(doc: DocumentVFX) {
			setDeleted(null);
			keep([doc, ...without(doc.name)], "Saved");
		},
		remove(name: string) {
			setDeleted(saved.find((doc) => doc.name === name) ?? null);
			keep(without(name), "Deleted");
		},
		restore() {
			if (!deleted) return;
			setDeleted(null);
			keep([deleted, ...without(deleted.name)], "Restored");
		},
	};
}
