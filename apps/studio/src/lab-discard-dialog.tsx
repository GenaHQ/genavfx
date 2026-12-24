// Asks before the Lab opens something else over changes that were not saved.
import { useEffect, useRef } from "react";

export function LabDiscardDialog({
	name,
	keep,
	discard,
}: {
	name: string;
	keep: () => void;
	discard: () => void;
}) {
	const dialog = useRef<HTMLDialogElement>(null);
	const safe = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		const node = dialog.current;
		node?.showModal();
		safe.current?.focus();
		return () => node?.close();
	}, []);
	return (
		<dialog
			ref={dialog}
			className="lab-discard"
			aria-labelledby="lab-discard-title"
			aria-describedby="lab-discard-text"
			onCancel={(e) => {
				e.preventDefault();
				keep();
			}}
		>
			<h2 id="lab-discard-title">Discard unsaved changes?</h2>
			<p id="lab-discard-text">
				{name} has changes that are not saved to a file.
			</p>
			<div>
				<button type="button" className="secondary" onClick={discard}>
					Discard changes
				</button>
				<button type="button" ref={safe} className="primary" onClick={keep}>
					Keep editing
				</button>
			</div>
		</dialog>
	);
}
