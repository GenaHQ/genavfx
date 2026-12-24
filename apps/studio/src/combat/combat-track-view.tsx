// The strips over the Combat timeline: what each part of it is, and the camera
// work of a fight plan.
import type { Beat } from "@genavfx/combat";
import { angles, directed } from "./cinema-director";
import type { Segment } from "./combat-track";

export function PhaseTrack({
	segments,
	active,
}: {
	segments: Segment[];
	active: number;
}) {
	return (
		<div id="phases">
			{segments.map(({ key, label, detail, title, weight, side }, i) => (
				<div
					key={key}
					className={i === active ? "active" : undefined}
					data-side={side}
					title={title}
					style={{ flex: weight }}
				>
					{label}
					{detail && <span>{detail}</span>}
				</div>
			))}
		</div>
	);
}

/** One button per attack, as wide as the attack is long. */
export function DirectorShots({
	beats,
	active,
	select,
}: {
	beats: readonly Beat[];
	active: number;
	select: (index: number) => void;
}) {
	return (
		// biome-ignore lint/a11y/useSemanticElements: a row of buttons, not form fields.
		<div
			id="shots"
			role="group"
			aria-label="Cinema Director"
			hidden={!beats.length}
		>
			{beats.map((beat, i) => {
				const { camera, speed, shake, depth } = directed(beat);
				const title = [
					angles[camera],
					`${speed}×`,
					`Shake ${shake}`,
					`Depth of field ${depth}`,
				].join(" · ");
				return (
					<button
						type="button"
						key={beat.index}
						className={i === active ? "active" : undefined}
						style={{ flex: beat.duration }}
						title={title}
						aria-label={`${i + 1} · ${title}`}
						onClick={() => select(i)}
					>
						{angles[camera]}
					</button>
				);
			})}
		</div>
	);
}
