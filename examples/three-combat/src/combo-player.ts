import { type Attack, type Beat, Combo } from "@genavfx/combat";
import type { PerspectiveCamera, WebGLRenderer } from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { comboCamera } from "./combo-camera";
import { comboStage } from "./combo-stage";

function title(beat: Beat) {
	if (beat.outcome === "dodge") return "Dodge";
	if (beat.outcome === "guard") return "Block";
	return beat.counter ? "Counter" : String(beat.strike);
}
export function comboPlayer(
	camera: PerspectiveCamera,
	controls: OrbitControls,
	renderer: WebGLRenderer,
	markers: HTMLElement[],
	restart: () => void,
) {
	let stage: ReturnType<typeof comboStage> | undefined;
	const direct = comboCamera(camera, controls.target);
	const node = (id: string) => document.getElementById(id) as HTMLElement;
	const phases = node("phases");
	let length = 1;
	let plan: Combo | undefined;
	const buttons = Array.from({ length: 6 }, (_, i) => {
		const b = node("combo").appendChild(document.createElement("button"));
		b.type = "button";
		b.textContent = String(i + 1);
		b.setAttribute("aria-pressed", String(length === i + 1));
		b.onclick = () => {
			length = i + 1;
			for (const item of buttons)
				item.setAttribute("aria-pressed", String(item === b));
			restart();
		};
		return b;
	});
	function prepare(attack: Attack) {
		const single = length === 1;
		node("training").hidden = !single;
		document
			.querySelector<HTMLElement>(".models .file")
			?.toggleAttribute("hidden", !single);
		node("reset").classList.toggle("in-combo", !single);
		plan = single ? undefined : new Combo(attack, length);
		if (!plan) return;
		stage ??= comboStage();
		stage.prepare(plan, attack);
		node("name").textContent = `${attack} ×${length}`;
		phases.replaceChildren(
			...plan.beats.map((beat) => {
				const div = document.createElement("div");
				div.textContent = title(beat);
				div.title =
					beat.outcome === "hit" ? `${attack} ${beat.strike}` : title(beat);
				div.style.flex = String(beat.duration);
				return div;
			}),
		);
	}
	function draw(t: number, cinema: boolean, shake: boolean) {
		if (!plan || !stage) return;
		const { beat, p } = plan.at(t);
		const { actor, defender, source, target } = stage.draw(beat, p, t);
		const view = direct(
			beat,
			p,
			actor,
			defender,
			source,
			target,
			cinema,
			shake,
		);
		renderer.render(stage.scene, view);
		const missed = beat.outcome === "dodge",
			blocked = beat.outcome === "guard";
		const phase =
			missed || blocked || beat.counter
				? title(beat)
				: p < 0.42
					? "Dash"
					: p < 0.68
						? `Attack ${beat.strike}`
						: `Hit ${beat.strike}`;
		node("phase").textContent = phase;
		for (const [i, child] of Array.from(phases.children).entries())
			child.classList.toggle("active", i === beat.index);
		for (const [i, m] of markers.entries()) {
			m.hidden = i > 0 || p < 0.68 || p >= 0.98;
			if (m.hidden) continue;
			const v = defender.clone();
			v.y += 2.22 + (p - 0.68) * 0.8;
			v.project(view);
			m.textContent = missed
				? "Dodge"
				: blocked
					? "◇ BLOCK"
					: beat.counter
						? "Counter"
						: "✕ HIT";
			m.style.color = blocked || missed ? "#75eeff" : "#ffbc77";
			m.style.left = `${50 + 50 * v.x}%`;
			m.style.top = `${50 - 50 * v.y}%`;
			m.style.opacity = String(Math.min(1, (0.98 - p) * 10));
		}
	}
	return {
		prepare,
		draw,
		get plan() {
			return plan;
		},
		dispose: () => stage?.dispose(),
	};
}
