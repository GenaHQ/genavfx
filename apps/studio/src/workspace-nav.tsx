import { ChevronRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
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
			: `${location.protocol}//${location.hostname}:4287/`,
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
function Brand() {
	return (
		<>
			<svg viewBox="0 0 32 32" aria-hidden="true">
				<path fill="currentColor" d="M0 4h8l8 15L24 4h8L16 32Z" />
				<path fill="#fff2ce" d="M11 1h11l-6 11z" />
			</svg>
			GenaVFX
		</>
	);
}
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
					<Brand />
				</button>
				{links()}
			</nav>
			<dialog
				ref={modal}
				className="workspace-dialog"
				aria-label="GenaVFX"
				onPointerDown={(e) => {
					if (e.target === modal.current) modal.current.close();
				}}
			>
				<button
					type="button"
					title="Close"
					onClick={() => modal.current?.close()}
				>
					<X />
				</button>
				<h2>
					<Brand />
				</h2>
				<div>{links(true)}</div>
			</dialog>
		</>
	);
}
