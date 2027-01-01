import { Color, type ColorRepresentation, FrontSide, Object3D } from "three";
import { shockwavePool } from "./shockwave-shader";
import {
	EXTRA,
	FORM,
	PLACE,
	PoolHandle,
	SkillPool,
	TINT,
} from "./skills/skill-pool";
import type {
	SkillHandle,
	SkillPoint,
	SkillQuality,
	SkillStatistics,
} from "./skills/skill-types";
import { seeded } from "./temporal/temporal-effect";

/**
 * Shape of a wave. `crest` is a solid wall that rolls outward over the floor, `dome` a thin shell that grows in all
 * directions, `pulse` a flat ring on the floor.
 */
export type ShockwaveKind = "crest" | "dome" | "pulse";
/** Options of `Shockwaves.play`. */
export interface ShockwaveOptions {
	/** Defaults to `crest`. */
	kind?: ShockwaveKind;
	/** Middle in the world, on the floor for `crest` and `pulse`. */
	at: SkillPoint;
	/** Reach at the end in meters. */
	radius: number;
	/** Reach at the start in meters. Defaults to 0. */
	from?: number;
	/** Seconds that it lasts. Defaults to 0.5. */
	time?: number;
	/** Height of a crest in meters. Defaults to a fifth of the radius. */
	height?: number;
	/** Thickness of a crest or a pulse in meters. Defaults to a sixth of the radius. */
	width?: number;
	color: ColorRepresentation;
	/** Color of the upper edge, or of the bright line of a pulse. Defaults to a warm white. */
	edge?: ColorRepresentation;
	/** Humps around a crest, like those of a cloud. Defaults to 0, an even wall. */
	lobes?: number;
	/** Opacity, 0–1. Defaults to 1. */
	strength?: number;
	/** Time of the start on the clock of `update`. Defaults to the last update. */
	start?: number;
}
/** A playing wave. `set` moves its middle, `end` lets it fade at once. */
export type ShockwaveHandle = SkillHandle<SkillPoint>;
/** Options of `Shockwaves`. */
export interface ShockwavesOptions {
	/** Defaults to `high`. Lower levels have fewer corners. */
	quality?: SkillQuality;
	/** No light above the colors themselves. Defaults to false. */
	reducedFlash?: boolean;
	/** Most waves at once. A new one then takes the place of the faintest. Defaults to 24. */
	capacity?: number;
}

const kinds: Readonly<Record<ShockwaveKind, number>> = {
	crest: 0,
	dome: 1,
	pulse: 2,
};
const levels: Readonly<Record<SkillQuality, number>> = {
	off: -1,
	low: 0,
	medium: 1,
	high: 2,
};
const move = (data: Float32Array, offset: number, at: SkillPoint) => {
	for (let i = 0; i < 3; i++) data[offset + PLACE + i] = at[i];
	return true;
};

/**
 * Pressure waves as real meshes, shaded in flat tones like a cartoon: all of them are one draw call. The picture is a
 * function of the time that `update` gets, so slow motion needs nothing else.
 */
export class Shockwaves {
	/** Add it to the scene itself, without a transform on it or its parents. */
	readonly object = new Object3D();
	private readonly uniforms = { uFloor: { value: 0 }, uCalm: { value: 0 } };
	private readonly pool: SkillPool;
	private readonly color = new Color();
	private readonly random = seeded(1);
	private time = 0;

	/** @throws RangeError for a capacity below 1 or an unknown quality. */
	constructor(options: ShockwavesOptions = {}) {
		const { capacity = 24, quality = "high" } = options;
		if (!(Number.isInteger(capacity) && capacity > 0))
			throw RangeError("capacity must be 1 or above");
		this.pool = new SkillPool({ ...shockwavePool, capacity }, this.uniforms);
		// The profile is closed, so the sides that look away are never seen.
		this.pool.mesh.material.side = FrontSide;
		this.object.add(this.pool.mesh);
		this.setQuality(quality);
		this.setReducedFlash(options.reducedFlash ?? false);
	}
	/** Start a wave. The handle may be ignored: the wave ends by itself. */
	play(options: ShockwaveOptions): ShockwaveHandle {
		const { pool, color } = this;
		const { kind = "crest", radius, time = 0.5, lobes = 0 } = options;
		const handle = new PoolHandle<SkillPoint>(pool, move);
		if (!(radius > 0 && time > 0)) return handle;
		const offset = pool.add(
			options.start ?? this.time,
			time,
			options.strength ?? 1,
			this.random(),
		);
		if (offset < 0) return handle;
		const { data } = pool;
		data[offset + PLACE + 3] = Math.max(0, options.from ?? 0) / radius;
		color.set(options.color).toArray(data, offset + TINT);
		data[offset + FORM] = kinds[kind];
		data[offset + FORM + 1] = radius;
		data[offset + FORM + 2] = options.height ?? radius * 0.2;
		data[offset + FORM + 3] = options.width ?? radius / 6;
		color.set(options.edge ?? "#fff6d8").toArray(data, offset + EXTRA);
		data[offset + EXTRA + 3] = lobes;
		pool.hold(handle as PoolHandle<never>);
		handle.set(options.at);
		return handle;
	}
	/**
	 * Show a moment. Call it once per frame.
	 * @param time Seconds on the clock of the effects. A jump backward needs `clear` first.
	 */
	update(time: number): void {
		this.time = time;
		this.pool.update(time);
	}
	/** A change compiles nothing. Throws RangeError for an unknown name. */
	setQuality(quality: SkillQuality): void {
		const level = levels[quality];
		if (level === undefined) throw RangeError(`Unknown quality ${quality}`);
		this.pool.setLevel(level);
	}
	setReducedFlash(on: boolean): void {
		this.uniforms.uCalm.value = on ? 1 : 0;
	}
	/** Remove all waves at once. */
	clear(): void {
		this.pool.clear();
	}
	/** Draw with the shader once, so that it compiles before the first wave. Nothing is seen. */
	warmUp(draw: () => void): void {
		const { mesh } = this.pool;
		const before = mesh.visible;
		mesh.visible = true;
		try {
			draw();
		} finally {
			mesh.visible = before;
		}
	}
	/** What is drawn now. */
	getStatistics(): SkillStatistics {
		const total = { instances: 0, drawCalls: 0, triangles: 0 };
		this.pool.measure(total);
		return total;
	}
	/** Leave the scene and free every GPU resource. Safe to call more than once. */
	dispose(): void {
		this.pool.dispose();
		this.object.removeFromParent();
	}
}
