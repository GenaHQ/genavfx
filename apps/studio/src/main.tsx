import {
	createRuntime,
	type Effect,
	presets,
	type Runtime,
} from "@genavfx/core";
import { Preview } from "@genavfx/three";
import {
	Activity,
	Camera,
	Check,
	Crosshair,
	Dices,
	Download,
	Film,
	Grid3X3,
	Library,
	Maximize,
	Minimize,
	Minus,
	Pause,
	Play,
	Plus,
	Redo2,
	Repeat2,
	RotateCcw,
	SlidersHorizontal,
	Square,
	StepBack,
	StepForward,
	Undo2,
	Upload,
	X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Inspector, LibraryPanel, SeedControl } from "./panels";
import { dashboardSampler } from "./performance-dashboard";
import { Player, type Profile, quality, thumbnails } from "./player";
import { Scenes } from "./scenes";
import { WorkspaceNav } from "./workspace-nav";
import "./studio.css";
import "./catalog.css";
import { Lab } from "./lab";

const storage = "genavfx.studio.v1";
function download(name: string, url: string) {
	const a = document.createElement("a");
	a.href = url;
	a.download = name;
	a.click();
}
function initial(runtime: Runtime) {
	const preset = presets.find(
		(p) => p.id === new URLSearchParams(location.search).get("preset"),
	);
	if (preset) return preset;
	try {
		const saved = localStorage.getItem(storage);
		if (saved) return runtime.loadEffect(saved);
	} catch (error) {
		console.warn(error);
	}
	return presets[0];
}
function Studio({
	runtime,
	images,
}: {
	runtime: Runtime;
	images: Record<string, string>;
}) {
	const [history, setHistory] = useState(() => ({
		list: [initial(runtime)],
		index: 0,
	}));
	const { list, index } = history;
	const effect = list[index];
	const [profile, setProfile] = useState<Profile>("Ultra");
	const [double, setDouble] = useState(false);
	const [tune, setTune] = useState(false);
	const [library, setLibrary] = useState(() => innerWidth > 800);
	const [grid, setGrid] = useState(true);
	const [focus, setFocus] = useState(false);
	const [saved, setSaved] = useState(false);
	const [error, setError] = useState("");
	const [playing, setPlaying] = useState(false);
	const canvas = useRef<HTMLCanvasElement>(null);
	const file = useRef<HTMLInputElement>(null);
	const player = useRef<Player | null>(null);
	function edit(next: Effect) {
		if (JSON.stringify(next) === JSON.stringify(effect)) return;
		const past = list.slice(0, index + 1).slice(-100);
		setHistory({ list: [...past, next], index: past.length });
	}
	const move = useCallback((direction: number) => {
		setHistory((h) => ({
			...h,
			index: Math.max(0, Math.min(h.index + direction, h.list.length - 1)),
		}));
	}, []);
	async function load(input: File) {
		try {
			edit(runtime.loadEffect(await input.text()));
			setError("");
		} catch (e) {
			setError(String(e));
		}
	}
	useEffect(() => {
		if (!canvas.current) return;
		let preview: Preview;
		try {
			preview = new Preview(canvas.current);
		} catch (e) {
			setError(String(e));
			return;
		}
		const p = new Player(runtime, preview, dashboardSampler(runtime, preview));
		player.current = p;
		const get = (id: string) => document.getElementById(id) as HTMLElement;
		const track = get("track") as HTMLInputElement;
		let raf = 0,
			last = performance.now(),
			active = false;
		const redrawView = () => {
			runtime.setView(preview.getView());
			p.draw(0);
		};
		preview.enableOrbit(redrawView);
		const resize = new ResizeObserver(redrawView);
		resize.observe(canvas.current);
		function frame(now: number) {
			p.frame((now - last) / 1000);
			last = now;
			if (active !== p.playing) {
				active = p.playing;
				setPlaying(active);
			}
			track.value = String(p.time);
			get("cursor").style.left = `${(100 * p.time) / Number(track.max)}%`;
			get("time").textContent = `${p.time.toFixed(2)} s`;
			raf = requestAnimationFrame(frame);
		}
		raf = requestAnimationFrame(frame);
		function shortcuts(e: KeyboardEvent) {
			if (
				e.target instanceof HTMLInputElement ||
				e.target instanceof HTMLSelectElement
			)
				return;
			if (document.querySelector("dialog[open]")) return;
			if (e.key === "Escape") {
				if (document.querySelector(".catalog.focus")) {
					setFocus(false);
					return;
				}

				setTune(false);
				setLibrary(false);
			}
			if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
				e.preventDefault();
				p.toggle();
			}
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
				e.preventDefault();
				move(e.shiftKey ? 1 : -1);
			}
		}
		window.addEventListener("keydown", shortcuts);
		return () => {
			resize.disconnect();
			window.removeEventListener("keydown", shortcuts);
			cancelAnimationFrame(raf);
			p.clear();
			preview.dispose();
			runtime.disposeRuntime();
		};
	}, [runtime, move]);
	useEffect(() => {
		player.current?.sync(effect, profile, double);
		try {
			localStorage.setItem(storage, JSON.stringify(effect));
			setSaved(true);
		} catch {
			setSaved(false);
		}
	}, [effect, profile, double]);
	function scrub(time: number) {
		const p = player.current;
		if (p) {
			p.seek(time);
			p.playing = false;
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
			<LibraryPanel current={effect} images={images} select={select} />
			<article>
				<div
					className="viewport"
					role="application"
					aria-label="Preview"
					onDragOver={(e) => e.preventDefault()}
					onDrop={(e) => {
						e.preventDefault();
						const f = e.dataTransfer.files[0];
						if (f) void load(f);
					}}
				>
					<canvas ref={canvas} aria-label={effect.name} />
					<nav>
						<button
							type="button"
							title="Zoom out"
							onClick={() => player.current?.preview.zoomBy(1 / 1.2)}
						>
							<Minus />
						</button>
						<button
							type="button"
							title="Reset camera"
							onClick={() => player.current?.preview.resetView()}
						>
							<Crosshair />
						</button>
						<button
							type="button"
							title="Zoom in"
							onClick={() => player.current?.preview.zoomBy(1.2)}
						>
							<Plus />
						</button>
						<button
							type="button"
							title="Screenshot"
							onClick={() => {
								player.current?.draw(0);
								if (canvas.current)
									download(`${effect.id}.png`, canvas.current.toDataURL());
							}}
						>
							<Camera />
						</button>
						<button
							type="button"
							title={focus ? "Exit fullscreen preview" : "Fullscreen preview"}
							onClick={() => setFocus(!focus)}
						>
							{focus ? <Minimize /> : <Maximize />}
						</button>
					</nav>
				</div>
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
				<footer>
					<nav>
						<b>
							<Film />
							Timeline
						</b>
						<div className="grow" />
						<button
							type="button"
							title="Restart"
							onClick={() => player.current?.restart()}
						>
							<RotateCcw />
						</button>
						<button
							type="button"
							title="Previous frame"
							onClick={() => scrub((player.current?.time ?? 0) - 1 / 60)}
						>
							<StepBack />
						</button>
						<button
							type="button"
							className="play"
							title={playing ? "Pause" : "Play"}
							onClick={() => player.current?.toggle()}
						>
							{playing ? (
								<Pause fill="currentColor" />
							) : (
								<Play fill="currentColor" />
							)}
						</button>
						<button
							type="button"
							title="Next frame"
							onClick={() => scrub((player.current?.time ?? 0) + 1 / 60)}
						>
							<StepForward />
						</button>
						<button
							type="button"
							title="Stop"
							onClick={() => player.current?.stop()}
						>
							<Square fill="currentColor" />
						</button>
						<button
							type="button"
							title="Loop"
							aria-pressed={effect.loop}
							onClick={() => edit({ ...effect, loop: !effect.loop })}
						>
							<Repeat2 />
						</button>
						<select
							aria-label="Speed"
							defaultValue={1}
							onChange={(e) => {
								if (player.current)
									player.current.speed = Number(e.target.value);
							}}
						>
							{[0.25, 0.5, 1, 1.5, 2].map((v) => (
								<option key={v} value={v}>
									{v}×
								</option>
							))}
						</select>
						<div className="grow" />
						<code id="time" />
						<code>/ {effect.duration.toFixed(2)} s</code>
					</nav>
					<div className="track">
						<div className="ruler">
							{[0, 1, 2, 3, 4].map((i) => (
								<code key={i}>{((effect.duration * i) / 4).toFixed(2)}s</code>
							))}
						</div>
						<div className="clip">{effect.name}</div>
						<div id="cursor" />
						<input
							type="range"
							aria-label="Timeline"
							id="track"
							max={effect.duration}
							step=".001"
							onInput={(e) => scrub(e.currentTarget.valueAsNumber)}
						/>
					</div>
				</footer>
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
const root = createRoot(document.getElementById("root") as HTMLElement);
root.render("Loading GenaVFX…");
createRuntime()
	.then((runtime) => {
		if (/\/scenes\/?$|\/GenaVFX-Scenes\.html$/i.test(location.pathname)) {
			runtime.disposeRuntime();
			document.title = "GenaVFX · Scenes";
			root.render(<Scenes />);
		} else if (/\/lab\/?$|\/GenaVFX-Lab\.html$/i.test(location.pathname)) {
			runtime.disposeRuntime();
			document.title = "GenaVFX · VFX Laboratory";
			root.render(<Lab />);
		} else
			root.render(<Studio runtime={runtime} images={thumbnails(runtime)} />);
	})
	.catch((error) => root.render(<div role="alert">{String(error)}</div>));
