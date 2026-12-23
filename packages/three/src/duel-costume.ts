import type { Group } from "three";

/** Attach visuals to the animated joints without altering the weapon chain. */
export interface DuelCostume {
	torso(body: Group, head: Group): void;
	arm(upper: Group, lower: Group, hand: Group): void;
	leg(thigh: Group, shin: Group, foot: Group): void;
	animate(
		time: number,
		stride: number,
		air: number,
		hit: number,
		windup: number,
	): void;
}

/** Called once per human actor. The stage disposes attached meshes on teardown. */
export type DuelCostumeFactory = (index: number, side: 1 | -1) => DuelCostume;
