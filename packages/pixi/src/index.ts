import { Container, WebGLRenderer } from "pixi.js";
import { PixiAdapter } from "./adapter";

export { PixiAdapter };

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
		render(data: Float32Array) {
			adapter.update(data, renderer.width, renderer.height);
			renderer.render(stage);
		},
		dispose() {
			adapter.dispose();
			stage.destroy();
			renderer.destroy();
		},
	};
}
