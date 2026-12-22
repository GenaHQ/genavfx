// Lab toolbar for the grid, background, wireframe and bounds view options.
import { Box, BoxSelect, Grid3X3 } from "lucide-react";
import type { View } from "./lab-view-helpers";

export function ViewToolbar({
	view,
	setView,
}: {
	view: View;
	setView: (view: View) => void;
}) {
	return (
		<div className="lab-row lab-toolbar">
			<button
				type="button"
				title="Grid"
				aria-pressed={view.grid}
				onClick={() => setView({ ...view, grid: !view.grid })}
			>
				<Grid3X3 />
				Grid
			</button>
			<label>
				Background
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
		</div>
	);
}
