// The words and defaults of a fight step, and how fast the director plays it.
import type { Beat, FightStep } from "@genavfx/combat";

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
export const angles = {
	dynamic: "Dynamic Cinema",
	shoulder: "Shoulder",
	projectile: "Projectile Follow",
	impact: "Impact Close-up",
	bullet: "Bullet Time",
	ground: "Ground Tracking",
	aerial: "Aerial",
};
/** The two sides of a fight, by fighter number. */
export const sides = ["Blue", "Red"] as const;

/** A step with every choice of the director spelled out. */
export function directed(step: FightStep) {
	return {
		...step,
		camera: step.camera ?? "dynamic",
		speed: step.speed ?? 1,
		shake: step.shake ?? 1,
		depth: step.depth ?? 0,
		afterimage: step.afterimage ?? true,
	} satisfies FightStep;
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
