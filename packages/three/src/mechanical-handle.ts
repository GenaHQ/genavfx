import { Matrix4, type Object3D, Quaternion, Vector3 } from "three";
import {
	finitePoint,
	type MechanicalContext,
	type MechanicalPlayed,
	type MechanicalPoint,
	type MechanicalRotation,
	type MechanicalSource,
} from "./mechanical-stage";

/** Options that all handles share. */
export interface MechanicalHandleOptions {
	/**
	 * Object whose local space the points are given in. The effect follows it, and hides while the object is not in
	 * the scene. Without it the points are in world space.
	 */
	parent?: Object3D;
	/** Seconds to fade in after `start` and out after `stop`. */
	fade?: number;
}

/**
 * A lasting effect. Create it with a method of `MechanicalEffects`, which moves and draws it. It owns no geometry
 * and no material, so disposing one never touches the others.
 */
export abstract class MechanicalHandle {
	private wanted = true;
	private ended = false;
	private suspended = false;
	private shown = 0;
	private present = true;
	private readonly fade: number;
	private readonly parent?: Object3D;
	private readonly matrix = new Matrix4();

	/** Use a method of `MechanicalEffects`. */
	constructor(
		protected readonly context: MechanicalContext,
		options: MechanicalHandleOptions,
		fade: number,
	) {
		this.parent = options.parent;
		this.fade = options.fade ?? fade;
		if (!(this.fade >= 0)) throw RangeError("fade must be 0 or above");
	}

	/** False once the handle was disposed or, for a timed pulse, has ended. */
	get active(): boolean {
		return !this.ended;
	}
	/** Whether the effect is wanted, which `start` and `stop` change. */
	get running(): boolean {
		return this.wanted && !this.ended;
	}
	/** False while the parent object is not in the scene. */
	get attached(): boolean {
		return this.present;
	}
	/** Fade in again after `stop`. */
	start(): void {
		this.wanted = true;
	}
	/** Fade out and stop emitting. `start` continues. */
	stop(): void {
		this.wanted = false;
	}
	/** End for good. Safe to call more than once, and after the stage was disposed. */
	dispose(): void {
		if (this.ended) return;
		this.ended = true;
		try {
			this.free();
		} catch {
			// The stage was disposed, and its effects with it.
		}
	}

	/** Called by `MechanicalEffects` once per update. `time` is the time of the host after the step, when it gave one. */
	step(seconds: number, paused: boolean, time?: number): void {
		if (this.ended) return;
		this.suspended = paused;
		this.present = !this.parent || this.context.shows(this.parent);
		if (this.parent && this.present) {
			this.parent.updateWorldMatrix(true, false);
			this.matrix.copy(this.parent.matrixWorld);
		}
		const goal = this.wanted && this.available() ? 1 : 0;
		// Without a fade the change shows at once, also while the time stands still.
		const change = this.fade > 0 ? seconds / this.fade : 1;
		this.shown =
			goal > this.shown
				? Math.min(goal, this.shown + change)
				: Math.max(goal, this.shown - change);
		// A paused handle keeps its phase, whatever the time of the host does.
		this.advance(seconds, paused ? undefined : time);
	}
	/** Called by `MechanicalEffects` to write the lines of this frame. */
	render(): void {
		if (!this.ended && this.present && this.shown > 0) this.draw();
	}
	/** Called by `MechanicalEffects.clear` after the time jumped. */
	abstract reset(): void;

	/** Share of the fade, 0–1. */
	protected get level(): number {
		return this.shown;
	}
	/** Whether particles may start now. */
	protected get emitting(): boolean {
		return this.running && this.present && !this.suspended && this.available();
	}
	/** Whether there is something to show, such as both endpoints. */
	protected available(): boolean {
		return true;
	}
	/**
	 * @param time Time of the host after the step, if it gave one. A handle that loops takes its phase from it, so
	 * that the same time shows the same picture.
	 */
	protected abstract advance(seconds: number, time?: number): void;
	protected draw(): void {}
	protected free(): void {}
	/** Turn a point of the parent into a world position. */
	protected world(point: MechanicalPoint, target: Vector3): Vector3 {
		target.set(point[0], point[1], point[2]);
		return this.parent ? target.applyMatrix4(this.matrix) : target;
	}
	/** Turn a direction of the parent into a unit world direction. A useless one gives +Y. */
	protected direction(point: MechanicalPoint, target: Vector3): Vector3 {
		if (!finitePoint(point)) target.set(0, 1, 0);
		else target.set(point[0], point[1], point[2]);
		if (this.parent) target.transformDirection(this.matrix);
		else target.normalize();
		return target.lengthSq() > 0.5 ? target : target.set(0, 1, 0);
	}
}

const up = new Vector3(0, 1, 0);
const turn = new Quaternion();

/** A looping effect that follows a handle and comes back after the stage was cleared. */
export class HeldEffect {
	private effect: MechanicalPlayed | null = null;
	private emitting = false;
	private jumped = true;
	private strength = -1;
	private readonly at: [number, number, number] = [0, 0, 0];
	private readonly rotation: [number, number, number, number] = [0, 0, 0, 1];

	/** @param options Look of the effect. */
	constructor(
		private readonly context: MechanicalContext,
		private readonly source: MechanicalSource,
		private readonly options: {
			scale?: number;
			colors?: readonly string[];
			seed?: number;
		},
	) {}

	/** Place the effect and set its energy. */
	update(
		emit: boolean,
		position: Vector3,
		normal: Vector3,
		strength: number,
	): void {
		if (this.effect && !this.effect.playing) this.effect = null;
		if (!emit) {
			if (this.effect && this.emitting) this.effect.pause();
			this.emitting = false;
			this.jumped = true;
			return;
		}
		position.toArray(this.at);
		turn.setFromUnitVectors(up, normal).toArray(this.rotation);
		const rotation: MechanicalRotation = this.rotation;
		if (!this.effect) {
			this.effect = this.context.attempt(() =>
				this.context.stage.play(this.source, {
					...this.options,
					// A seed of its own keeps a rebuilt picture the same.
					seed: this.options.seed ?? 1,
					position: this.at,
					rotation,
					strength,
				}),
			);
			this.strength = strength;
		} else if (this.jumped) this.effect.warp(this.at, rotation);
		else this.effect.place(this.at, rotation);
		if (!this.effect) return;
		if (!this.emitting) this.effect.resume();
		if (strength !== this.strength) this.effect.setStrength(strength);
		this.strength = strength;
		this.emitting = true;
		this.jumped = false;
	}
	/** Remove the particles at once and start again on the next update. */
	reset(): void {
		this.effect?.kill();
		this.effect = null;
		this.jumped = true;
		this.emitting = false;
	}
	/** Let living particles finish and free the slot. */
	release(): void {
		this.effect?.stop();
		this.effect = null;
	}
}
