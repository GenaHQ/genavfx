// Character workspace in the shared frame: swap in a rigged character and let
// any catalog effect follow one of its bones.
import { presets, type Runtime } from "@genavfx/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { ModelFile, PlayButton } from "../playback-controls";
import { WorkspaceNav } from "../workspace-nav";
import { CharacterEngine, startState } from "./character-engine";
import { WeaponPanel } from "./weapon-panel";

const categories = [...new Set(presets.map(({ category }) => category))];

export function Character({ runtime }: { runtime: Runtime }) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const slider = useRef<HTMLInputElement>(null);
	const clock = useRef<HTMLOutputElement>(null);
	const running = useRef<CharacterEngine | null>(null);
	const engine = useCallback(() => running.current, []);
	const [state, show] = useState(startState);
	useEffect(() => {
		if (!canvas.current || !slider.current || !clock.current) return;
		try {
			const made = new CharacterEngine(
				canvas.current,
				{ slider: slider.current, clock: clock.current },
				runtime,
				show,
			);
			running.current = made;
			return () => {
				running.current = null;
				made.dispose();
			};
		} catch (error) {
			show((now) => ({ ...now, notice: String(error) }));
		}
	}, [runtime]);
	return (
		<main id="character" className="frame">
			<WorkspaceNav />
			<div className="frame-body">
				<header className="frame-bar">
					<div className="frame-title">
						<div className="frame-name">Character</div>
					</div>
					<div className="frame-actions">
						<ModelFile
							id="model"
							read={(file) => engine()?.importCharacter(file)}
						>
							Import GLB / glTF
						</ModelFile>
						<button
							type="button"
							id="reset"
							className="secondary"
							hidden={!state.imported}
							onClick={() => engine()?.showSample()}
						>
							Sample character
						</button>
					</div>
				</header>
				<div className="frame-work">
					<div className="frame-stage">
						<canvas ref={canvas} aria-label="Character preview" />
						<output id="notice" role="alert" hidden={!state.notice}>
							{state.notice}
						</output>
					</div>
					<aside className="frame-panel">
						<h2>Character</h2>
						<label>
							Animation
							<select
								id="clip"
								disabled={!state.clips.length}
								value={state.clip}
								onChange={(e) => engine()?.choose({ clip: e.target.value })}
							>
								{/* A file may repeat a name. It is chosen by name, so once is enough. */}
								{[...new Set(state.clips)].map((name) => (
									<option key={name}>{name}</option>
								))}
							</select>
						</label>
						<WeaponPanel weapon={state.weapon} engine={engine} />
						<h2>Effect</h2>
						<label>
							Attach to
							<select
								id="anchor"
								disabled={!state.anchors.length}
								value={state.anchor}
								onChange={(e) => engine()?.choose({ anchor: e.target.value })}
							>
								{state.anchors.map((name) => (
									<option key={name}>{name}</option>
								))}
							</select>
						</label>
						<output id="bone">{state.bone}</output>
						<label>
							Effect
							<select
								id="effect"
								value={state.effect}
								onChange={(e) => engine()?.choose({ effect: e.target.value })}
							>
								{categories.map((category) => (
									<optgroup key={category} label={category}>
										{presets
											.filter((preset) => preset.category === category)
											.map(({ name }) => (
												<option key={name}>{name}</option>
											))}
									</optgroup>
								))}
							</select>
						</label>
						<label>
							Trigger
							<select
								id="trigger"
								value={state.onSwing ? "On swing" : "Always"}
								onChange={(e) =>
									engine()?.setOnSwing(e.target.value === "On swing")
								}
							>
								<option>Always</option>
								<option>On swing</option>
							</select>
						</label>
						<label id="swing" hidden={!state.onSwing}>
							Swing speed
							<input
								type="range"
								id="swing-speed"
								min={0.5}
								max={8}
								step={0.1}
								value={state.swingSpeed}
								onInput={(e) =>
									engine()?.setSwingSpeed(e.currentTarget.valueAsNumber)
								}
							/>
						</label>
					</aside>
				</div>
				<footer className="frame-deck">
					<nav aria-label="Playback">
						<PlayButton
							id="play"
							playing={state.playing}
							toggle={() => engine()?.toggle()}
						/>
					</nav>
					<input
						ref={slider}
						className="frame-scrub"
						type="range"
						id="time"
						aria-label="Timeline"
						min={0}
						max={1}
						step={0.001}
						defaultValue={0}
						onInput={(e) => engine()?.seek(e.currentTarget.valueAsNumber)}
					/>
					<div className="frame-clock">
						<output id="clock" ref={clock} />
					</div>
				</footer>
			</div>
		</main>
	);
}
