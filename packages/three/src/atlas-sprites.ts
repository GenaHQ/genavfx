import {
	CanvasTexture,
	Color,
	type ColorRepresentation,
	LinearFilter,
	LinearMipmapLinearFilter,
	NoColorSpace,
	Object3D,
	type Texture,
	Vector2,
} from "three";
import { atlasPool } from "./atlas-sprites-shader";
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
	SkillStatistics,
} from "./skills/skill-types";
import { seeded } from "./temporal/temporal-effect";

/** Cells of an atlas that play one after the other. Cells count from 0 at the top left, row by row. */
export interface SpriteClip {
	first: number;
	/** Defaults to 1. */
	count?: number;
	/** Cells per second. Defaults to 12. */
	fps?: number;
	/** Start again after the last cell instead of staying on it. Defaults to false. */
	loop?: boolean;
}
/** Options of `AtlasSprites.play`. */
export interface AtlasSpriteOptions {
	/** World position in meters. */
	at: SkillPoint;
	/** One cell, or a clip. */
	cell: number | SpriteClip;
	/** Height in meters. */
	size: number;
	/** Width divided by height. Defaults to 1. */
	aspect?: number;
	/** Seconds that it lasts. Without it the sprite stays until `end`. */
	time?: number;
	/** Meters per second. Defaults to standing still. */
	velocity?: SkillPoint;
	/** Acceleration downward in m/s². Negative values rise. Defaults to 0. */
	gravity?: number;
	/** Linear drag per second. Defaults to 0. */
	drag?: number;
	/** Turn in radians at the start. Defaults to 0. */
	roll?: number;
	/** Turn in radians per second. Defaults to 0. */
	spin?: number;
	/** Swing to the left and right in meters. Defaults to 0. */
	sway?: number;
	/** Swings, or beats of `beat`, per second. Defaults to 1. */
	rhythm?: number;
	/** Share by which the size swells and shrinks with `rhythm`. Defaults to 0. */
	beat?: number;
	/** Seconds in which it springs to its size. Defaults to 0.12. */
	grow?: number;
	/** Seconds in which it goes at the end. Defaults to 0.2. */
	fade?: number;
	/** Multiplied with the colors of the atlas. Defaults to white. */
	color?: ColorRepresentation;
	/** Opacity, 0–1. Defaults to 1. */
	strength?: number;
	/** 0 covers, 1 only adds light. Defaults to 0. */
	additive?: number;
	/** Meters by which it is moved toward the camera, so that it is not cut by the body it belongs to. Defaults to 0. */
	lift?: number;
	/** Time of the start on the clock of `update`. Defaults to the last update. */
	start?: number;
}
/** A playing sprite. `set` moves the point that it flies from, so it can follow a body. `end` lets it go. */
export type AtlasSpriteHandle = SkillHandle<SkillPoint>;
/** Options of `AtlasSprites`. */
export interface AtlasSpritesOptions {
	/** Atlas from `paintAtlas`, or any texture. The sprites do not dispose it. */
	texture: Texture;
	columns: number;
	rows: number;
	/** Most sprites at once. A new one then takes the place of the faintest. Defaults to 128. */
	capacity?: number;
}

const move = (data: Float32Array, offset: number, at: SkillPoint) => {
	for (let i = 0; i < 3; i++) data[offset + PLACE + i] = at[i];
	return true;
};

/**
 * Paint an atlas with code, one square cell after the other.
 * @param cell Side of a cell in pixels. Leave a margin of about an eighth, because small sizes blend neighbors.
 * @param painters Each gets a pen whose origin is the middle of its cell and whose unit is half a cell, with +Y down.
 */
export function paintAtlas(
	columns: number,
	rows: number,
	cell: number,
	painters: readonly ((pen: CanvasRenderingContext2D) => void)[],
): CanvasTexture {
	if (painters.length > columns * rows)
		throw RangeError("More painters than cells");
	const canvas = document.createElement("canvas");
	canvas.width = columns * cell;
	canvas.height = rows * cell;
	const pen = canvas.getContext("2d");
	if (!pen) throw Error("No 2D canvas");
	for (const [i, paint] of painters.entries()) {
		const x = i % columns;
		const y = Math.floor(i / columns);
		pen.save();
		pen.beginPath();
		pen.rect(x * cell, y * cell, cell, cell);
		pen.clip();
		pen.translate((x + 0.5) * cell, (y + 0.5) * cell);
		pen.scale(cell / 2, cell / 2);
		paint(pen);
		pen.restore();
	}
	const texture = new CanvasTexture(canvas);
	texture.minFilter = LinearMipmapLinearFilter;
	texture.magFilter = LinearFilter;
	return texture;
}

