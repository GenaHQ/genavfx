// Lab sidebar for choosing a showcase or primitive and managing the layer list.
import { type DocumentVFX, kinds, type Layer, makeLayer } from "@genavfx/core";
import { Layers, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { bandStyle, duration, layerKey } from "./lab-view-helpers";
import { showcases } from "./showcases";

export function LayerSidebar({
	doc,
	index,
	select,
	open,
	add,
	remove,
}: {
	doc: DocumentVFX;
	index: number;
	select: (index: number) => void;
	open: (next: DocumentVFX) => void;
	add: (kind: Layer["kind"]) => void;
	remove: () => void;
}) {
	const [kind, pick] = useState<Layer["kind"]>(kinds[0]);
	const { layers } = doc;
	const total = duration(doc);
	return (
		<aside>
			<div className="lab-fields">
				<label>
					Showcase
					<select
						aria-label="Showcase"
						value={showcases.includes(doc) ? doc.name : ""}
						onChange={(e) => {
							const next = showcases.find((s) => s.name === e.target.value);
							if (next) open(next);
						}}
					>
						<option disabled value="">
							Showcase
						</option>
						{showcases.map((s) => (
							<option key={s.name}>{s.name}</option>
						))}
					</select>
				</label>
				<label>
					Test alone
					<select
						aria-label="Primitive"
						value={layers.length === 1 ? layers[0].kind : ""}
						onChange={(e) => {
							const chosen = e.target.value as Layer["kind"];
							pick(chosen);
							open({ version: 1, name: chosen, layers: [makeLayer(chosen)] });
						}}
					>
						<option disabled value="">
							Primitive
						</option>
						{kinds.map((k) => (
							<option key={k}>{k}</option>
						))}
					</select>
				</label>
			</div>
			<h2>
				<Layers />
				Layers<small>{layers.length} / 64</small>
			</h2>
			<div className="lab-list">
				{layers.map((l, i) => (
					<button
						type="button"
						key={layerKey(layers, i)}
						aria-pressed={index === i}
						onClick={() => select(i)}
					>
						<code>{String(i + 1).padStart(2, "0")}</code>
						{l.kind}
						<span>
							<i style={bandStyle(l, total)} />
						</span>
					</button>
				))}
			</div>
			<div className="lab-fields">
				<select
					aria-label="Layer type"
					value={kind}
					onChange={(e) => pick(e.target.value as Layer["kind"])}
				>
					{kinds.map((k) => (
						<option key={k}>{k}</option>
					))}
				</select>
				<div className="lab-row">
					<button
						type="button"
						className="secondary"
						disabled={layers.length >= 64}
						onClick={() => add(kind)}
					>
						<Plus />
						Add layer
					</button>
					<button type="button" disabled={layers.length === 1} onClick={remove}>
						<Trash2 />
						Remove
					</button>
				</div>
			</div>
		</aside>
	);
}
