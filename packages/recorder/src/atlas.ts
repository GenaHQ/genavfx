import type { SpriteSheetMetadata } from "./layout";
import { encodePng } from "./png";

/** Accumulates captured frames into one RGBA8 sheet and records their placement in the metadata. */
export class Atlas {
	private readonly scanlines: Uint8Array;
	private readonly pixels: Uint8Array;
	private visible = false;

	/** Allocate the sheet's scanlines. `append` adds entries to the `frames` array of the metadata passed here. */
	constructor(private readonly sheet: SpriteSheetMetadata) {
		// Each PNG row starts with a zero filter byte.
		this.scanlines = new Uint8Array((sheet.width * 4 + 1) * sheet.height);
		this.pixels = new Uint8Array(sheet.frameWidth * sheet.frameHeight * 4);
	}

	/**
	 * Read a frame from the current WebGL framebuffer and pack it into the next cell. Call it right after rendering.
	 * @param direction Zero-based direction index.
	 * @param index Zero-based sample index within the direction.
	 * @throws Error if the capture fails or visible pixels touch the frame edge.
	 */
	append(gl: WebGL2RenderingContext, direction: number, index: number) {
		const {
			frameWidth: w,
			frameHeight: h,
			extrusion: e,
			padding,
			trim,
			origin,
			pivot,
			alpha,
			frames,
			columns,
			directions,
			startTime,
			fps,
		} = this.sheet;
		const data = this.pixels;
		gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
		if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
			throw Error("WebGL frame capture failed");
		let left = w,
			top = h,
			right = -1,
			bottom = -1;
		for (let y = 0; y < h; y++) {
			for (let x = 0; x < w; x++) {
				const i = ((h - 1 - y) * w + x) * 4;
				// Additive blending can produce RGB > A. Preserve the light on black
				// using the smallest representable covering alpha for those pixels.
				const a = Math.max(data[i], data[i + 1], data[i + 2], data[i + 3]);
				if (!a) continue;
				data[i + 3] = a;
				if (alpha === "straight") {
					for (let c = i; c < i + 3; c++)
						data[c] = Math.round((data[c] * 255) / a);
				}
				left = Math.min(left, x);
				top = Math.min(top, y);
				right = Math.max(right, x);
				bottom = Math.max(bottom, y);
			}
		}
		if (left === 0 || top === 0 || right === w - 1 || bottom === h - 1)
			throw Error("Effect touches the edge of a frame");
		if (right >= 0) this.visible = true;
		else left = top = right = bottom = 0;
		if (!trim) {
			left = top = 0;
			right = w - 1;
			bottom = h - 1;
		}
		const width = right - left + 1,
			height = bottom - top + 1;
		const gutter = padding + e;
		const x = (frames.length % columns) * (w + 2 * gutter) + gutter;
		const y = Math.floor(frames.length / columns) * (h + 2 * gutter) + gutter;
		// Clamp the source on both axes to extrude edges and corners together.
		for (let row = 0; row < height + 2 * e; row++) {
			let dst = (y - e + row) * (this.sheet.width * 4 + 1) + 1 + (x - e) * 4;
			const sy = h - 1 - Math.min(bottom, Math.max(top, top + row - e));
			for (let col = 0; col < width + 2 * e; col++) {
				const sx = Math.min(right, Math.max(left, left + col - e));
				const src = (sy * w + sx) * 4;
				for (let c = 0; c < 4; c++) this.scanlines[dst++] = data[src + c];
			}
		}
		const fromBottom = origin === "bottom-left";
		const offsetY = fromBottom ? h - top - height : top;
		frames.push({
			direction,
			angle: (direction * 360) / directions,
			index,
			time: startTime + index / fps,
			x,
			y: fromBottom ? this.sheet.height - y - height : y,
			width,
			height,
			offset: [left, offsetY],
			pivot: [pivot[0] * w - left, pivot[1] * h - offsetY],
		});
	}

	/**
	 * Encode the sheet as a PNG Blob and decode it once to check its dimensions.
	 * @throws Error if every frame is blank or the decoded size differs.
	 */
	async encode() {
		if (!this.visible) throw Error("No visible pixels in sampled frames");
		const png = encodePng(this.sheet.width, this.sheet.height, this.scanlines);
		const decoded = await createImageBitmap(png);
		try {
			if (
				decoded.width !== this.sheet.width ||
				decoded.height !== this.sheet.height
			)
				throw Error("PNG dimensions differ from metadata");
		} finally {
			decoded.close();
		}
		return png;
	}
}
