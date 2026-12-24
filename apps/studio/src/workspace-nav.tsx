import { ChevronRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import character from "./previews/Character.jpg?inline";
import combat from "./previews/Combat.jpg?inline";
import scenes from "./previews/Hall.jpg?inline";
import lab from "./previews/Lab.jpg?inline";
import survival from "./previews/Survival.jpg?inline";
import vfx from "./previews/VFX.jpg?inline";
import {
	revealCurrentTab,
	type Workspace,
	workspaceHref,
	workspaces,
} from "./workspace-links";
import { follow, useWorkspace } from "./workspace-router";

const previews: Record<Workspace, string> = {
	Lab: lab,
	VFX: vfx,
	Combat: combat,
	Scenes: scenes,
	Survival: survival,
	Character: character,
};
export function WorkspaceNav() {
	const current = useWorkspace();
	const modal = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		revealCurrentTab();
		if (location.hash === "#workspaces") modal.current?.showModal();
	}, []);
	const links = (cards = false) =>
		workspaces.map((name) => (
			<a
				href={workspaceHref(name)}
				key={name}
				aria-current={current === name ? "page" : undefined}
				onClick={(event) => {
					if (current === name) {
						event.preventDefault();
						modal.current?.close();
					} else follow(event, name);
				}}
			>
				{cards && <img src={previews[name]} alt="" />}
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
