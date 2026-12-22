// VFX Studio workspace: composes the library, preview, timeline and inspector.
import type { Effect, Runtime } from "@genavfx/core";
import { Activity, X } from "lucide-react";
import { useState } from "react";
import { Inspector, LibraryPanel, SeedControl } from "./panels";
import { type Profile, quality } from "./player";
import { StudioHeader } from "./studio-header";
import { StudioTimeline } from "./studio-timeline";
import { StudioViewport } from "./studio-viewport";
import { useEffectHistory } from "./use-effect-history";
import { useStudioPlayer } from "./use-studio-player";

export function Studio({
	runtime,
	images,
}: {
	runtime: Runtime;
	images: Record<string, string>;
}) {
	const { list, index, effect, edit, move } = useEffectHistory(runtime);
	const [profile, setProfile] = useState<Profile>("Ultra");
	const [double, setDouble] = useState(false);
	const [tune, setTune] = useState(false);
	const [library, setLibrary] = useState(() => innerWidth > 800);
	const [grid, setGrid] = useState(true);
	const [focus, setFocus] = useState(false);
	const [error, setError] = useState("");
	const { canvas, player, playing, saved, scrub } = useStudioPlayer({
		runtime,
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
			edit(runtime.loadEffect(await input.text()));
			setError("");
		} catch (e) {
			setError(String(e));
		}
	}
	function select(next: Effect) {
		if (innerWidth <= 800) setLibrary(false);
		edit(next);
		player.current?.restart();
	}
	return (
		<main
			className={[
				"catalog",
				focus ? "focus" : "",
				tune ? "tuning" : "",
				library ? "browsing" : "",
				grid ? "with-grid" : "",
			].join(" ")}
		>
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
			<LibraryPanel current={effect} images={images} select={select} />
			<article>
				<StudioViewport
					effect={effect}
					canvas={canvas}
					player={player}
					load={load}
					focus={focus}
					setFocus={setFocus}
				/>
				<div className="catalog-seed">
					<SeedControl effect={effect} edit={edit} />
				</div>
				<div className="catalog-live">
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
				<StudioTimeline
					effect={effect}
					edit={edit}
					player={player}
					playing={playing}
					scrub={scrub}
				/>
			</article>
			<Inspector
				effect={effect}
				edit={edit}
				double={double}
				toggle={() => setDouble(!double)}
			/>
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
