// Drives the Lab preview: owns the renderer, animation loop and playback clock.
import { Composition, type DocumentVFX } from "@genavfx/core";
import { LabRenderer } from "@genavfx/three/lab";
import { useEffect, useRef, useState } from "react";
import { duration, type View } from "./lab-view-helpers";

export function useLabPreviewPlayback({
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
	const canvas = useRef<HTMLCanvasElement>(null);
	const timeline = useRef<HTMLInputElement>(null);
	const cursor = useRef<HTMLDivElement>(null);
	const readout = useRef<HTMLSpanElement>(null);
	const stats = useRef<HTMLDivElement>(null);
	const [playing, setPlaying] = useState(
		() => !matchMedia("(prefers-reduced-motion: reduce)").matches,
	);
	const clock = useRef({
		playing,
		view,
		revision,
		end: duration(doc),
		time: playing ? 0 : duration(doc) * 0.3,
	});
	const active = useRef<Composition | null>(null);
	const end = duration(doc);
	useEffect(() => {
		clock.current.view = view;
		clock.current.playing = playing;
	}, [view, playing]);
	useEffect(() => {
		try {
			const composition = new Composition(JSON.stringify(doc));
			active.current = composition;
			const state = clock.current;
			state.end = duration(doc);
			state.time =
				state.revision === revision
					? Math.min(state.time, state.end)
					: state.playing
						? 0
						: state.end * 0.3;
			state.revision = revision;
			return () => {
				active.current = null;
				composition.free();
			};
		} catch (error) {
			report(String(error));
		}
	}, [doc, report, revision]);
	useEffect(() => {
		const element = canvas.current;
		if (!element) return;
		let renderer: LabRenderer;
		try {
			renderer = new LabRenderer(element);
		} catch (error) {
			report(String(error));
			return;
		}
		let frame = 0,
			last = performance.now(),
			sample = last,
			frames = 0;
		function draw(now: number) {
			const state = clock.current;
			const dt = Math.max(0, now - last);
			last = now;
			if (
				active.current &&
				timeline.current &&
				readout.current &&
				stats.current
			) {
				if (state.playing) state.time = (state.time + dt / 1000) % state.end;
				timeline.current.value = String(state.time);
				if (cursor.current)
					cursor.current.style.left = `${(100 * state.time) / state.end}%`;
				readout.current.textContent = state.time.toFixed(2);
				try {
					const result = renderer.render(
						active.current.seek(state.time),
						state.time,
						state.view,
					);
					frames++;
					if (now - sample >= 350) {
						stats.current.textContent = `Particles ${result.particles}   Draw calls ${result.calls}   Frame ${((now - sample) / frames).toFixed(1)} ms   Buffers ≈ ${(result.bytes / 1048576).toFixed(2)} MiB`;
						frames = 0;
						sample = now;
					}
				} catch (error) {
					active.current = null;
					report(String(error));
				}
			}
			frame = requestAnimationFrame(draw);
		}
		frame = requestAnimationFrame(draw);
		return () => {
			cancelAnimationFrame(frame);
			renderer.dispose();
		};
	}, [report]);
	return {
		canvas,
		timeline,
		cursor,
		readout,
		stats,
		clock,
		playing,
		setPlaying,
		end,
	};
}
