import { actions, type Beat, type FightStep, shots } from "@genavfx/combat";

export function techniqueLabel(step: FightStep) {
	return step.opposingUltimate
		? `${step.attack} vs ${step.opposingUltimate}`
		: step.attack;
}
export function responseLabel(step: FightStep) {
	return step.opposingUltimate ? "Ultimate Clash" : responses[step.outcome];
}
export const responses = {
	hit: "Hit",
	guard: "Block",
	dodge: "Dodge",
	parry: "Perfect Parry",
	clash: "Weapon Clash",
	break: "Shield Break",
};
export const moves = {
	launch: "Launch",
	air: "Air Combo",
	slam: "Air Slam",
	teleport: "Teleport Strike",
	finisher: "Finisher",
};
const angles = {
	dynamic: "Dynamic Cinema",
	shoulder: "Shoulder",
	projectile: "Projectile Follow",
	impact: "Impact Close-up",
	bullet: "Bullet Time",
	ground: "Ground Tracking",
	aerial: "Aerial",
};

export function directorFields() {
	const select = (id: string) =>
		document.getElementById(id) as HTMLSelectElement;
	const input = (id: string) => document.getElementById(id) as HTMLInputElement;
	const action = select("action"),
		camera = select("shot"),
		speed = select("shot-speed");
	const shake = input("shot-shake"),
		depth = input("shot-depth"),
		ghost = input("afterimage");
	for (const key of actions) action.add(new Option(moves[key], key));
	for (const key of shots) camera.add(new Option(angles[key], key));
	const fields = [action, camera, speed, shake, depth, ghost];
	return {
		fields,
		set(step: FightStep) {
			action.value = step.action ?? "";
			camera.value = step.camera ?? "dynamic";
			speed.value = String(step.speed ?? 1);
			if (speed.selectedIndex === -1) {
				speed.add(new Option(`${step.speed ?? 1}×`, String(step.speed)));
			}
			speed.value = String(step.speed ?? 1);
			shake.value = String(step.shake ?? 1);
			depth.value = String(step.depth ?? 0);
			ghost.checked = step.afterimage ?? true;
		},
		read() {
			return {
				action: (action.value || undefined) as FightStep["action"],
				camera: camera.value as FightStep["camera"],
				speed: Number(speed.value),
				shake: shake.valueAsNumber,
				depth: depth.valueAsNumber,
				afterimage: ghost.checked,
			};
		},
	};
}

export function shotTrack(beats: Beat[], select: (index: number) => void) {
	const track = document.getElementById("shots") as HTMLElement;
	track.hidden = !beats.length;
	track.replaceChildren(
		...beats.map((beat, i) => {
			const button = document.createElement("button");
			button.type = "button";
			button.style.flex = String(beat.duration);
			const shot = angles[beat.camera ?? "dynamic"];
			button.textContent = shot;
			button.title = [
				shot,
				`${beat.speed ?? 1}×`,
				`Shake ${beat.shake ?? 1}`,
				`Depth of field ${beat.depth ?? 0}`,
			].join(" · ");
			button.setAttribute("aria-label", `${i + 1} · ${button.title}`);
			button.onclick = () => select(i);
			return button;
		}),
	);
}
export function playbackRate(beat: Beat, p: number, cinema: boolean) {
	const bullet = cinema && beat.camera === "bullet";
	const slow = bullet
		? 0.19
		: beat.opposingUltimate && cinema
			? 0.46
			: beat.outcome === "parry"
				? 0.3
				: beat.action === "finisher"
					? 0.48
					: 1;
	const span = bullet ? 0.23 : 0.105;
	const u = Math.max(0, 1 - Math.abs(p - 0.68) / span);
	const freeze =
		!beat.opposingUltimate &&
		beat.attack === "Time Fracture" &&
		p > 0.35 &&
		p < 0.68
			? 0.48
			: 1;
	return (
		(beat.speed ?? 1) * Math.min(freeze, 1 - (1 - slow) * u * u * (3 - 2 * u))
	);
}
