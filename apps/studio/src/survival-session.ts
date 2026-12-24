import { useEffect, useRef, useState } from "react";
import { SurvivalRun } from "../../../packages/core/src/generated/genavfx_wasm.js";
import { type Frame, survivalStage } from "./survival-stage";

export function useSurvival(hero: number, normal: number, ultimate: number) {
	const hitLayer = useRef<HTMLDivElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const [frame, setFrame] = useState<Frame>();
	const [menu, setMenu] = useState(true),
		[paused, setPaused] = useState(false);
	const actions = useRef({
		start: () => {},
		pause: () => {},
		back: () => {},
		choose: (_i: number) => {},
		input: (_key: string, _on: boolean) => {},
	});
	const stage = useRef<ReturnType<typeof survivalStage> | null>(null);
	useEffect(() => {
		if (!canvas.current || !hitLayer.current) return;
		const view = survivalStage(canvas.current, hitLayer.current);
		stage.current = view;
		return () => view.dispose();
	}, []);
	useEffect(() => {
		const view = stage.current;
		if (!view) return;
		let run = new SurvivalRun(hero, normal, ultimate);
		let data = JSON.parse(run.frame()) as Frame;
		let lobby = true,
			hold = false,
			last = performance.now(),
			raf = 0,
			updated = 0;
		let dash = false,
			cast = false;
		const keys = new Set<string>();
		const clear = () => {
			keys.clear();
			dash = false;
			cast = false;
		};
		function sync() {
			data = JSON.parse(run.frame());
			setFrame(data);
		}
		function reset(start: boolean) {
			clear();
			run.free();
			run = new SurvivalRun(hero, normal, ultimate);
			lobby = !start;
			setMenu(lobby);
			hold = false;
			setPaused(false);
			last = performance.now();
			sync();
		}
		function pause() {
			if (lobby || data.state !== "playing") return;
			hold = !hold;
			if (hold) setFrame(data);
			setPaused(hold);
			clear();
			last = performance.now();
		}
		function choose(i: number) {
			if (data.state !== "upgrade") return;
			run.choose(i);
			clear();
			sync();
		}
		function input(key: string, on: boolean) {
			if (!on) {
				keys.delete(key);
				return;
			}
			if (lobby || hold || data.state !== "playing") return;
			if (key === "Space") dash = true;
			else if (key === "KeyQ") cast = true;
			else keys.add(key);
		}
		actions.current = {
			start: () => reset(true),
			pause,
			back: () => reset(false),
			choose,
			input,
		};
		const down = (e: KeyboardEvent) => {
			if (document.querySelector("dialog[open]")) return;
			if (lobby || e.metaKey || e.ctrlKey || e.altKey) return;
			if (
				![
					"Space",
					"Escape",
					"KeyQ",
					"KeyW",
					"KeyA",
					"KeyS",
					"KeyD",
					"Digit1",
					"Digit2",
					"Digit3",
				].includes(e.code)
			)
				return;
			e.preventDefault();
			if (e.repeat) return;
			if (e.code === "Escape") pause();
			else if (e.code.startsWith("Digit")) choose(Number(e.code.slice(-1)) - 1);
			else input(e.code, true);
		};
		const up = (e: KeyboardEvent) => input(e.code, false);
		const blur = () => {
			clear();
			if (!hold) pause();
		};
		const axis = (a: string, b: string) =>
			Number(keys.has(a)) - Number(keys.has(b));
		const tick = (now: number) => {
			if (!lobby && !hold && document.querySelector("dialog[open]")) pause();
			const elapsed = Math.min(0.12, (now - last) / 1000);
			last = now;
			if (!lobby && !hold && data.state === "playing") {
				run.advance(
					elapsed,
					axis("KeyD", "KeyA"),
					axis("KeyS", "KeyW"),
					dash,
					cast,
				);
				dash = false;
				cast = false;
				const previousTotal = data.totalDamage;
				data = JSON.parse(run.frame());
				if (
					data.totalDamage !== previousTotal ||
					now - updated > 50 ||
					data.state !== "playing"
				) {
					updated = now;
					setFrame(data);
				}
			}
			view.draw(data, lobby, now / 1000, hero);
			raf = requestAnimationFrame(tick);
		};
		setFrame(data);
		window.addEventListener("keydown", down);
		window.addEventListener("keyup", up);
		window.addEventListener("blur", blur);
		raf = requestAnimationFrame(tick);
		return () => {
			cancelAnimationFrame(raf);
			window.removeEventListener("keydown", down);
			window.removeEventListener("keyup", up);
			window.removeEventListener("blur", blur);
			run.free();
		};
	}, [hero, normal, ultimate]);
	return { canvas, hitLayer, frame, menu, paused, actions };
}
