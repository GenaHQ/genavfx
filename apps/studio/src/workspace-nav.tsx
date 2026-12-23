import { ChevronRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import combat from "./previews/Combat.jpg?inline";
import scenes from "./previews/Hall.jpg?inline";
import lab from "./previews/Lab.jpg?inline";
import survival from "./previews/Survival.jpg?inline";
import vfx from "./previews/VFX.jpg?inline";
import "./workspace-nav.css";

const local =
	location.protocol === "file:" || location.pathname.endsWith(".html");
const destinations = [
	{ name: "Lab", href: local ? "./GenaVFX-Lab.html" : "/lab", preview: lab },
	{ name: "VFX", href: local ? "./GenaVFX.html" : "/", preview: vfx },
	{
		name: "Combat",
		href: local
			? "../../../examples/three-combat/dist/GenaVFX-Combat.html"
			: location.port === "4285"
				? `${location.protocol}//${location.hostname}:4287/`
				: "/combat/",
		preview: combat,
	},
	{
		name: "Scenes",
		href: local ? "./GenaVFX-Scenes.html" : "/scenes",
		preview: scenes,
	},
	{
		name: "Survival",
		href: local ? "./GenaVFX-Survival.html" : "/survival",
		preview: survival,
	},
];
export function WorkspaceNav({
	current,
}: {
	current: "Lab" | "VFX" | "Scenes" | "Survival";
}) {
	const modal = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		if (location.hash === "#workspaces") modal.current?.showModal();
	}, []);
	const links = (cards = false) =>
		destinations.map(({ name, href, preview }) => (
			<a
				href={href}
				key={name}
				aria-current={current === name ? "page" : undefined}
				onClick={(event) => {
					if (current === name) {
						event.preventDefault();
						modal.current?.close();
					}
				}}
			>
				{cards && <img src={preview} alt="" />}
				<span>
					{name}
					{cards && <ChevronRight />}
				</span>
			</a>
		));
	return (
		<>
			<nav className="workspace-nav" aria-label="Workspaces">
				<button
					type="button"
					title="GenaVFX"
					onClick={() => modal.current?.showModal()}
				>
					GenaVFX
				</button>
				{links()}
			</nav>
			{/* The chooser is a drawer that looks the same from every workspace, so
			    it lives outside the workspace root and its skin. */}
			{createPortal(
				<dialog
					ref={modal}
					className="workspace-dialog"
					aria-label="GenaVFX"
					onPointerDown={(e) => {
						// Only a press on the backdrop closes it, not one on the
						// drawer's own blank space.
						const box = e.currentTarget.getBoundingClientRect();
						if (
							e.clientX < box.left ||
							e.clientX > box.right ||
							e.clientY < box.top ||
							e.clientY > box.bottom
						)
							e.currentTarget.close();
					}}
				>
					<button
						type="button"
						title="Close"
						onClick={() => modal.current?.close()}
					>
						<X />
					</button>
					<h2>GenaVFX</h2>
					<div>{links(true)}</div>
				</dialog>,
				document.body,
			)}
		</>
	);
}
