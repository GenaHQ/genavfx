// VFX Laboratory workspace: owns the composition, selection and file load/save.
import {
	Composition,
	type DocumentVFX,
	type Layer,
	makeLayer,
} from "@genavfx/core";
import { Download, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { Properties } from "./lab-layer-inspector";
import { LayerSidebar } from "./lab-layer-sidebar";
import { LabPanel } from "./lab-panel";
import { Preview } from "./lab-preview-stage";
import type { View } from "./lab-view-helpers";
import { ViewToolbar } from "./lab-view-toolbar";
import { showcases } from "./showcases";
import { WorkspaceNav } from "./workspace-nav";
import "./lab.css";

export function Lab() {
	const [doc, setDoc] = useState<DocumentVFX>(showcases[0]);
	const [revision, bump] = useState(0);
	const [index, select] = useState(0);
	const [error, report] = useState("");
	const [view, setView] = useState<View>({
		grid: true,
		wireframe: false,
		bounds: false,
		background: "#111f27",
		copies: 1,
	});
	const file = useRef<HTMLInputElement>(null);
	const pending = useRef(0);
	const { layers } = doc;
	function open(next: DocumentVFX) {
		pending.current++;
		setDoc(next);
		select(0);
		bump((n) => n + 1);
		report("");
	}
	async function load(input: File) {
		const ticket = ++pending.current;
		try {
			if (input.size > 65536) throw new Error("Composition exceeds 64 KiB");
			const source = await input.text();
			if (ticket !== pending.current) return;
			const parsed = new Composition(source);
			try {
				open(JSON.parse(parsed.serialize()));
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
			} finally {
				data.free();
			}
		} catch (err) {
			report(String(err));
		}
	}
	function add(kind: Layer["kind"]) {
		setDoc({ ...doc, layers: [...layers, makeLayer(kind)] });
		select(layers.length);
	}
	function remove() {
		setDoc({
			...doc,
			layers: layers.filter((_, i) => i !== index),
		});
		select(Math.max(0, index - 1));
		bump((n) => n + 1);
	}
	return (
		<main className="lab" style={{ backgroundColor: view.background }}>
			<header>
				<WorkspaceNav current="Lab" />
				<ViewToolbar view={view} setView={setView} />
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
				<div className="lab-row lab-files">
					<button
						type="button"
						className="secondary"
						onClick={() => file.current?.click()}
					>
						<Upload />
						Load
					</button>
					<button type="button" className="primary" onClick={save}>
						<Download />
						Save
					</button>
				</div>
			</header>
			<LabPanel title="Layers" detail={`${layers.length} / 64`}>
				<LayerSidebar
					doc={doc}
					index={index}
					select={select}
					open={open}
					add={add}
					remove={remove}
				/>
			</LabPanel>
			<div className="lab-center">
				<Preview revision={revision} doc={doc} view={view} report={report} />
				<div className="lab-help">
					Drag to orbit · Right-drag to pan · Scroll to zoom
				</div>
			</div>
			<LabPanel title="Properties" detail={layers[index].kind}>
				<Properties
					key={`${revision}-${index}`}
					layer={layers[index]}
					edit={(changes) =>
						setDoc({
							...doc,
							layers: layers.map((l, i) =>
								i === index ? { ...l, ...changes } : l,
							),
						})
					}
				/>
			</LabPanel>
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
