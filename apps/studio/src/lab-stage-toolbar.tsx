// Pointer tools on the Lab stage: select a layer, or move, rotate and scale it.
import { Maximize2, MousePointer2, Move3D, Rotate3D } from "lucide-react";
import type { LabTool } from "./use-lab-stage-tools";

export const labTools = [
	{ tool: "select", name: "Select", Icon: MousePointer2 },
	{ tool: "translate", name: "Move", Icon: Move3D },
	{ tool: "rotate", name: "Rotate", Icon: Rotate3D },
	{ tool: "scale", name: "Scale", Icon: Maximize2 },
] as const;

export function LabStageToolbar({
	tool,
	setTool,
	empty,
}: {
	tool: LabTool;
	setTool: (tool: LabTool) => void;
	empty: boolean;
}) {
	return (
		<div
			className="frame-stage-tools lab-stage-tools"
			role="toolbar"
			aria-label="Layer tools"
		>
			{labTools.map(({ tool: value, name, Icon }, i) => (
				<button
					type="button"
					key={value}
					title={`${name} (${i + 1})`}
					aria-label={name}
					aria-keyshortcuts={String(i + 1)}
					aria-pressed={tool === value}
					disabled={empty}
					onClick={() => setTool(value)}
				>
					<Icon />
					<kbd>{i + 1}</kbd>
				</button>
			))}
		</div>
	);
}
