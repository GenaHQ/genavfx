import { ChevronDown, Layers, SlidersHorizontal } from "lucide-react";
import { type ReactNode, useState } from "react";

export function LabPanel({
	title,
	detail,
	children,
}: {
	title: "Layers" | "Properties";
	detail: string;
	children: ReactNode;
}) {
	const [expanded, setExpanded] = useState(true);
	const id = `lab-${title.toLowerCase()}`;
	const Icon = title === "Layers" ? Layers : SlidersHorizontal;
	return (
		<aside aria-label={title} className={`${id}-panel`}>
			<button
				className="lab-fold"
				type="button"
				aria-label={title}
				aria-controls={id}
				aria-expanded={expanded}
				onClick={() => setExpanded(!expanded)}
			>
				<Icon />
				{title}
				<small>{detail}</small>
				<ChevronDown />
			</button>
			<div id={id} className="lab-content" hidden={!expanded}>
				{children}
			</div>
		</aside>
	);
}
