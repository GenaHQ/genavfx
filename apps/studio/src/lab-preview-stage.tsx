// Lab preview canvas with its transport controls, layer tracks and scrubber.
import type { DocumentVFX } from "@genavfx/core";
import { ChevronDown, Pause, Play, RotateCcw } from "lucide-react";
import { useState } from "react";
import { bandStyle, layerKey, type View } from "./lab-view-helpers";
import { useLabPreviewPlayback } from "./use-lab-preview-playback";

export function Preview({
	doc,
	view,
	report,
	revision,
}: {
	revision: number;
	doc: DocumentVFX;
	view: View;
	report: (error: string) => void;
}) {
	const [expanded, setExpanded] = useState(true);
	const {
		canvas,
		timeline,
		cursor,
		readout,
		stats,
		clock,
		playing,
		setPlaying,
		end,
	} = useLabPreviewPlayback({ doc, view, report, revision });
	return (
		<div className="lab-stage">
			<div className="lab-frame">
				<canvas ref={canvas} aria-label={doc.name} />
				<div
					className="lab-metrics"
					ref={stats}
					title="Estimated geometry, instance and render target memory"
				/>
			</div>
			<div className="lab-timeline">
				<div className="lab-row lab-transport">
					<button
						type="button"
						className="play"
						aria-label={playing ? "Pause" : "Play"}
						onClick={() => setPlaying(!playing)}
					>
						{playing ? <Pause /> : <Play />}
					</button>
					<button
						type="button"
						title="Restart"
						aria-label="Restart"
						onClick={() => {
							clock.current.time = 0;
							setPlaying(true);
						}}
					>
						<RotateCcw />
					</button>
					<code>
						<span className="lab-time" ref={readout} /> / {end.toFixed(2)} s
					</code>
					<h2 title={doc.name}>{doc.name}</h2>
					<button
						type="button"
						className="lab-toggle-tracks"
						aria-label="Timeline"
						title="Timeline"
						aria-expanded={expanded}
						aria-controls="lab-tracks"
						onClick={() => setExpanded(!expanded)}
					>
						<ChevronDown />
					</button>
				</div>
				<div id="lab-tracks" className="lab-track-scroll" hidden={!expanded}>
					<div className="lab-tracks">
						<div className="lab-scale">
							{[0, 1, 2, 3, 4, 5, 6, 7, 8].map((tick) => (
								<code key={tick}>{((end * tick) / 8).toFixed(2)}</code>
							))}
						</div>
						{doc.layers.map((layer, index) => (
							<div className="lab-band" key={layerKey(doc.layers, index)}>
								<span>{layer.kind}</span>
								<i style={bandStyle(layer, end)} />
							</div>
						))}
						<div className="lab-scrub">
							<div ref={cursor} className="lab-cursor" />
							<input
								type="range"
								ref={timeline}
								aria-label="Time"
								min={0}
								max={end}
								step="any"
								onInput={(e) => {
									setPlaying(false);
									clock.current.time = e.currentTarget.valueAsNumber;
								}}
							/>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
