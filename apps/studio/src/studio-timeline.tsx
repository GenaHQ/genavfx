// Studio timeline bar: transport controls, the scrubber and the clock on one row.
import type { Effect } from "@genavfx/core";
import {
	Pause,
	Play,
	Repeat2,
	RotateCcw,
	Square,
	StepBack,
	StepForward,
} from "lucide-react";
import type { RefObject } from "react";
import type { Player } from "./player";

export function StudioTimeline({
	effect,
	edit,
	player,
	playing,
	scrub,
}: {
	effect: Effect;
	edit: (next: Effect) => void;
	player: RefObject<Player | null>;
	playing: boolean;
	scrub: (time: number) => void;
}) {
	return (
		<footer className="frame-deck catalog-timeline">
			<nav>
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
						if (player.current) player.current.speed = Number(e.target.value);
					}}
				>
					{[0.25, 0.5, 1, 1.5, 2].map((v) => (
						<option key={v} value={v}>
							{v}×
						</option>
					))}
				</select>
			</nav>
			<div className="frame-scrub track">
				<div className="clip" />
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
			<div className="frame-clock">
				<code id="time" />
				<code>/ {effect.duration.toFixed(2)} s</code>
			</div>
		</footer>
	);
}
