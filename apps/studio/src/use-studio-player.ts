// Drives the Studio preview: player lifecycle, frame loop, shortcuts and autosave.
import type { ParticleStage, Runtime } from "@genavfx/core";
import { Preview } from "@genavfx/three";
import { useEffect, useRef, useState } from "react";
import type { LibraryEffect } from "./library-effects";
import { dashboardSampler } from "./performance-dashboard";
import { Player, type Profile } from "./player";
import { storage } from "./studio-draft-storage";

export function useStudioPlayer({
	runtime,
	stage,
	effect,
	profile,
	double,
	move,
	setError,
	setFocus,
	setTune,
	setLibrary,
}: {
	runtime: Runtime;
	stage: ParticleStage;
	effect: LibraryEffect;
	profile: Profile;
	double: boolean;
	move: (direction: number) => void;
	setError: (error: string) => void;
	setFocus: (focus: boolean) => void;
	setTune: (tune: boolean) => void;
	setLibrary: (library: boolean) => void;
}) {
	const [saved, setSaved] = useState(false);
	const [playing, setPlaying] = useState(false);
	const canvas = useRef<HTMLCanvasElement>(null);
	const player = useRef<Player | null>(null);
	useEffect(() => {
		if (!canvas.current) return;
		let preview: Preview;
		try {
			preview = new Preview(canvas.current);
		} catch (e) {
			setError(String(e));
			return;
		}
		const p: Player = new Player(
			runtime,
			stage,
			preview,
			dashboardSampler(runtime, preview, () => p.getParticleStatistics()),
		);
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
			const played = p.time / Number(track.max);
			get("cursor").style.left = `${100 * played}%`;
			// The stylesheet fills the bar up to the cursor from this fraction.
			track.parentElement?.style.setProperty("--played", String(played));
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
			p.dispose();
			preview.dispose();
			runtime.disposeRuntime();
			stage.dispose();
		};
	}, [runtime, stage, move, setError, setFocus, setTune, setLibrary]);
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
	return { canvas, player, playing, saved, scrub };
}
