// Lab keyboard shortcuts: 1 to 4 pick a stage tool, Ctrl+Z and Ctrl+Shift+Z
// undo and redo as in the VFX workspace.
import { useEffect } from "react";
import { labTools } from "./lab-stage-toolbar";
import type { LabTool } from "./use-lab-stage-tools";

export function useLabShortcuts(
	setTool: (tool: LabTool) => void,
	move: (by: number) => void,
) {
	useEffect(() => {
		function press(e: KeyboardEvent) {
			if (
				e.target instanceof HTMLInputElement ||
				e.target instanceof HTMLSelectElement ||
				document.querySelector("dialog[open]")
			)
				return;
			if (e.ctrlKey || e.metaKey) {
				if (e.key.toLowerCase() !== "z") return;
				e.preventDefault();
				move(e.shiftKey ? 1 : -1);
			} else if (!e.altKey) {
				const tool = labTools[Number(e.key) - 1];
				if (tool) setTool(tool.tool);
			}
		}
		window.addEventListener("keydown", press);
		return () => window.removeEventListener("keydown", press);
	}, [setTool, move]);
}
