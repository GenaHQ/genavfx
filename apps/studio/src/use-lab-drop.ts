// Lets a library item be dropped in the Lab. On the stage it lands on the
// ground under the pointer at the playhead, on the timeline it starts there.
import { type DragEvent, useRef } from "react";
import type { LibraryItem } from "./lab-library";
import type { useLabPreviewPlayback } from "./use-lab-preview-playback";

export function useLabDrop({
	item,
	insert,
	playback: { renderer, timeline, clock, end },
}: {
	/** The library item that is being dragged. */
	item: LibraryItem | null;
	insert: (
		item: LibraryItem,
		start: number,
		shift?: readonly [number, number],
	) => void;
	playback: ReturnType<typeof useLabPreviewPlayback>;
}) {
	/** Marks the time under the pointer on the timeline. */
	const line = useRef<HTMLDivElement>(null);
	function mark(share: number | null) {
		if (!line.current) return;
		line.current.hidden = share === null;
		if (share !== null) line.current.style.left = `${100 * share}%`;
	}
	/** Where the pointer is along the timeline, from 0 to 1. */
	function along(e: DragEvent) {
		const box = timeline.current?.getBoundingClientRect();
		if (!box?.width) return 0;
		return Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
	}
	function accept(e: DragEvent) {
		if (!item) return false;
		e.preventDefault();
		e.dataTransfer.dropEffect = "copy";
		return true;
	}
	return {
		line,
		stage: {
			onDragOver: accept,
			onDrop(e: DragEvent) {
				if (!item || !accept(e)) return;
				insert(
					item,
					clock.current.time,
					renderer.current?.ground(e.clientX, e.clientY) ?? undefined,
				);
			},
		},
		tracks: {
			onDragOver(e: DragEvent) {
				if (accept(e)) mark(along(e));
			},
			onDragLeave(e: DragEvent) {
				// Moving on to a band inside is not leaving.
				if (!e.currentTarget.contains(e.relatedTarget as Node | null))
					mark(null);
			},
			onDrop(e: DragEvent) {
				mark(null);
				if (item && accept(e)) insert(item, along(e) * end);
			},
		},
	};
}
