// The two Lab parts that follow the playback clock: the stage with its canvas
// and readings, and the deck with the transport and the layer tracks.
import type { DocumentVFX } from "@genavfx/core";
import { RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { bandStyle, layerKey } from "./lab-view-helpers";
import { PlayButton } from "./playback-controls";
import type { useLabDrop } from "./use-lab-drop";
import type { useLabPreviewPlayback } from "./use-lab-preview-playback";

type Playback = ReturnType<typeof useLabPreviewPlayback>;
type Drop = ReturnType<typeof useLabDrop>;

export function LabStage({
	doc,
	playback,
	drop,
	background,
	children,
}: {
	doc: DocumentVFX;
	playback: Playback;
	drop: Drop;
	background: string;
	children: ReactNode;
}) {
	return (
		<div
			className="frame-stage lab-frame"
			style={{ backgroundColor: background }}
			{...drop.stage}
		>
			<canvas ref={playback.canvas} aria-label={doc.name} />
			{children}
			{!doc.layers.length && (
				<p className="lab-empty">
					No layers yet. Click an item in the Library or drag it here.
				</p>
			)}
			<div className="lab-help">
				Drag to orbit · Right-drag to pan · Scroll to zoom
			</div>
			<div
				className="frame-stage-live lab-metrics"
				ref={playback.stats}
				title="Estimated geometry, instance and render target memory"
			/>
		</div>
	);
}

export function LabDeck({
	doc,
	playback,
	drop,
	tracks,
}: {
	doc: DocumentVFX;
	playback: Playback;
	drop: Drop;
	tracks: boolean;
}) {
	const { timeline, cursor, readout, clock, playing, setPlaying, end } =
		playback;
	return (
		<footer className="frame-deck lab-timeline">
			<nav>
				<PlayButton
					playing={playing}
					disabled={!end}
					toggle={() => setPlaying(!playing)}
				/>
				<button
					type="button"
					title="Restart"
					aria-label="Restart"
					disabled={!end}
					onClick={() => {
						clock.current.time = 0;
						setPlaying(true);
					}}
				>
					<RotateCcw />
				</button>
			</nav>
			<div className="frame-clock">
				<code className="lab-time" ref={readout} />
				<code>/ {end.toFixed(2)} s</code>
			</div>
			<div
				id="lab-tracks"
				className="lab-track-scroll"
				hidden={!tracks || !end}
				{...drop.tracks}
			>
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
						<div ref={drop.line} className="lab-drop-line" hidden />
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
		</footer>
	);
}
