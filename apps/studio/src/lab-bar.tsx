// Lab bar: the name of the composition, the view and history tools, then its
// files.
import { Download, FilePlus2, Redo2, Undo2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import type { View } from "./lab-view-helpers";
import { type LabPanels, ViewToolbar } from "./lab-view-toolbar";

export function LabBar({
	name,
	rename,
	view,
	setView,
	panels,
	setPanels,
	move,
	canUndo,
	canRedo,
	create,
	load,
	save,
	canSave,
}: {
	name: string;
	rename: (name: string) => void;
	view: View;
	setView: (view: View) => void;
	panels: LabPanels;
	setPanels: (panels: LabPanels) => void;
	move: (by: number) => void;
	canUndo: boolean;
	canRedo: boolean;
	create: () => void;
	load: (input: File) => Promise<void>;
	save: () => void;
	canSave: boolean;
}) {
	const file = useRef<HTMLInputElement>(null);
	// Holds what is typed while the field is empty, which is not a valid name.
	const [draft, setDraft] = useState<string | null>(null);
	return (
		<header className="frame-bar">
			<div className="frame-title">
				<input
					type="text"
					className="lab-name"
					aria-label="Composition name"
					title={name}
					maxLength={128}
					spellCheck={false}
					value={draft ?? name}
					onChange={(e) => {
						const next = e.target.value;
						setDraft(next.trim() ? null : next);
						if (next.trim()) rename(next);
					}}
					onBlur={() => setDraft(null)}
					onKeyDown={(e) => {
						if (e.key === "Enter") e.currentTarget.blur();
					}}
				/>
			</div>
			<ViewToolbar
				view={view}
				setView={setView}
				panels={panels}
				setPanels={setPanels}
			>
				<span className="frame-rule" />
				<button
					type="button"
					title="Undo"
					disabled={!canUndo}
					onClick={() => move(-1)}
				>
					<Undo2 />
				</button>
				<button
					type="button"
					title="Redo"
					disabled={!canRedo}
					onClick={() => move(1)}
				>
					<Redo2 />
				</button>
			</ViewToolbar>
			<div className="frame-actions">
				<input
					ref={file}
					hidden
					type="file"
					accept=".json"
					onChange={(e) => {
						const f = e.target.files?.[0];
						if (f) void load(f);
						e.target.value = "";
					}}
				/>
				<button
					type="button"
					className="secondary"
					aria-label="New"
					title="New"
					onClick={create}
				>
					<FilePlus2 />
					<span>New</span>
				</button>
				<button
					type="button"
					className="secondary"
					aria-label="Load"
					title="Load"
					onClick={() => file.current?.click()}
				>
					<Upload />
					<span>Load</span>
				</button>
				<button
					type="button"
					className="primary"
					title={canSave ? "Save" : "Add a layer before saving"}
					disabled={!canSave}
					onClick={save}
				>
					<Download />
					Save
				</button>
			</div>
		</header>
	);
}