/**
 * Sprites from one texture that face the camera, with animated cells, in one draw call. Their flight is calculated on
 * the graphics card, so a frame only writes the ages. For thousands of plain particles use a `ParticleStage` instead.
 *
 * The texture is read as sRGB with opacity. The constructor sets how it is uploaded.
 */
export class AtlasSprites {
	/** Add it to the scene itself, without a transform on it or its parents. */
	readonly object = new Object3D();
	private readonly pool: SkillPool;
	private readonly uniforms;
	private readonly cells: number;
	private readonly color = new Color();
	private readonly random = seeded(1);
	private time = 0;

	/** @throws RangeError for a capacity, columns or rows below 1. */
	constructor(options: AtlasSpritesOptions) {
		const { texture, columns, rows, capacity = 128 } = options;
		for (const value of [columns, rows, capacity])
			if (!(Number.isInteger(value) && value > 0))
				throw RangeError("columns, rows and capacity must be 1 or above");
		this.cells = columns * rows;
		// Edges stay clean only when colors are blended after they were scaled by their opacity.
		if (texture.colorSpace !== NoColorSpace || !texture.premultiplyAlpha) {
			texture.colorSpace = NoColorSpace;
			texture.premultiplyAlpha = true;
			texture.needsUpdate = true;
		}
		this.uniforms = {
			uFloor: { value: 0 },
			uCalm: { value: 0 },
			uAtlas: { value: texture },
			uGrid: { value: new Vector2(columns, rows) },
		};
		this.pool = new SkillPool({ ...atlasPool, capacity }, this.uniforms);
		this.object.add(this.pool.mesh);
	}
	/**
	 * Start a sprite. The handle may be ignored when it has a `time`.
	 * @throws RangeError for a cell outside the atlas.
	 */
	play(options: AtlasSpriteOptions): AtlasSpriteHandle {
		const { pool, color } = this;
		const { cell, size, time = Number.POSITIVE_INFINITY, velocity } = options;
		const clip = typeof cell === "number" ? { first: cell } : cell;
		const { first, count = 1, fps = 12, loop = false } = clip as SpriteClip;
		if (!(first >= 0 && count > 0 && first + count <= this.cells))
			throw RangeError(`The atlas has no cell ${first + count - 1}`);
		const handle = new PoolHandle<SkillPoint>(pool, move);
		if (!(size > 0 && time > 0)) return handle;
		const offset = pool.add(
			options.start ?? this.time,
			time,
			options.strength ?? 1,
			this.random(),
		);
		if (offset < 0) return handle;
		const { data } = pool;
		data[offset + PLACE + 3] = options.lift ?? 0;
		color.set(options.color ?? "#ffffff").toArray(data, offset + TINT);
		const write = (
			from: number,
			a: number,
			b: number,
			c: number,
			d: number,
		) => {
			data[offset + from] = a;
			data[offset + from + 1] = b;
			data[offset + from + 2] = c;
			data[offset + from + 3] = d;
		};
		write(
			FORM,
			size,
			options.aspect ?? 1,
			options.additive ?? 0,
			options.beat ?? 0,
		);
		write(
			EXTRA,
			velocity?.[0] ?? 0,
			velocity?.[1] ?? 0,
			velocity?.[2] ?? 0,
			options.gravity ?? 0,
		);
		write(EXTRA + 4, first, count, fps, loop ? 1 : 0);
		write(
			EXTRA + 8,
			options.drag ?? 0,
			options.roll ?? 0,
			options.spin ?? 0,
			options.grow ?? 0.12,
		);
		write(
			EXTRA + 12,
			options.sway ?? 0,
			options.rhythm ?? 1,
			options.fade ?? 0.2,
			0,
		);
		pool.hold(handle as PoolHandle<never>);
		handle.set(options.at);
		return handle;
	}
	/**
	 * Show a moment. Call it once per frame.
	 * @param time Seconds on the clock of the sprites. A jump backward needs `clear` first.
	 */
	update(time: number): void {
		this.time = time;
		this.pool.update(time);
	}
	/** Remove all sprites at once. */
	clear(): void {
		this.pool.clear();
	}
	/** Draw with the shader once, so that it compiles before the first sprite. Nothing is seen. */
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
	/** Leave the scene and free every GPU resource but the texture. Safe to call more than once. */
	dispose(): void {
		this.pool.dispose();
		this.object.removeFromParent();
	}
}
