import {
	type ColorRepresentation,
	Mesh,
	type Object3D,
	Vector2,
	type WebGLRenderer,
} from "three";
import {
	StrokeGeometry,
	type StrokePoint,
	type StrokeShape,
} from "./stroke-geometry";
import { type StrokeLook, StrokeMaterial, strokeHits } from "./stroke-material";

export {
	type StrokeCap,
	StrokeGeometry,
	type StrokeJoin,
	type StrokePoint,
	type StrokeShape,
} from "./stroke-geometry";
export {
	type StrokeDash,
	type StrokeLook,
	StrokeMaterial,
} from "./stroke-material";

/** Options of `Stroke`. */
export interface StrokeOptions extends StrokeShape, StrokeLook {}

/** Animation that a `Stroke` plays by itself. */
export type StrokeEffect = "reveal" | "erase" | "dissolve" | "dry" | "shine";

interface Running {
	time: number;
	duration: number;
	apply(share: number): void;
}
const ease = (t: number) => t * t * (3 - 2 * t);
const far = 1e6;
const size = new Vector2();

/**
 * A line, ribbon or cord along a path that can grow point by point.
 *
 * Add `object` to a scene. The path lies in its local XY plane and faces +Z, so the stroke moves, turns
 * and scales with the object. Call `update` every frame while effects or moving dashes run.
 */
export class Stroke {
	/** Scene object. */
	readonly object: Mesh<StrokeGeometry, StrokeMaterial>;
	private readonly running = new Map<StrokeEffect, Running>();
	private dashSpeed = 0;
	private hitIndex = 0;

	/** Create an empty stroke. */
	constructor(options: StrokeOptions = {}) {
		this.object = new Mesh(
			new StrokeGeometry(options),
			new StrokeMaterial(options),
		);
		this.object.frustumCulled = false;
		this.dashSpeed = options.dash?.speed ?? 0;
		if (options.widthUnits === "screen")
			this.object.onBeforeRender = (renderer: WebGLRenderer) => {
				this.uniforms.strokeScreen.value = renderer.getSize(size).y;
			};
	}
	private get uniforms() {
		return this.object.material.stroke;
	}
	/** Length of the path. */
	get length(): number {
		return this.object.geometry.length;
	}
	/** Number of points. */
	get points(): number {
		return this.object.geometry.points;
	}

	/** Add a point at the end. Returns false when it repeats the last one. */
	push(point: StrokePoint, width?: number): boolean {
		const added = this.object.geometry.push(point, width);
		if (added) this.sync();
		return added;
	}
	/** Move the end to another place. */
	moveEnd(point: StrokePoint, width?: number): void {
		this.object.geometry.pop();
		this.push(point, width);
	}
	/** Remove the last point. */
	pop(): void {
		this.object.geometry.pop();
		this.sync();
	}
	/** Replace the path. `width` maps the share of the path to a width factor. */
	set(
		points: readonly StrokePoint[],
		options?: { closed?: boolean; width?: (share: number) => number },
	): void {
		this.object.geometry.set(points, options);
		this.sync();
	}
	/** Remove the path and end all effects. Buffers are kept for the next one. */
	clear(): void {
		this.object.geometry.clear();
		this.reset();
	}
	private sync() {
		this.object.geometry.flush();
		this.uniforms.strokeLength.value = this.length;
	}
	/** Change the look. Fields that are left out keep their value. */
	setLook(look: Omit<StrokeLook, "widthUnits">): void {
		this.object.material.setLook(look);
		if (look.dash !== undefined) this.dashSpeed = look.dash?.speed ?? 0;
	}

	/** Show only a part of the path, given as shares from 0 to 1. */
	showPart(from: number, to: number): void {
		// Half a width beyond the ends keeps the caps.
		this.uniforms.strokeFrom.value = from <= 0 ? -far : from * this.length;
		this.uniforms.strokeTo.value = to >= 1 ? far : to * this.length;
		this.object.visible = to > from;
	}
	/** End all effects and show the whole stroke, dry and without highlight. */
	reset(): void {
		this.running.clear();
		this.showPart(0, 1);
		const u = this.uniforms;
		u.strokeDissolve.value = 0;
		u.strokeWet.value = 0;
		u.strokeBand.value.set(0, 0, 0, 0);
		for (const hit of u.strokeHit.value) hit.y = 0;
		this.object.visible = true;
	}

