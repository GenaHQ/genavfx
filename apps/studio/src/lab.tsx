// VFX Laboratory workspace in the shared frame: owns the composition, the
// selection, which panels are open and what replaces the composition.
import {
	Composition,
	type DocumentVFX,
	type Layer,
	makeLayer,
} from "@genavfx/core";
import { X } from "lucide-react";
import { useRef, useState } from "react";
import { LabBar } from "./lab-bar";
import { LabDiscardDialog } from "./lab-discard-dialog";
import { Properties } from "./lab-layer-inspector";
import { LayerSidebar } from "./lab-layer-sidebar";
import { insertItem, type LibraryItem } from "./lab-library";
import { LibraryList } from "./lab-library-list";
import { LabPropertiesPanel } from "./lab-panel";
import { LabDeck, LabStage } from "./lab-preview-stage";
import { type LabSide, LabSidePanel } from "./lab-side-panel";
import { LabStageToolbar } from "./lab-stage-toolbar";
import type { View } from "./lab-view-helpers";
import type { LabPanels } from "./lab-view-toolbar";
import { showcases } from "./showcases";
import { useLabDrop } from "./use-lab-drop";
import { useLabFx } from "./use-lab-fx";
import { useLabHistory } from "./use-lab-history";
import { useLabPreviewPlayback } from "./use-lab-preview-playback";
import { useLabShortcuts } from "./use-lab-shortcuts";
import { type LabTool, useLabStageTools } from "./use-lab-stage-tools";
import { WorkspaceNav } from "./workspace-nav";

export function Lab() {
	const { doc, index, edit, move, select, replace, saved, ...history } =
		useLabHistory(showcases[0]);
	const [revision, bump] = useState(0);
	const [error, report] = useState("");
	const [waiting, hold] = useState<DocumentVFX | null>(null);
	const [tool, setTool] = useState<LabTool>("select");
	const [view, setView] = useState<View>({
		grid: true,
		wireframe: false,
		bounds: false,
		background: "#111f27",
		copies: 1,
	});
	const [panels, setPanels] = useState<LabPanels>({
		library: true,
		properties: true,
		tracks: true,
	});
	const [side, turn] = useState<LabSide>("Library");
	const [dragged, drag] = useState<LibraryItem | null>(null);
	const fx = useLabFx();
	const playback = useLabPreviewPlayback({ doc, view, report, revision });
	const insert = (
		item: LibraryItem,
		start: number,
		shift?: readonly [number, number],
	) => edit(insertItem(item, start, shift));
	const drop = useLabDrop({ item: dragged, insert, playback });
	const choose = useLabStageTools({
		doc,
		index,
		tool,
		select,
		edit,
		report,
		playback,
	});
	useLabShortcuts(setTool, move);
	const pending = useRef(0);
	const { layers } = doc;
	const layer = layers.at(index);
	function open(next: DocumentVFX) {
		pending.current++;
		hold(null);
		replace(next);
		bump((n) => n + 1);
		report("");
		// An empty composition starts in the Library.
		if (next.layers.length) return;
		setPanels((now) => ({ ...now, library: true }));
		turn("Library");
	}
	/** Open a composition, after asking when that would drop unsaved changes. */
	function request(next: DocumentVFX) {
		if (history.dirty) hold(next);
		else open(next);
	}
	async function load(input: File) {
		const ticket = ++pending.current;
		try {
			if (input.size > 65536) throw new Error("Composition exceeds 64 KiB");
			const source = await input.text();
			if (ticket !== pending.current) return;
			const parsed = new Composition(source);
			try {
				request(JSON.parse(parsed.serialize()));
			} finally {
				parsed.free();
			}
		} catch (err) {
			if (ticket === pending.current) report(String(err));
		}
	}
	function save() {
		try {
			const data = new Composition(JSON.stringify(doc));
			try {
				const a = document.createElement("a");
				a.href = URL.createObjectURL(
					new Blob([data.serialize()], { type: "application/json" }),
				);
				a.download = `${doc.name}.json`;
				a.click();
				setTimeout(() => URL.revokeObjectURL(a.href), 1000);
				saved();
			} finally {
				data.free();
			}
		} catch (err) {
			report(String(err));
		}
	}
	function add(kind: Layer["kind"]) {
		edit((now) => ({
			doc: { ...now, layers: [...now.layers, makeLayer(kind)] },
			index: now.layers.length,
		}));
	}
	function remove() {
		edit((now, at) => ({
			doc: { ...now, layers: now.layers.filter((_, i) => i !== at) },
			index: Math.max(0, at - 1),
		}));
		bump((n) => n + 1);
	}
	return (
		<main className={`frame lab${dragged ? " lab-dragging" : ""}`}>
			<WorkspaceNav current="Lab" />
			<div className="frame-body">
				<LabBar
					name={doc.name}
					rename={(name) => edit((now) => ({ doc: { ...now, name } }), "name")}
					view={view}
					setView={setView}
					panels={panels}
					setPanels={setPanels}
					move={move}
					canUndo={history.canUndo}
					canRedo={history.canRedo}
					create={() => request({ version: 1, name: "Untitled", layers: [] })}
					load={load}
					save={save}
					canSave={layers.length > 0}
				/>
				<div className="frame-work">
					<LabSidePanel
						side={side}
						turn={turn}
						detail={`${layers.length} / 64`}
						open={panels.library}
						close={() => setPanels({ ...panels, library: false })}
					>
						{{
							Library: (
								<LibraryList
									doc={doc}
									fx={fx}
									save={() => {
										fx.save(doc);
										saved();
									}}
									add={(item) => insert(item, playback.clock.current.time)}
									drag={drag}
								/>
							),
							Layers: (
								<LayerSidebar
									doc={doc}
									index={index}
									select={choose}
									add={add}
									remove={remove}
								/>
							),
						}}
					</LabSidePanel>
					<LabStage
						doc={doc}
						playback={playback}
						drop={drop}
						background={view.background}
					>
						<LabStageToolbar
							tool={tool}
							setTool={setTool}
							empty={!layers.length}
						/>
					</LabStage>
					<LabPropertiesPanel
						detail={layer?.kind ?? ""}
						open={panels.properties}
						close={() => setPanels({ ...panels, properties: false })}
					>
						{layer && (
							<Properties
								key={`${revision}-${index}`}
								layer={layer}
								edit={(changes) =>
									edit(
										(now, at) => ({
											doc: {
												...now,
												layers: now.layers.map((l, i) =>
													i === at ? { ...l, ...changes } : l,
												),
											},
										}),
										`${index} ${Object.keys(changes)}`,
									)
								}
							/>
						)}
					</LabPropertiesPanel>
				</div>
				<LabDeck
					doc={doc}
					playback={playback}
					drop={drop}
					tracks={panels.tracks}
				/>
			</div>
			{waiting && (
				<LabDiscardDialog
					name={doc.name}
					keep={() => hold(null)}
					discard={() => open(waiting)}
				/>
			)}
			{error && (
				<div role="alert">
					{error}
					<button type="button" aria-label="Dismiss" onClick={() => report("")}>
						<X />
					</button>
				</div>
			)}
		</main>
	);
}
