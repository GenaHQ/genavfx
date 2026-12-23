import { createDuelStage, cue, duels } from "@genavfx/three/scenes";
import {
	Camera,
	Crosshair,
	Dices,
	Download,
	Library,
	Minus,
	Pause,
	Play,
	Plus,
	Repeat2,
	RotateCcw,
	StepBack,
	StepForward,
} from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { sceneArmor } from "./scene-armor";
import { SceneLibrary } from "./scene-library";
import { WorkspaceNav } from "./workspace-nav";
import "./scenes.css";

// Survival roster indices for the two human roles, in duel script order.
const cast: number[][] = [
	[5, 4], // Vault of Embers
	[4, 5], // Afterglow
	[1, 0], // Samurai Duel
	[0], // Dragon Boss
	[5, 1], // Floating Islands
	[1, 4], // Cyber Arena
	[3, 2], // Frozen Lake
	[0, 2], // Army Battle
];
const styles = ["Cinema", "Natural", "Stylized", "Ink", "Cartoon", "Stepped"];
export function Scenes() {
	const canvas = useRef<HTMLCanvasElement>(null);
	const stage = useRef<ReturnType<typeof createDuelStage> | null>(null);
	const [index, setIndex] = useState(0);
	const [tools, setTools] = useState(true);
	const [library, setLibrary] = useState(true);
	const [playing, setPlaying] = useState(true);
	const [loop, setLoop] = useState(false);
	const [speed, setSpeed] = useState(1);
	const [cinema, setCinema] = useState(true);
	const [zoom, setZoom] = useState(1);
	const [mist, setMist] = useState(true);
	const [style, setStyle] = useState("Cinema");
	const [time, show] = useState(0);
	const clock = useRef(0);
	const film = duels[index];
	const { act, shot } = cue(index, time);
	function seek(t: number) {
		clock.current = Math.min(film.duration, Math.max(0, t));
		show(clock.current);
	}
	function play(i: number, a: number) {
		setIndex(i);
		setCinema(true);
		setZoom(1);
		clock.current = (a * duels[i].duration) / duels[i].acts.length;
		show(clock.current);
		setPlaying(true);
		setLibrary(false);
	}
	useEffect(() => {
		if (!canvas.current) return;
		const world = createDuelStage(canvas.current, index, (scene, side) =>
			sceneArmor(cast[scene][side < 0 ? 0 : 1]),
		);
		stage.current = world;
		return () => world.dispose();
	}, [index]);
	useEffect(() => {
		let frame = 0,
			last = performance.now(),
			updated = 0;
		const tick = (now: number) => {
			let t = clock.current;
			if (playing && !library) {
				t += Math.min(0.1, (now - last) / 1000) * speed;
				if (t >= film.duration) {
					if (loop) t %= film.duration;
					else {
						t = film.duration;
						setPlaying(false);
					}
				}
				clock.current = t;
			}
			last = now;
			stage.current?.render(
				style === "Stepped" && t < film.duration ? Math.floor(t * 12) / 12 : t,
				cinema,
				mist,
				zoom,
			);
			if (now - updated > 48 || !playing) {
				show(t);
				updated = now;
			}
			if (!library) frame = requestAnimationFrame(tick);
		};
		tick(last);
		return () => cancelAnimationFrame(frame);
	}, [playing, library, film, speed, cinema, mist, style, zoom, loop]);
	function scale(factor: number) {
		if (cinema) setZoom((z) => Math.max(0.6, Math.min(2, z * factor)));
		else stage.current?.zoomBy(1 / factor);
	}
	function capture() {
		const source = canvas.current;
		if (!source) return;
		const image = document.createElement("canvas");
		image.width = source.width;
		image.height = source.height;
		const ctx = image.getContext("2d");
		if (!ctx) return;
		ctx.filter = getComputedStyle(source).filter;
		ctx.drawImage(source, 0, 0);
		const link = document.createElement("a");
		link.href = image.toDataURL();
		link.download = `${film.name}-${clock.current.toFixed(2)}.png`;
		link.click();
	}
	function step(by: number) {
		const next = Math.max(
			0,
			Math.min(film.shots - 1, cue(index, clock.current).shot + by),
		);
		const a = film.acts.findIndex(
			(_, i) => Math.round(((i + 1) * film.shots) / film.acts.length) > next,
		);
		const start = Math.round((a * film.shots) / film.acts.length);
		const count = Math.round(((a + 1) * film.shots) / film.acts.length) - start;
		seek(
			((a + (next - start) / count) * film.duration) / film.acts.length +
				0.00001,
		);
		setPlaying(false);
	}
	return (
		<main className="frame scenes">
			<WorkspaceNav current="Scenes" />
			<div className="frame-body">
				<header className="frame-bar">
					<div className="frame-title">
						<div className="frame-name">{film.name}</div>
						<button type="button" onClick={() => setLibrary(true)}>
							<Library />
							Library
						</button>
						<button
							type="button"
							onClick={() => play(Math.floor(Math.random() * duels.length), 0)}
						>
							<Dices />
							Random
						</button>
					</div>
					<div className="frame-actions">
						<button
							type="button"
							className="scene-fold"
							title={tools ? "Hide camera tools" : "Show camera tools"}
							aria-expanded={tools}
							aria-pressed={tools}
							aria-controls="scene-grade scene-view"
							onClick={() => setTools(!tools)}
						>
							<Camera />
						</button>
						<div id="scene-grade" hidden={!tools} className="scene-grade">
							<select
								aria-label="Style"
								value={style}
								onChange={(e) => setStyle(e.target.value)}
							>
								{styles.map((s) => (
									<option key={s}>{s}</option>
								))}
							</select>
							<button
								type="button"
								aria-pressed={mist}
								onClick={() => setMist(!mist)}
							>
								Mist
							</button>
							<button
								type="button"
								className="primary"
								title="Export PNG"
								onClick={capture}
							>
								<Download />
								Export
							</button>
						</div>
					</div>
				</header>
				<div className="frame-work">
					<div className="frame-stage">
						<canvas ref={canvas} data-style={style} aria-label={film.name} />
						<div
							id="scene-view"
							hidden={!tools}
							className="frame-stage-tools scene-view"
						>
							<button
								type="button"
								className="text"
								aria-pressed={!cinema}
								onClick={() => {
									stage.current?.reset();
									setCinema(false);
								}}
							>
								Side view
							</button>
							<button
								type="button"
								className="text"
								aria-pressed={cinema}
								onClick={() => setCinema(true)}
							>
								Cinematic
							</button>
							<button
								type="button"
								title="Zoom out"
								onClick={() => scale(0.85)}
							>
								<Minus />
							</button>
							<button
								type="button"
								title="Reset camera"
								onClick={() => {
									setZoom(1);
									stage.current?.reset();
								}}
							>
								<Crosshair />
							</button>
							<button
								type="button"
								title="Zoom in"
								onClick={() => scale(1 / 0.85)}
							>
								<Plus />
							</button>
						</div>
					</div>
				</div>
				<footer className="frame-deck scene-deck">
					<nav>
						<button
							type="button"
							className="play"
							title={playing ? "Pause" : "Play"}
							onClick={() => {
								if (!playing && time >= film.duration) seek(0);
								setPlaying(!playing);
							}}
						>
							{playing ? (
								<Pause fill="currentColor" />
							) : (
								<Play fill="currentColor" />
							)}
						</button>
						<button type="button" title="Restart" onClick={() => seek(0)}>
							<RotateCcw />
						</button>
						<button
							type="button"
							title="Previous shot"
							disabled={!shot}
							onClick={() => step(-1)}
						>
							<StepBack />
						</button>
						<button
							type="button"
							title="Next shot"
							disabled={shot === film.shots - 1}
							onClick={() => step(1)}
						>
							<StepForward />
						</button>
						<button
							type="button"
							title="Loop"
							aria-pressed={loop}
							onClick={() => setLoop(!loop)}
						>
							<Repeat2 />
						</button>
						<select
							aria-label="Speed"
							value={speed}
							onChange={(e) => setSpeed(Number(e.target.value))}
						>
							{[0.25, 0.5, 1, 1.5, 2].map((s) => (
								<option key={s} value={s}>
									{s}×
								</option>
							))}
						</select>
						<select
							aria-label="Act"
							value={act}
							onChange={(e) =>
								seek(
									(Number(e.target.value) * film.duration) / film.acts.length +
										0.00001,
								)
							}
						>
							{film.acts.map((a, i) => (
								<option key={a} value={i}>
									{i + 1} · {a}
								</option>
							))}
						</select>
						<span className="scene-shot">
							{shot + 1} / {film.shots}
						</span>
					</nav>
					<input
						className="frame-scrub"
						aria-label="Scene time"
						type="range"
						step=".001"
						min="0"
						max={film.duration}
						value={time}
						style={{ "--played": time / film.duration } as CSSProperties}
						onChange={(e) => seek(Number(e.target.value))}
					/>
					<div className="frame-clock">
						<output>
							{time.toFixed(2)} / {film.duration.toFixed(2)} s
						</output>
					</div>
				</footer>
			</div>
			{library && <SceneLibrary play={play} close={() => setLibrary(false)} />}
		</main>
	);
}
