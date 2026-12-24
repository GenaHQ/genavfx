// What the quick tools choose, and how the arena is viewed.
import { type Point, type Technique, techniques } from "@genavfx/combat";
import type { Weapon } from "./armory";

export interface CombatSetup {
	attack: Technique;
	/** Attacks in a row. One is a single attack on the training targets. */
	length: number;
	/** Name of an element pair, or empty. */
	pair: string;
	count: number;
	shield: boolean;
	weapon: Weapon;
	/** Where the effect leaves the attacker, moved by `offset`. */
	origin: "tip" | "hand";
	offset: Point;
}
export const firstSetup: CombatSetup = {
	attack: techniques()[0],
	length: 1,
	pair: "",
	count: 1,
	shield: false,
	weapon: "Auto",
	origin: "tip",
	offset: [0, 0, 0],
};

export interface CombatView {
	cinema: boolean;
	shake: boolean;
	/** Whether playback holds for a moment on contact. */
	stop: boolean;
	speed: number;
}
export const reducedMotion = () =>
	matchMedia("(prefers-reduced-motion: reduce)").matches;
export const firstView = (): CombatView => ({
	cinema: false,
	shake: !reducedMotion(),
	stop: true,
	speed: 1,
});
