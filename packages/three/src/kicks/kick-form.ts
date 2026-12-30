import type { Vector3 } from "three";
import type { FormStage } from "../summon/stage";

/** The names of all forms. */
export type KickName =
	| "blazing-ox"
	| "leaping-carp"
	| "kite-stoop"
	| "noodle-cyclone"
	| "scorpion-sting"
	| "black-sun"
	| "swallow-flight"
	| "dancing-lion"
	| "twin-cobras"
	| "stone-ram"
	| "tile-wall"
	| "widows-web"
	| "lotus-gate"
	| "umbrella-bloom"
	| "kraken-grip"
	| "great-drum"
	| "moon-hare"
	| "sleeping-tiger"
	| "thunder-cage"
	| "paper-cranes"
	| "turtle-dome";

/**
 * One moment of a form. The picture derives from it alone, so any moment can be drawn again.
 * Lengths are metres and +Y is up.
 */
export interface KickMoment {
	/** The form gathers behind the player, then does its work, then goes out. */
	act: "gather" | "work" | "burst";
	/** How far the act has come, from 0 to 1. */
	t: number;
	/** Seconds, for shimmer, steps and beating wings. */
	clock: number;
	/**
	 * Gathering: the feet of the player. Work: the ball, the runner or the middle of a wall, web or goal line.
	 * Burst: where the work ended.
	 */
	at: Vector3;
	/** Level unit vector in which it faces. */
	way: Vector3;
	/** Forms that travel: the place at `s` from 0 to 1. */
	path?: (s: number) => Vector3;
	/** Guards that take blows: how much of them is used up, from 0 to 1. */
	wear?: number;
	/** The wall and the web at work: the share of their full width, for smaller fields. Their height stays. */
	breadth?: number;
	/** The two cobras at work: draw only this one, 0 or 1, and let it run along `path`. */
	part?: number;
}
export type KickForm = (moment: KickMoment) => void;
export interface KickLook {
	/** Main colour, a second one for the hottest parts, and the outline. */
	tint: number;
	hot: number;
	rim: number;
	/** Petals of the seal on the ground. */
	petals: number;
}
export type MakeForm = (stage: FormStage) => KickForm;
