// The Layers tab of the Lab: the layer list, then adding and removing one.
import { type DocumentVFX, kinds, type Layer } from "@genavfx/core";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { bandStyle, duration, layerKey } from "./lab-view-helpers";

export function LayerSidebar({
	doc,
	index,
	select,
	add,
	remove,
}: {
	doc: DocumentVFX;
	index: number;
	select: (index: number) => void;
	add: (kind: Layer["kind"]) => void;
	remove: () => void;
}) {
	const [kind, pick] = useState<Layer["kind"]>(kinds[0]);
	const { layers } = doc;
	const total = duration(doc);
	return (
		<>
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
					<button type="button" disabled={!layers.length} onClick={remove}>
						<Trash2 />
						Remove
					</button>
				</div>
			</div>
		</>
	);
}
