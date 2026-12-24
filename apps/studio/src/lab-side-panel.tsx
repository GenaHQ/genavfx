// The panel before the Lab stage. Its two tabs share the room: what can be
// added, and the layers that are in the composition.
import { PanelLeftClose } from "lucide-react";
import type { ReactNode } from "react";

export const labSides = ["Library", "Layers"] as const;
export type LabSide = (typeof labSides)[number];

export function LabSidePanel({
	side,
	turn,
	detail,
	open,
	close,
	children,
}: {
	side: LabSide;
	turn: (side: LabSide) => void;
	detail: string;
	open: boolean;
	close: () => void;
	/** What each tab shows. */
	children: Record<LabSide, ReactNode>;
}) {
	return (
		<aside
			id="lab-library"
			aria-label="Library and layers"
			className="frame-panel frame-start"
			hidden={!open}
		>
			<div className="frame-panel-head">
				<div role="tablist" aria-label="Library and layers">
					{labSides.map((name, i) => (
						<button
							type="button"
							role="tab"
							key={name}
							id={`lab-tab-${name}`}
							aria-controls={`lab-side-${name}`}
							aria-selected={side === name}
							tabIndex={side === name ? 0 : -1}
							onClick={() => turn(name)}
							onKeyDown={(e) => {
								if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
								const other = labSides[1 - i];
								turn(other);
								document.getElementById(`lab-tab-${other}`)?.focus();
							}}
						>
							{name}
						</button>
					))}
				</div>
				<small>{detail}</small>
				<button type="button" title="Hide library" onClick={close}>
					<PanelLeftClose />
				</button>
			</div>
			{labSides.map((name) => (
				<div
					role="tabpanel"
					key={name}
					id={`lab-side-${name}`}
					aria-labelledby={`lab-tab-${name}`}
					className="lab-content"
					hidden={side !== name}
				>
					{children[name]}
				</div>
			))}
		</aside>
	);
}
