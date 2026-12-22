// Studio timeline footer: transport controls, playback speed and scrubber.
import type { Effect } from "@genavfx/core";
import {
	Film,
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
						if (player.current) player.current.speed = Number(e.target.value);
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
	);
}
