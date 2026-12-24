// What the bench can show. An entry builds its props, starts its effects and says what happens every frame.
import type { ParticlePresetName } from "@genavfx/core";
import type { MechanicalEffects } from "@genavfx/three/mechanical";
import type { Group } from "three";
import { contactEffects } from "./effects-contact";
import { fieldEffects } from "./effects-field";
import { motionEffects } from "./effects-motion";
import type { Setting, Values } from "./settings";

export interface BenchContext {
	effects: MechanicalEffects;
	/** Holds the props. It is freed when the entry ends. */
	group: Group;
	values: Values;
	/** Number of a slider. */
	number(key: string): number;
}
export interface BenchRun {
	/** Before the effects advance. */
	update?(seconds: number, time: number): void;
	/** Something happens once: by the Trigger button, and every `period` seconds. */
	fire?(seed: number): void;
}
export interface BenchEffect {
	id: string;
	name: string;
	category: string;
	about: string;
	settings: readonly Setting[];
	/** Seconds between two events. */
	period?: number;
	/** Particle document that the effect plays, for the JSON tab. */
	document?(values: Values): ParticlePresetName;
	start(context: BenchContext): BenchRun;
}

export const benchEffects: readonly BenchEffect[] = [
	...contactEffects,
	...fieldEffects,
	...motionEffects,
];