	private play(
		effect: StrokeEffect,
		duration: number,
		apply: (share: number) => void,
	) {
		if (!(duration > 0)) throw RangeError("duration must be positive");
		this.running.set(effect, { time: 0, duration, apply });
		apply(0);
	}
	/** Whether an effect is still running. */
	isPlaying(effect: StrokeEffect): boolean {
		return this.running.has(effect);
	}
	/** Draw the path from its start to its end. */
	reveal(duration: number): void {
		this.running.delete("erase");
		this.play("reveal", duration, (share) => this.showPart(0, ease(share)));
	}
	/** Take the path away from its start to its end, or back from the end with `reverse`. */
	erase(duration: number, reverse = false): void {
		this.running.delete("reveal");
		this.play("erase", duration, (share) =>
			reverse
				? this.showPart(0, 1 - ease(share))
				: this.showPart(ease(share), 1),
		);
	}
	/** Fall apart into grains. The stroke is hidden afterwards. */
	dissolve(duration: number, edgeColor?: ColorRepresentation): void {
		if (edgeColor !== undefined) this.setLook({ edgeColor });
		this.play("dissolve", duration, (share) => {
			this.uniforms.strokeDissolve.value = share;
			this.object.visible = share < 1;
		});
	}
	/** Turn from glossy fresh ink to its normal look. */
	dry(duration: number): void {
		this.play("dry", duration, (share) => {
			this.uniforms.strokeWet.value = 1 - ease(share);
		});
	}
	/** Keep the stroke as fresh ink until `dry` is called. */
	setWet(amount: number): void {
		this.running.delete("dry");
		this.uniforms.strokeWet.value = amount;
	}
	/** Send a band of light along the path. */
	shine(duration: number, color: ColorRepresentation = "#ffffff"): void {
		const { strokeBand, strokeFlash, strokeSize } = this.uniforms;
		strokeFlash.value.set(color);
		const reach = Math.max(strokeSize.value * 2, this.length * 0.08);
		this.play("shine", duration, (share) => {
			strokeBand.value.y = -reach * 2 + (this.length + reach * 4) * ease(share);
			strokeBand.value.z = reach;
			strokeBand.value.w = share < 1 ? 1 : 0;
		});
	}
	/** Tint the whole stroke, 0–1, until it is set back to 0. */
	setHighlight(amount: number, color: ColorRepresentation = "#ffffff"): void {
		this.uniforms.strokeBand.value.x = amount;
		if (amount > 0) this.uniforms.strokeFlash.value.set(color);
	}
	/**
	 * Show a knock at a path distance: a short swelling and flash. It fades by itself and changes
	 * nothing else about the stroke.
	 */
	hit(distance: number, strength = 1): void {
		const { strokeHit, strokeSize } = this.uniforms;
		strokeHit.value[this.hitIndex].set(
			distance,
			Math.min(1, strength),
			strokeSize.value * 2.6,
			0,
		);
		this.hitIndex = (this.hitIndex + 1) % strokeHits;
	}

	/** Advance effects by elapsed seconds. Returns whether anything still changes. */
	update(seconds: number): boolean {
		const u = this.uniforms;
		if (this.dashSpeed) u.strokeDash.value.z += this.dashSpeed * seconds;
		let active = this.dashSpeed !== 0;
		for (const [name, effect] of this.running) {
			effect.time = Math.min(effect.duration, effect.time + seconds);
			effect.apply(effect.time / effect.duration);
			if (effect.time >= effect.duration) this.running.delete(name);
			else active = true;
		}
		for (const hit of u.strokeHit.value) {
			if (hit.y <= 0) continue;
			hit.y = Math.max(0, hit.y - seconds * 4);
			active ||= hit.y > 0;
		}
		return active;
	}
	/** Free the geometry and the material and leave the scene. */
	dispose(): void {
		(this.object as Object3D).removeFromParent();
		this.object.geometry.dispose();
		this.object.material.dispose();
	}
}
