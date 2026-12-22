import { Container, WebGLRenderer } from "pixi.js";
import { PixiAdapter } from "./adapter";

export { PixiAdapter };

/**
 * Create a standalone transparent PixiJS WebGL renderer for isolated captures.
 * Set the canvas width and height first. Use `PixiAdapter` directly for an existing stage.
 */
export async function createPreview(canvas: HTMLCanvasElement) {
	const renderer = new WebGLRenderer();
	await renderer.init({
		canvas,
		width: canvas.width,
		height: canvas.height,
		backgroundAlpha: 0,
		antialias: true,
		preserveDrawingBuffer: true,
	});
	const stage = new Container();
	const adapter = new PixiAdapter();
	stage.addChild(adapter.object);
	return {
		/** Draw one complete packet buffer. Throws the same errors as `PixiAdapter.update`. */
		render(data: Float32Array) {
			adapter.update(data, renderer.width, renderer.height);
			renderer.render(stage);
		},
		/** Destroy the adapter, stage and renderer. Use a fresh canvas for a new renderer. */
		dispose() {
			adapter.dispose();
			stage.destroy();
			renderer.destroy();
		},
	};
}
