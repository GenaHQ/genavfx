// VFX Studio workspace in the shared frame: the effect bar, the preview with
// its inspector docked beside it, the timeline deck and the effect filmstrip
// as the tray along the bottom.
import type { ParticleStage, Runtime } from "@genavfx/core";
import { Activity, X } from "lucide-react";
import { useState } from "react";
import { type LibraryEffect, readEffect } from "./library-effects";
import { Inspector, LibraryPanel, SeedControl } from "./panels";
import { type Profile, quality } from "./player";
import { StudioHeader } from "./studio-header";
import { StudioTimeline } from "./studio-timeline";
import { StudioViewport } from "./studio-viewport";
import { useEffectHistory } from "./use-effect-history";
import { useStudioPlayer } from "./use-studio-player";
import { WorkspaceNav } from "./workspace-nav";

export function Studio({
	runtime,
	stage,
	images,
}: {
	runtime: Runtime;
	stage: ParticleStage;
	images: Record<string, string>;
}) {
	const { list, index, effect, edit, move } = useEffectHistory(runtime, stage);
	const [profile, setProfile] = useState<Profile>("Ultra");
	const [double, setDouble] = useState(false);
	const [tune, setTune] = useState(false);
	const [library, setLibrary] = useState(() => innerWidth > 800);
	const [grid, setGrid] = useState(true);
	const [focus, setFocus] = useState(false);
	const [error, setError] = useState("");
	const { canvas, player, playing, saved, scrub } = useStudioPlayer({
		runtime,
		stage,
		effect,
		profile,
		double,
		move,
		setError,
		setFocus,
		setTune,
		setLibrary,
	});
	async function load(input: File) {
		try {
			edit(readEffect(await input.text(), runtime, stage));
			setError("");
		} catch (e) {
			setError(String(e));
		}
	}
	function select(next: LibraryEffect) {
		if (innerWidth <= 800) setLibrary(false);
		edit(next);
		player.current?.restart();
	}
	return (
		<main
			className={[
				"frame catalog",
				focus ? "focus" : "",
				tune ? "tuning" : "",
				library ? "browsing" : "",
				grid ? "with-grid" : "",
			].join(" ")}
		>
			<WorkspaceNav />
			<div className="frame-body">
				<StudioHeader
					effect={effect}
					list={list}
					index={index}
					move={move}
					select={select}
					load={load}
					saved={saved}
					tune={tune}
					setTune={setTune}
					grid={grid}
					setGrid={setGrid}
					library={library}
					setLibrary={setLibrary}
				/>
				<div className="frame-work">
					<article className="frame-stage">
						<StudioViewport
							effect={effect}
							canvas={canvas}
							player={player}
							load={load}
							focus={focus}
							setFocus={setFocus}
						/>
						<div className="frame-stage-live">
							<select
								aria-label="Quality"
								title="Quality"
								value={profile}
								onChange={(e) => setProfile(e.target.value as Profile)}
							>
								{quality.map((q) => (
									<option key={q}>{q}</option>
								))}
							</select>
							<Activity />
							<span id="live-fps" /> FPS
						</div>
					</article>
					<Inspector
						close={() => setTune(false)}
						effect={effect}
						edit={edit}
						double={double}
						toggle={() => setDouble(!double)}
					/>
				</div>
				<StudioTimeline
					effect={effect}
					edit={edit}
					player={player}
					playing={playing}
					scrub={scrub}
				/>
				<LibraryPanel
					close={() => setLibrary(false)}
					current={effect}
					images={images}
					select={select}
				>
					<div className="catalog-seed">
						<SeedControl effect={effect} edit={edit} />
					</div>
				</LibraryPanel>
			</div>
			{error && (
				<div role="alert">
					{error}
					<button type="button" title="Dismiss" onClick={() => setError("")}>
						<X />
					</button>
				</div>
			)}
		</main>
	);
}
