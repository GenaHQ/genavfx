import { Color, type ColorRepresentation, type Object3D, Vector3 } from "three";
import { RibbonBatch } from "../mechanical-ribbons";
import { DistanceHistory } from "./distance-history";
import {
	above,
	detailOf,
	finite,
	share,
	type TemporalEffect,
	type TemporalEffectOptions,
	type TemporalPoint,
	type TemporalQuality,
	type TemporalStatistics,
} from "./temporal-effect";

/** Options of `TravelRibbon`. */
export interface TravelRibbonOptions
	extends Omit<TemporalEffectOptions, "seed"> {
	/** Length in meters. Defaults to 4. */
	length?: number;
	/** Meters between two samples. Defaults to 0.15. */
	spacing?: number;
	/** Meters of way beyond the length that `rewind` can go back. Defaults to 0. */
	memory?: number;
	/** Width at the body in meters. Defaults to 0.35. */
	width?: number;
	/** Color at the body. Defaults to a light blue. */
	color?: ColorRepresentation;
	/** Color at the end. Defaults to `color`. */
	endColor?: ColorRepresentation;
	/** Opacity at the body, 0–1. Defaults to 0.7. */
	opacity?: number;
	/** 0 covers, 1 only adds light. Defaults to 0.5. */
	additive?: number;
	/** A longer step between two calls of `moveTo` counts as a teleport. In meters, defaults to 10. */
	maxStep?: number;
}

const at = new Vector3();
const along = new Vector3();

/**
 * Ribbon behind a body, sampled by the distance it travelled. It has the same shape at every frame rate, stays while
 * the body stands still, and gets shorter again when the way is rewound.
 */
export class TravelRibbon implements TemporalEffect {
	private readonly batch = new RibbonBatch();
	private readonly history: DistanceHistory;
	private readonly color: Color;
	private readonly endColor: Color;
	private readonly mixed = new Color();
	private readonly place: [number, number, number] = [0, 0, 0];
	private readonly width: number;
	private readonly opacity: number;
	private readonly additive: number;
	private readonly maxStep: number;
	private readonly longest: number;
	private length: number;
	private readonly last: [number, number, number] = [0, 0, 0];
	private level = 1;
	private detail: number;
	private reduced: boolean;
	private sections = 0;

	constructor(options: TravelRibbonOptions = {}) {
		const { memory = 0, maxStep = 10 } = options;
		this.longest = this.length = above(options.length ?? 4, "length");
		const spacing = above(options.spacing ?? 0.15, "spacing");
		if (!(memory >= 0)) throw RangeError("memory must be 0 or above");
		if ((this.length + memory) / spacing > 20000)
			throw RangeError("length and memory hold more than 20000 samples");
		this.history = new DistanceHistory(spacing, this.length + memory);
		this.width = above(options.width ?? 0.35, "width");
		this.color = new Color(options.color ?? "#8fe0ff");
		this.endColor = new Color(options.endColor ?? options.color ?? "#8fe0ff");
		this.opacity = share(options.opacity ?? 0.7);
		this.additive = share(options.additive ?? 0.5);
		this.maxStep = above(maxStep, "maxStep");
		this.detail = detailOf(options.quality ?? "high");
		this.reduced = options.reducedMotion ?? false;
	}
	get object(): Object3D {
		return this.batch.mesh;
	}
	/** Meters travelled since the last reset. Keep it with a tick to `rewind` to that tick. */
	get travel(): number {
		return this.history.travel;
	}
	/** Samples that are kept now. Never more than the way and the options allow. */
	get samples(): number {
		return this.history.last - this.history.first + 1;
	}
	/**
	 * Follow the body. Call it once per frame, or once per tick.
	 * @param point World position, or `null` while there is no body. The ribbon then starts again at the next place.
	 */
	moveTo(point: TemporalPoint | null): void {
		if (!finite(point)) {
			this.reset();
			return;
		}
		const { last } = this;
		if (
			this.history.started &&
			(point[0] - last[0]) ** 2 +
				(point[1] - last[1]) ** 2 +
				(point[2] - last[2]) ** 2 >
				this.maxStep ** 2
		)
			this.history.reset();
		for (let i = 0; i < 3; i++) last[i] = point[i];
		this.history.moveTo(point);
	}
	/**
	 * Take the body back along its way, to a value that `travel` had. For a rewind that plays the way backward.
	 * @returns False when the way is no longer known there. The ribbon is then empty.
	 */
	rewind(travel: number): boolean {
		if (!this.history.rewind(travel)) {
			this.reset();
			return false;
		}
		this.history.at(travel, this.last);
		return true;
	}
	/** Change how long the ribbon is, up to the length it was made with. */
	setLength(length: number): void {
		this.length = Math.min(this.longest, Math.max(0, length || 0));
	}
	/** Fade the whole ribbon, 0–1, for example with the speed. */
	setIntensity(intensity: number): void {
		this.level = share(intensity);
	}
	/** Low quality draws every second or third sample. */
	setQuality(quality: TemporalQuality): void {
		this.detail = detailOf(quality);
	}
	/** Half as long and less opaque. */
	setReducedMotion(reduced: boolean): void {
		this.reduced = reduced;
	}
	/** Write the ribbon of this frame. Call it after `moveTo` and before rendering. */
	update(): void {
		const { batch, history, detail } = this;
		batch.begin();
		this.sections = 0;
		const newest = history.last;
		const shown = Math.min(
			history.travel - history.first * history.spacing,
			this.length * (this.reduced ? 0.5 : 1),
		);
		if (detail > 0 && this.level > 0 && newest >= 0 && shown > 1e-4) {
			batch.open(this.additive);
			this.section(0, shown);
			// Whole numbers of samples, so that a section stays in its place while the body moves on.
			const stride = detail < 0.5 ? 3 : detail < 1 ? 2 : 1;
			const tail = history.travel - shown;
			for (let n = Math.floor(newest / stride) * stride; n >= 0; n -= stride) {
				const travel = n * history.spacing;
				if (travel <= tail + 1e-6) break;
				if (travel < history.travel - 1e-6)
					this.section(history.travel - travel, shown);
			}
			this.section(shown, shown);
		}
		batch.commit();
	}
	rebase(offset: TemporalPoint): void {
		this.history.rebase(offset);
		for (let i = 0; i < 3; i++) this.last[i] += offset[i];
	}
	reset(): void {
		this.history.reset();
	}
	getStatistics(): TemporalStatistics {
		const drawn = this.batch.mesh.visible;
		return {
			instances: drawn ? this.sections : 0,
			drawCalls: drawn ? 1 : 0,
			triangles: drawn ? (this.sections - 1) * 2 : 0,
		};
	}
	dispose(): void {
		this.batch.dispose();
	}

	/** Cross-section at a distance behind the body. */
	private section(behind: number, shown: number) {
		const { history, place, mixed } = this;
		const travel = history.travel - behind;
		const step = history.spacing * 0.5;
		history.at(travel + step, place);
		along.set(place[0], place[1], place[2]);
		history.at(travel - step, place);
		along.x -= place[0];
		along.y -= place[1];
		along.z -= place[2];
		history.at(travel, place);
		at.set(place[0], place[1], place[2]);
		const left = 1 - behind / shown;
		mixed.lerpColors(this.endColor, this.color, left);
		this.batch.add(
			at,
			along.normalize(),
			this.width * (0.25 + 0.75 * left),
			mixed,
			this.opacity * this.level * left * (this.reduced ? 0.6 : 1),
		);
		this.sections++;
	}
}
