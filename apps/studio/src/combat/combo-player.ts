// Draws a combo or a fight plan: both fighters, the director's camera and the
// label over each contact.
import type { Combo } from "@genavfx/combat";
import type { PerspectiveCamera, Texture, Vector3, WebGLRenderer } from "three";
import { responseLabel } from "./cinema-director";
import { cinemaFocus } from "./cinema-focus";
import { comboCamera } from "./combo-camera";
import { comboStage } from "./combo-stage";
import type { Cast } from "./fight-plan-storage";

export function comboPlayer(
	camera: PerspectiveCamera,
	center: Vector3,
	renderer: WebGLRenderer,
	environment: Texture,
	markers: HTMLElement[],
) {
	let stage: ReturnType<typeof comboStage> | undefined;
	const focus = cinemaFocus(renderer);
	const direct = comboCamera(camera, center);
	function prepare(plan: Combo, cast: Cast) {
		stage ??= comboStage();
		stage.scene.environment = environment;
		stage.scene.environmentIntensity = 0.58;
		if (stage.prepare(plan, cast)) renderer.compile(stage.scene, camera);
	}
	/** Draw the prepared plan at `t` seconds and return the beat it is in. */
	function draw(plan: Combo, t: number, cinema: boolean, shake: boolean) {
		const now = plan.at(t);
		if (!stage) return now;
		const { beat, p } = now;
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
		return now;
	}
	return {
		prepare,
		draw,
		dispose() {
			focus.dispose();
			stage?.dispose();
		},
	};
}
