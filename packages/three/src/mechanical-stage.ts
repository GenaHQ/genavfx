import type { Object3D } from "three";
import type { RibbonBatch } from "./mechanical-ribbons";

/** XYZ values in meters. */
export type MechanicalPoint = readonly [number, number, number];
/** XYZW quaternion. */
export type MechanicalRotation = readonly [number, number, number, number];
/** Detail of the drawn lines. */
export type MechanicalQuality = "low" | "medium" | "high";
/** Id of an effect, or a document as `ParticleStage.play` of `@genavfx/core` takes it. */
export type MechanicalSource = string | { readonly id: string };

/** The part of `ParticleEffect` that is used here. */
export interface MechanicalPlayed {
	readonly playing: boolean;
	place(position: MechanicalPoint, rotation?: MechanicalRotation): void;
	warp(position: MechanicalPoint, rotation?: MechanicalRotation): void;
	setStrength(strength: number): void;
	pause(): void;
	resume(): void;
	stop(): void;
	kill(): void;
}
/** The part of `ParticleTrail` that is used here. */
export interface MechanicalRibbon {
	extend(position: MechanicalPoint): void;
	cut(): void;
	release(): void;
}
/** The part of `ParticleStage` that is used here. Pass the stage of `@genavfx/core`. */
export interface MechanicalStage {
	play(
		effect: MechanicalSource,
		options?: {
			position?: MechanicalPoint;
			normal?: MechanicalPoint;
			rotation?: MechanicalRotation;
			scale?: number;
			strength?: number;
			colors?: readonly string[];
			seed?: number;
		},
	): MechanicalPlayed;
	trail(options?: {
		width?: number;
		lifetime?: number;
		spacing?: number;
		color?: string;
		endColor?: string;
		opacity?: number;
		additive?: number;
	}): MechanicalRibbon;
	getStatistics(): { effects: number; particles: number; trails: number };
}

/** What the handles share. `MechanicalEffects` owns it. */
export interface MechanicalContext {
	readonly stage: MechanicalStage;
	readonly ribbons: RibbonBatch;
	/** 0 low, 1 medium, 2 high. */
	readonly detail: number;
	/** Whether an object is in the scene that shows the effects. */
	shows(object: Object3D): boolean;
	/** Start something in the stage. Returns `null` when the stage is full, and counts it. */
	attempt<T>(start: () => T): T | null;
	/** The same for a one-shot effect, which `clear` removes and `maxOneShots` limits. */
	launch(start: () => MechanicalPlayed): MechanicalPlayed | null;
}

/** Whether all three values are finite numbers. */
export const finitePoint = (
	point: MechanicalPoint | null | undefined,
): point is MechanicalPoint =>
	!!point && Number.isFinite(point[0] + point[1] + point[2]);
/** A share limited to 0–1. Not a number gives 0. */
export const share = (value: number): number =>
	value > 0 ? Math.min(1, value) : 0;
/** Check an option when it is given. */
export function above(value: number, name: string): number {
	if (!(value > 0 && Number.isFinite(value)))
		throw RangeError(`${name} must be above 0`);
	return value;
}
