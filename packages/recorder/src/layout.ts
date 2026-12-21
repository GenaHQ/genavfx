export interface SpriteSheetOptions {
	frameCount: number;
	fps: number;
	frameWidth: number;
	frameHeight: number;
	columns: number;
	directions: 1 | 4 | 8 | 16;
	rows?: number;
	padding?: number;
	extrusion?: number;
	/** Normalized registration point measured from origin in the untrimmed frame. */
	pivot?: [number, number];
	origin?: "top-left" | "bottom-left";
	trim?: boolean;
	alpha?: "straight" | "premultiplied";
	startTime?: number;
	seed?: number;
}

export interface SpriteFrame {
	direction: number;
	angle: number;
	index: number;
	time: number;
	x: number;
	y: number;
	width: number;
	height: number;
	pivot: [number, number];
	offset: [number, number];
}

export interface SpriteSheetMetadata extends Required<SpriteSheetOptions> {
	width: number;
	height: number;
	effectId: string;
	frames: SpriteFrame[];
}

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
