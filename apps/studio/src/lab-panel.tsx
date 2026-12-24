// A docked Lab panel: its head names it and hides it, its body scrolls.
import {
	Layers,
	PanelLeftClose,
	PanelRightClose,
	SlidersHorizontal,
} from "lucide-react";
import type { ReactNode } from "react";

export function LabPanel({
	title,
	detail,
	open,
	close,
	children,
}: {
	title: "Layers" | "Properties";
	detail: string;
	open: boolean;
	close: () => void;
	children: ReactNode;
}) {
	const start = title === "Layers";
	const Icon = start ? Layers : SlidersHorizontal;
	const Close = start ? PanelLeftClose : PanelRightClose;
	return (
		<aside
			id={`lab-${title.toLowerCase()}`}
			aria-label={title}
			className={`frame-panel${start ? " frame-start" : ""}`}
			hidden={!open}
		>
			<h2 className="frame-panel-head">
				<Icon />
				{title}
				<small>{detail}</small>
				<button
					type="button"
					title={`Hide ${title.toLowerCase()}`}
					onClick={close}
				>
					<Close />
				</button>
			</h2>
			<div className="lab-content">{children}</div>
		</aside>
	);
}
