// The Library tab of the Lab: four sections of effects and layers. A click adds
// an item at the playhead, and an item can be dragged to the stage or timeline.
import type { DocumentVFX } from "@genavfx/core";
import { Search, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import {
	itemSwatch,
	type LibraryItem,
	type LibrarySection,
	libraryItems,
	maxLayers,
	sections,
} from "./lab-library";
import type { useLabFx } from "./use-lab-fx";

export function LibraryList({
	doc,
	fx,
	save,
	add,
	drag,
}: {
	doc: DocumentVFX;
	fx: ReturnType<typeof useLabFx>;
	save: () => void;
	add: (item: LibraryItem) => void;
	/** Reports the item that is being dragged, then null. */
	drag: (item: LibraryItem | null) => void;
}) {
	const [section, show] = useState<LibrarySection>("Presets");
	const [search, find] = useState("");
	const mine = section === "My FX";
	const items = libraryItems(section, fx.saved, search);
	return (
		<>
			<fieldset className="lab-sections" aria-label="Library section">
				{sections.map((name) => (
					<button
						type="button"
						key={name}
						aria-pressed={name === section}
						onClick={() => show(name)}
					>
						{name}
					</button>
				))}
			</fieldset>
			<label className="search lab-search">
				<Search />
				<input
					type="search"
					aria-label="Search library"
					placeholder="Search library"
					value={search}
					onChange={(e) => find(e.target.value)}
				/>
			</label>
			{mine && (
				<div className="lab-keep">
					<button
						type="button"
						className="secondary"
						disabled={!doc.layers.length}
						onClick={save}
					>
						{fx.saved.some(({ name }) => name === doc.name)
							? "Update in My FX"
							: "Save to My FX"}
					</button>
					<output>{fx.status}</output>
					{fx.deleted && (
						<button
							type="button"
							title={`Restore ${fx.deleted.name}`}
							aria-label={`Restore ${fx.deleted.name}`}
							onClick={fx.restore}
						>
							<Undo2 />
						</button>
					)}
				</div>
			)}
			<ul className="lab-items" aria-label={section}>
				{items.map((item) => {
					const fits = doc.layers.length + item.layers.length <= maxLayers;
					return (
						<li key={item.id}>
							<button
								type="button"
								draggable={fits}
								disabled={!fits}
								title={
									fits
										? `Add ${item.name}`
										: `A composition holds at most ${maxLayers} layers`
								}
								onClick={() => add(item)}
								onDragStart={(e) => {
									e.dataTransfer.effectAllowed = "copy";
									e.dataTransfer.setData("text/plain", item.name);
									drag(item);
								}}
								onDragEnd={() => drag(null)}
							>
								{/* Blocks all start with the same two colours. */}
								{section !== "Blocks" && (
									<i style={{ background: itemSwatch(item) }} />
								)}
								<span>{item.name}</span>
								<small>{item.detail}</small>
							</button>
							{mine && (
								<button
									type="button"
									title={`Delete ${item.name}`}
									aria-label={`Delete ${item.name}`}
									onClick={() => fx.remove(item.name)}
								>
									<Trash2 />
								</button>
							)}
						</li>
					);
				})}
			</ul>
			{!items.length && (
				<p className="lab-none">
					{mine && !fx.saved.length
						? "Nothing saved yet. Save to My FX keeps the current composition in this browser."
						: "No matching items"}
				</p>
			)}
		</>
	);
}
