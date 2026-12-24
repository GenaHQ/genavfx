// Lab tools in the bar: the panel toggles, then the grid, background,
// wireframe and bounds view options. What it is given follows them.
import {
	Box,
	BoxSelect,
	Grid3X3,
	LibraryBig,
	ListVideo,
	SlidersHorizontal,
} from "lucide-react";
import type { ReactNode } from "react";
import type { View } from "./lab-view-helpers";

export type LabPanels = {
	library: boolean;
	properties: boolean;
	tracks: boolean;
};
const toggles = [
	["Library", "library", LibraryBig],
	["Properties", "properties", SlidersHorizontal],
	["Timeline", "tracks", ListVideo],
] as const;

export function ViewToolbar({
	view,
	setView,
	panels,
	setPanels,
	children,
}: {
	view: View;
	setView: (view: View) => void;
	panels: LabPanels;
	setPanels: (panels: LabPanels) => void;
	children: ReactNode;
}) {
	return (
		<div className="frame-tools">
			{toggles.map(([name, key, Icon]) => (
				<button
					type="button"
					key={key}
					aria-controls={`lab-${key}`}
					aria-expanded={panels[key]}
					aria-pressed={panels[key]}
					onClick={() => setPanels({ ...panels, [key]: !panels[key] })}
				>
					<Icon />
					{name}
				</button>
			))}
			<span className="frame-rule" />
			<button
				type="button"
				title="Grid"
				aria-pressed={view.grid}
				onClick={() => setView({ ...view, grid: !view.grid })}
			>
				<Grid3X3 />
				Grid
			</button>
			<label className="lab-background" title="Background">
				<span>Background</span>
				<input
					aria-label="Background"
					type="color"
					value={view.background}
					onChange={(e) => setView({ ...view, background: e.target.value })}
				/>
			</label>
			<button
				type="button"
				aria-pressed={view.wireframe}
				onClick={() => setView({ ...view, wireframe: !view.wireframe })}
			>
				<Box /> Wireframe
			</button>
			<button
				type="button"
				aria-pressed={view.bounds}
				onClick={() => setView({ ...view, bounds: !view.bounds })}
			>
				<BoxSelect /> Bounds
			</button>
			{children}
		</div>
	);
}
