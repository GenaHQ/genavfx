// The panel after the Lab stage: the properties of the selected layer.
import { PanelRightClose, SlidersHorizontal } from "lucide-react";
import type { ReactNode } from "react";

export function LabPropertiesPanel({
	detail,
	open,
	close,
	children,
}: {
	detail: string;
	open: boolean;
	close: () => void;
	children: ReactNode;
}) {
	return (
		<aside
			id="lab-properties"
			aria-label="Properties"
			className="frame-panel"
			hidden={!open}
		>
			<h2 className="frame-panel-head">
				<SlidersHorizontal />
				Properties
				<small>{detail}</small>
				<button type="button" title="Hide properties" onClick={close}>
					<PanelRightClose />
				</button>
			</h2>
			<div className="lab-content">{children}</div>
		</aside>
	);
}
