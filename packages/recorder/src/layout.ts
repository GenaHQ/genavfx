/** Sampling and packing options for `exportSpriteSheet`. */
export interface SpriteSheetOptions {
	/** Time samples per direction. At most 4096 frames are allowed across all directions. */
	frameCount: number;
	/** Samples per second. Must be positive. */
	fps: number;
	/** Untrimmed frame width in pixels, from 8 to 4096. */
	frameWidth: number;
	/** Untrimmed frame height in pixels, from 8 to 4096. */
	frameHeight: number;
	/** Cells per row. */
	columns: number;
	/** View count. One uses the front view. More rotate evenly around Y at a 20° elevation. */
	directions: 1 | 4 | 8 | 16;
	/** Rows in the sheet. Defaults to the fewest that fit every frame. */
	rows?: number;
	/** Transparent pixels on each side of a cell, outside the extrusion. Defaults to 0. */
	padding?: number;
	/** Edge pixels duplicated on each side of a frame. Defaults to 0. */
	extrusion?: number;
	/** Normalized registration point measured from origin in the untrimmed frame. */
	pivot?: [number, number];
	/** Corner from which positions, offsets and pivots are measured. Defaults to `top-left`. */
	origin?: "top-left" | "bottom-left";
	/** Tighten each reported rectangle to its visible pixels. Cell size is unchanged. Defaults to false. */
	trim?: boolean;
	/** Color encoding of the PNG pixels. Defaults to `straight`. */
	alpha?: "straight" | "premultiplied";
	/** Time of the first sample in seconds. Defaults to 0. The last sample may not exceed 3600. */
	startTime?: number;
	/** Unsigned 32-bit seed. Defaults to the document seed. */
	seed?: number;
}

/** Placement of one frame in the sheet. Pixel positions use the selected `origin`. */
export interface SpriteFrame {
	/** Zero-based direction index. */
	direction: number;
	/** View rotation around Y in degrees. */
	angle: number;
	/** Zero-based sample index within the direction. */
	index: number;
	/** Sampled effect time in seconds. */
	time: number;
	/** Horizontal position of the rectangle in the sheet, in pixels. */
	x: number;
	/** Vertical position of the rectangle in the sheet, in pixels. */
	y: number;
	/** Rectangle width in pixels, excluding extrusion and padding. */
	width: number;
	/** Rectangle height in pixels, excluding extrusion and padding. */
	height: number;
	/** Pivot in pixels relative to this rectangle. Add `offset` for its position in the untrimmed frame. */
	pivot: [number, number];
	/** Position of this rectangle inside the untrimmed frame, in pixels. */
	offset: [number, number];
}

/** Resolved options, sheet size and frame placement returned with the PNG. */
export interface SpriteSheetMetadata extends Required<SpriteSheetOptions> {
	/** Sheet width in pixels, at most 8192. */
	width: number;
	/** Sheet height in pixels, at most 8192. The total area is at most 16,777,216 pixels. */
	height: number;
	/** The `id` of the exported effect. */
	effectId: string;
	/** Frames ordered by direction, then time. */
	frames: SpriteFrame[];
}

/**
 * Validate options, fill in defaults and compute the sheet size. The returned `frames` array is empty.
 * @throws RangeError for an invalid option or a grid, sheet size or sample time over the limit.
 */
export function layout(
	effectId: string,
	defaultSeed: number,
	options: SpriteSheetOptions,
): SpriteSheetMetadata {
	const {
		frameCount,
		fps,
		frameWidth,
		frameHeight,
		columns,
		directions,
		rows = Math.ceil((frameCount * directions) / columns),
		padding = 0,
		extrusion = 0,
		pivot = [0.5, 0.5],
		origin = "top-left",
		trim = false,
		alpha = "straight",
		startTime = 0,
		seed = defaultSeed,
	} = options;
	const total = frameCount * directions;
	if (
		![1, 4, 8, 16].includes(directions) ||
		total > 4096 ||
		![columns, rows, frameCount].every(
			(n) => Number.isSafeInteger(n) && n > 0,
		) ||
		columns * rows < total
	)
		throw RangeError("Invalid sprite grid or more than 4096 frames");
	if (
		![frameWidth, frameHeight].every(
			(n) => Number.isInteger(n) && n >= 8 && n <= 4096,
		) ||
		![padding, extrusion].every((n) => Number.isSafeInteger(n) && n >= 0)
	)
		throw RangeError(
			"Expected 8–4096 px frames and nonnegative integer gutters",
		);
	const border = 2 * (padding + extrusion);
	const width = columns * (frameWidth + border);
	const height = rows * (frameHeight + border);
	if (Math.max(width, height) > 8192 || width * height > 16777216)
		throw RangeError("Sheet exceeds 8192 px per axis or 16 megapixels");
	if (
		!Number.isFinite(fps) ||
		fps <= 0 ||
		!Number.isFinite(startTime) ||
		startTime < 0 ||
		startTime + (frameCount - 1) / fps > 3600
	)
		throw RangeError(
			"Expected positive fps and sample times within 0–3600 seconds",
		);
	if (
		!Array.isArray(pivot) ||
		pivot.length !== 2 ||
		![pivot[0], pivot[1]].every(
			(n) => Number.isFinite(n) && n >= 0 && n <= 1,
		) ||
		!["top-left", "bottom-left"].includes(origin) ||
		!["straight", "premultiplied"].includes(alpha) ||
		typeof trim !== "boolean" ||
		!Number.isInteger(seed) ||
		seed < 0 ||
		seed > 0xffffffff
	)
		throw RangeError("Invalid pivot, origin, alpha, trim or seed");
	return {
		effectId,
		frameCount,
		fps,
		frameWidth,
		frameHeight,
		columns,
		directions,
		rows,
		padding,
		extrusion,
		pivot: [...pivot],
		origin,
		trim,
		alpha,
		startTime,
		seed,
		width,
		height,
		frames: [],
	};
}
