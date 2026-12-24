// Lets the pointer edit on the Lab stage: a click selects the layer under it
// and the handles place the selected layer.
import { Composition, type DocumentVFX, type Layer } from "@genavfx/core";
import type { LabHandleMode } from "@genavfx/three/lab";
import { useCallback, useEffect, useRef } from "react";
import type { LabEdit } from "./lab-history";
import type { useLabPreviewPlayback } from "./use-lab-preview-playback";

export type LabTool = "select" | LabHandleMode;

/** Pointer travel in pixels up to which a press still counts as a click. */
const slack = 4;
/** Time in milliseconds the outline marks a layer that was just selected. */
const marked = 1200;

function alone(layer: Layer) {
	return new Composition(
		JSON.stringify({ version: 1, name: layer.kind, layers: [layer] }),
	);
}

export function useLabStageTools({
	doc,
	index,
	tool,
	select,
	edit,
	report,
	playback: { canvas, renderer, clock, mark },
}: {
	doc: DocumentVFX;
	index: number;
	tool: LabTool;
	select: (index: number) => void;
	edit: (change: LabEdit, run?: string, within?: number) => void;
	report: (error: string) => void;
	playback: ReturnType<typeof useLabPreviewPlayback>;
}) {
	const layer = doc.layers.at(index);
	const latest = useRef(doc);
	const drags = useRef(0);
	useEffect(() => {
		latest.current = doc;
	}, [doc]);
	useEffect(() => {
		renderer.current?.showHandles(
			tool === "select" ? "translate" : tool,
			tool !== "select" && layer ? layer : null,
		);
	}, [renderer, tool, layer]);

	/** Select a layer and outline it for a moment. */
	const choose = useCallback(
		(next: number) => {
			select(next);
			const clip = alone(latest.current.layers[next]);
			const until = performance.now() + marked;
			mark.current?.free();
			mark.current = {
				sample: (now, time) => (now < until ? clip.seek(time) : null),
				free: () => clip.free(),
			};
		},
		[mark, select],
	);

	useEffect(() => {
		const element = canvas.current;
		const view = renderer.current;
		if (!element || !view) return;
		view.onPlace = (change, done) => {
			mark.current?.free();
			mark.current = null;
			// One drag is one step to undo, however long it is held.
			edit(
				(doc, index) => ({
					doc: {
						...doc,
						layers: doc.layers.map((l, i) =>
							i === index ? { ...l, ...change } : l,
						),
					},
				}),
				`drag ${drags.current}`,
				Number.POSITIVE_INFINITY,
			);
			if (done) drags.current++;
		};
		let press: { id: number; x: number; y: number } | null = null;
		function down(e: PointerEvent) {
			press =
				e.isPrimary && e.button === 0 && !view?.handleActive
					? { id: e.pointerId, x: e.clientX, y: e.clientY }
					: null;
		}
		function up(e: PointerEvent) {
			const start = press;
			press = null;
			if (
				!view ||
				start?.id !== e.pointerId ||
				Math.hypot(e.clientX - start.x, e.clientY - start.y) > slack
			)
				return;
			const { time, view: options } = clock.current;
			try {
				const frames = latest.current.layers.map((layer) => {
					const clip = alone(layer);
					try {
						return clip.seek(time);
					} finally {
						clip.free();
					}
				});
				const found = view.pick(e.clientX, e.clientY, frames, time, options);
				if (found >= 0) choose(found);
			} catch (error) {
				report(String(error));
			}
		}
		function cancel() {
			press = null;
		}
		element.addEventListener("pointerdown", down);
		element.addEventListener("pointerup", up);
		element.addEventListener("pointercancel", cancel);
		return () => {
			element.removeEventListener("pointerdown", down);
			element.removeEventListener("pointerup", up);
			element.removeEventListener("pointercancel", cancel);
		};
	}, [canvas, renderer, clock, mark, edit, choose, report]);
	return choose;
}
