// Combat workspace in the shared frame: the arena, the tools that choose what
// fights in it and the track that divides its timeline.
import type { Runtime } from "@genavfx/core";
import { PanelRight, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ModelFile, PlayButton } from "../playback-controls";
import { WorkspaceNav } from "../workspace-nav";
import { CombatEngine, startState } from "./combat-engine";
import {
	type CombatSetup,
	type CombatView,
	firstSetup,
	firstView,
} from "./combat-setup";
import { DirectorShots, PhaseTrack } from "./combat-track-view";
import { FightPlanEditor } from "./fight-plan-editor";
import { QuickTools } from "./quick-tools";
import { useFightPlans } from "./use-fight-plans";

export function Combat({ runtimes }: { runtimes: Runtime[] }) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const markers = useRef<HTMLDivElement>(null);
	const slider = useRef<HTMLInputElement>(null);
	const clock = useRef<HTMLOutputElement>(null);
	const panel = useRef<HTMLElement>(null);
	const engine = useRef<CombatEngine | null>(null);
	const [state, show] = useState(startState);
	const [setup, setSetup] = useState(firstSetup);
	const [view, setView] = useState(firstView);
	const [tools, showTools] = useState(true);
	const plans = useFightPlans({
		seed: () => engine.current?.steps() ?? [],
		show: (plan, index, cast) => engine.current?.direct(plan, index, cast),
		leave: () => engine.current?.leavePlan(),
	});
	useEffect(() => {
		if (
			!canvas.current ||
			!markers.current ||
			!slider.current ||
			!clock.current
		)
			return;
		try {
			const made = new CombatEngine({
				canvas: canvas.current,
				markers: Array.from(markers.current.children) as HTMLElement[],
				readout: { slider: slider.current, clock: clock.current },
				runtimes,
				show,
			});
			engine.current = made;
			return () => {
				engine.current = null;
				made.dispose();
			};
		} catch (error) {
			show((now) => ({ ...now, notice: String(error) }));
		}
	}, [runtimes]);
	function change(part: Partial<CombatSetup>, restart = false) {
		const next = { ...setup, ...part };
		setSetup(next);
		engine.current?.train(next, restart);
	}
	function look(part: Partial<CombatView>) {
		const next = { ...view, ...part };
		setView(next);
		engine.current?.look(next);
	}
	return (
		<main id="combat" className="frame">
			<WorkspaceNav />
			<div className="frame-body">
				<header className="frame-bar">
					<div className="frame-title">
						<div className="frame-name">
							<span id="name">{state.title}</span>
							<small id="phase">{state.phase}</small>
						</div>
					</div>
					<div className="frame-tools">
						<button
							type="button"
							id="plans"
							aria-pressed={plans.open}
							aria-controls="plan-editor"
							onClick={() => {
								// A hidden panel cannot scroll, so show it first.
								flushSync(() => {
									plans.toggle();
									showTools(true);
								});
								panel.current?.scrollTo(0, 0);
							}}
						>
							Fight Plans
						</button>
						<button
							type="button"
							id="cinema"
							aria-pressed={view.cinema}
							title="Side / Cinema"
							onClick={() => look({ cinema: !view.cinema })}
						>
							{view.cinema ? "Cinema" : "Side"}
						</button>
						<button
							type="button"
							id="tools-toggle"
							aria-controls="combat-tools"
							aria-expanded={tools}
							aria-pressed={tools}
							onClick={() => showTools(!tools)}
						>
							<PanelRight />
							Tools
						</button>
					</div>
					<div className="frame-actions">
						<ModelFile
							id="model"
							hidden={!state.single}
							read={(file) => void engine.current?.importModel(file)}
						>
							Import GLB / glTF
						</ModelFile>
						<button
							type="button"
							id="reset"
							className="secondary"
							hidden={!state.imported || !state.single}
							onClick={() => engine.current?.clearModel()}
						>
							Training dummy
						</button>
					</div>
				</header>
				<div className="frame-work">
					<div id="stage" className="frame-stage">
						<canvas ref={canvas} aria-label="Combat arena" />
						{/* The engine places a label over each contact. */}
						<div id="markers" ref={markers}>
							<span />
							<span />
							<span />
						</div>
						<output id="notice" role="alert" hidden={!state.notice}>
							{state.notice}
						</output>
					</div>
					<aside
						id="combat-tools"
						className="frame-panel"
						aria-label="Combat tools"
						ref={panel}
						hidden={!tools}
					>
						<FightPlanEditor
							plans={plans}
							playing={state.active}
							directed={() => {
								if (!view.cinema) look({ cinema: true });
							}}
						/>
						<QuickTools
							hidden={plans.open}
							single={state.single}
							setup={setup}
							change={change}
						/>
						<h2>Playback</h2>
						<label>
							Camera shake
							<input
								type="checkbox"
								id="shake"
								checked={view.shake}
								onChange={(e) => look({ shake: e.target.checked })}
							/>
						</label>
						<label>
							Hit stop
							<input
								type="checkbox"
								id="stop"
								checked={view.stop}
								onChange={(e) => look({ stop: e.target.checked })}
							/>
						</label>
					</aside>
				</div>
				<footer className="frame-deck">
					<nav aria-label="Playback">
						<PlayButton
							id="play"
							playing={state.playing}
							toggle={() => engine.current?.toggle()}
						/>
						<button
							type="button"
							id="restart"
							title="Replay"
							aria-label="Replay"
							onClick={() => engine.current?.replay()}
						>
							<RotateCcw />
						</button>
						<select
							id="speed"
							aria-label="Playback speed"
							value={view.speed}
							onChange={(e) => look({ speed: Number(e.target.value) })}
						>
							{[0.25, 0.5, 1, 2].map((speed) => (
								<option key={speed} value={speed}>{`${speed}×`}</option>
							))}
						</select>
					</nav>
					<div className="frame-scrub combat-track">
						<DirectorShots
							beats={plans.open ? plans.beats : []}
							active={state.active}
							select={plans.select}
						/>
						<PhaseTrack segments={state.track} active={state.active} />
						<input
							ref={slider}
							type="range"
							id="time"
							aria-label="Timeline"
							min={0}
							max={4}
							step={0.001}
							defaultValue={0}
							onInput={(e) =>
								engine.current?.seek(e.currentTarget.valueAsNumber)
							}
						/>
					</div>
					<div className="frame-clock">
						<output id="clock" ref={clock} />
					</div>
				</footer>
			</div>
		</main>
	);
}
