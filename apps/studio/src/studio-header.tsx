// Studio header: effect summary, tuning and history tools, JSON import and export.
import { type Effect, presets } from "@genavfx/core";
import {
	Check,
	Dices,
	Download,
	Grid3X3,
	Library,
	Redo2,
	SlidersHorizontal,
	Undo2,
	Upload,
} from "lucide-react";
import { useRef } from "react";
import { download } from "./download-file";
import { WorkspaceNav } from "./workspace-nav";

export function StudioHeader({
	effect,
	list,
	index,
	move,
	select,
	load,
	saved,
	tune,
	setTune,
	grid,
	setGrid,
	library,
	setLibrary,
}: {
	effect: Effect;
	list: Effect[];
	index: number;
	move: (direction: number) => void;
	select: (next: Effect) => void;
	load: (input: File) => Promise<void>;
	saved: boolean;
	tune: boolean;
	setTune: (tune: boolean) => void;
	grid: boolean;
	setGrid: (grid: boolean) => void;
	library: boolean;
	setLibrary: (library: boolean) => void;
}) {
	const file = useRef<HTMLInputElement>(null);
	return (
		<header>
			<div className="catalog-title">
				<WorkspaceNav current="VFX" />
				<div className="catalog-info">
					<button
						type="button"
						onClick={() =>
							select(
								presets[
									(presets.findIndex((p) => p.id === effect.id) +
										1 +
										Math.floor(Math.random() * (presets.length - 1))) %
										presets.length
								],
							)
						}
					>
						<Dices />
						Random
					</button>
					<div>
						{effect.name}
						<small>
							{effect.category} · {effect.loop ? "Loop" : "One-shot"}
						</small>
					</div>
				</div>
			</div>
			<div className="catalog-tools">
				<button
					type="button"
					title="Tune"
					aria-pressed={tune}
					onClick={() => {
						setTune(!tune);
						if (!tune && innerWidth < 800) setLibrary(false);
					}}
				>
					<SlidersHorizontal />
					Tune
				</button>
				<button
					type="button"
					aria-pressed={grid}
					title="Grid"
					onClick={() => setGrid(!grid)}
				>
					<Grid3X3 />
					Grid
				</button>
				{saved && (
					<span className="saved">
						<Check />
						Autosaved
					</span>
				)}
				<button
					type="button"
					title="Undo"
					disabled={!index}
					onClick={() => move(-1)}
				>
					<Undo2 />
				</button>
				<button
					type="button"
					title="Redo"
					disabled={index === list.length - 1}
					onClick={() => move(1)}
				>
					<Redo2 />
				</button>
			</div>
			<div className="catalog-actions">
				<button
					type="button"
					aria-pressed={library}
					title="Effects"
					onClick={() => {
						setLibrary(!library);
						if (!library && innerWidth < 800) setTune(false);
					}}
				>
					<Library />
					Effects
				</button>
				<input
					type="file"
					accept=".json"
					ref={file}
					hidden
					onChange={(e) => {
						const f = e.target.files?.[0];
						if (f) void load(f);
						e.target.value = "";
					}}
				/>
				<button
					type="button"
					title="Import JSON"
					className="secondary"
					onClick={() => file.current?.click()}
				>
					<Upload />
					<span>Import</span>
				</button>
				<button
					type="button"
					title="Export JSON"
					className="primary"
					onClick={() =>
						download(
							`${effect.id}.genavfx.json`,
							"data:application/json;charset=utf-8," +
								encodeURIComponent(JSON.stringify(effect, null, 2)),
						)
					}
				>
					<Download />
					<span>Export JSON</span>
				</button>
			</div>
		</header>
	);
}
