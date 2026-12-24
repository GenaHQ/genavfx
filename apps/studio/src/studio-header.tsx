// Effect bar of the VFX workspace: the effect's name, the panel and history
// tools, JSON import and export.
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
import {
	exported,
	type LibraryEffect,
	library as effects,
} from "./library-effects";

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
	effect: LibraryEffect;
	list: LibraryEffect[];
	index: number;
	move: (direction: number) => void;
	select: (next: LibraryEffect) => void;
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
	const [fileName, json] = exported(effect);
	return (
		<header>
			{/* One bar: what is playing, the panel and history tools, then files. */}
			<div className="catalog-bar">
				<div className="catalog-info">
					<div>
						{effect.name}
						<small>
							{effect.category} · {effect.loop ? "Loop" : "One-shot"}
						</small>
					</div>
					<button
						type="button"
						onClick={() =>
							select(
								effects[
									(effects.findIndex((e) => e.id === effect.id) +
										1 +
										Math.floor(Math.random() * (effects.length - 1))) %
										effects.length
								],
							)
						}
					>
						<Dices />
						Random
					</button>
				</div>
				<div className="catalog-tools">
					<button
						type="button"
						aria-controls="effects-panel"
						aria-expanded={library}
						aria-pressed={library}
						title="Effects"
						onClick={() => {
							setLibrary(!library);
							if (!library && innerWidth <= 800) setTune(false);
						}}
					>
						<Library />
						Effects
					</button>
					<button
						type="button"
						title="Tune"
						aria-controls="tuning-panel"
						aria-expanded={tune}
						aria-pressed={tune}
						onClick={() => {
							setTune(!tune);
							if (!tune && innerWidth <= 800) setLibrary(false);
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
								fileName,
								`data:application/json;charset=utf-8,${encodeURIComponent(json)}`,
							)
						}
					>
						<Download />
						<span>Export JSON</span>
					</button>
				</div>
			</div>
		</header>
	);
}
