import { type Beat, Combo, type Technique } from "@genavfx/combat";
import type { PerspectiveCamera, Texture, WebGLRenderer } from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
	moves,
	responseLabel,
	shotTrack,
	techniqueLabel,
} from "./cinema-director";
import { cinemaFocus } from "./cinema-focus";
import { comboCamera } from "./combo-camera";
import { comboStage } from "./combo-stage";
import type { Pair } from "./element-pairs";
import { defaultHeroes, fightPlans } from "./fight-plans";

function title(beat: Beat) {
	if (beat.outcome !== "hit") return responseLabel(beat);
	if (beat.action) return moves[beat.action];
	return beat.counter ? "Counter" : String(beat.strike);
}
function phaseTitle(beat: Beat, p: number, custom: boolean) {
	if (beat.opposingUltimate && p >= 0.55) return title(beat);
	if (p >= 0.68)
		return beat.outcome !== "hit" || beat.counter || beat.action
			? title(beat)
			: `Hit ${beat.strike}`;
	if (!custom && (beat.outcome !== "hit" || beat.counter)) return title(beat);
	if (beat.action && (!beat.counter || p < 0.42)) return moves[beat.action];
	if (p < 0.42) return beat.dash ? "Dash" : "Step";
	if (beat.counter) return "Counter";
	return custom ? "Attack" : `Attack ${beat.strike}`;
}
export function comboPlayer(
	camera: PerspectiveCamera,
	controls: OrbitControls,
	renderer: WebGLRenderer,
	environment: Texture,
	markers: HTMLElement[],
	restart: () => void,
	preview: (time: number) => void,
) {
	let stage: ReturnType<typeof comboStage> | undefined;
	const focus = cinemaFocus(renderer);
	const direct = comboCamera(camera, controls.target);
	const node = (id: string) => document.getElementById(id) as HTMLElement;
	const phases = node("phases");
	let length = 1;
	let currentAttack: Technique = "Crescent Cleave";
	let custom: Combo | undefined;
	let actors: [number, number] | undefined;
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
	const highlight = fightPlans(
		() =>
			plan
				? plan.beats.map(({ attacker, attack, outcome, dash, element }) => ({
						element,
						attacker,
						attack,
						outcome,
						dash,
					}))
				: [{ attacker: 0, attack: currentAttack, outcome: "hit", dash: true }],
		(next, index, cast) => {
			actors = cast;
			custom = next;
			if (!next) {
				restart();
				return;
			}
			if (plan !== next) prepare(currentAttack);
			const beat = next.beats[index];
			preview(beat.start + 0.61 * beat.duration);
		},
	);
	function prepare(attack: Technique, pair?: Pair) {
		currentAttack = attack;
		const single = !custom && length === 1;
		node("training").hidden = !single;
		document
			.querySelector<HTMLElement>(".models .file")
			?.toggleAttribute("hidden", !single);
		node("reset").classList.toggle("in-combo", !single);
		plan = custom ?? (single ? undefined : new Combo(attack, length));
		node("time").setAttribute("max", String(plan?.duration ?? 4));
		if (pair && !custom && plan)
			for (const b of plan.beats)
				if (b.attacker === 0) b.element = pair[(b.strike - 1) % 2];
		shotTrack(custom?.beats ?? [], (i) =>
			document
				.querySelectorAll<HTMLButtonElement>("#sequence button")
				[i]?.click(),
		);
		if (!plan) return;
		stage ??= comboStage();
		stage.scene.environment = environment;
		stage.scene.environmentIntensity = 0.58;
		stage.prepare(plan, actors ?? defaultHeroes);
		node("name").textContent = custom ? "Fight Plans" : `${attack} ×${length}`;
		phases.replaceChildren(
			...plan.beats.map((beat) => {
				const div = document.createElement("div");
				div.textContent = custom ? String(beat.index + 1) : title(beat);
				if (custom) {
					div.dataset.side = String(beat.attacker);
					const label = document.createElement("span");
					label.textContent = ` · ${techniqueLabel(beat)}`;
					div.append(label);
				}
				div.title = custom
					? techniqueLabel(beat)
					: beat.outcome === "hit"
						? `${attack} ${beat.strike}`
						: title(beat);
				div.style.flex = String(beat.duration);
				return div;
			}),
		);
	}
	function draw(t: number, cinema: boolean, shake: boolean) {
		if (!plan || !stage) return;
		const { beat, p } = plan.at(t);
		const { actor, defender, source, target, reaction } = stage.draw(
			beat,
			p,
			t,
		);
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
		focus.render(
			stage.scene,
			view,
			cinema ? (beat.depth ?? 0) * Math.min(1, p * 5, (1 - p) * 5) : 0,
		);
		const missed = beat.outcome === "dodge",
			blocked = beat.outcome === "guard";
		const special =
			beat.outcome === "parry" ||
			beat.outcome === "clash" ||
			beat.outcome === "break";
		if (custom) {
			highlight(beat.index);
			for (const [i, b] of Array.from(node("shots").children).entries())
				b.classList.toggle("active", i === beat.index);
			node("name").textContent =
				`${beat.index + 1} · ${beat.attacker === 0 ? "Blue" : "Red"} · ${techniqueLabel(beat)}`;
		}
		node("phase").textContent = phaseTitle(beat, p, !!custom);
		for (const [i, child] of Array.from(phases.children).entries())
			child.classList.toggle("active", i === beat.index);
		for (const [i, m] of markers.entries()) {
			m.hidden = i > 0 || p < 0.68 || p >= 0.98;
			if (m.hidden) continue;
			const v = beat.opposingUltimate ? target.clone() : defender.clone();
			v.y += (beat.opposingUltimate ? 1.27 : 2.22) + (p - 0.68) * 0.8;
			v.project(view);
			m.textContent =
				reaction ??
				(special
					? responseLabel(beat)
					: missed
						? "Dodge"
						: blocked
							? "◇ BLOCK"
							: beat.counter
								? "Counter"
								: "✕ HIT");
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
		dispose: () => {
			focus.dispose();
			stage?.dispose();
		},
	};
}
