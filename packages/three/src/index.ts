import { OrthographicCamera, Scene, WebGLRenderer } from "three";
import { ThreeAdapter } from "./adapter";

export { ThreeAdapter };

/** Standalone viewport. For existing Three.js scenes use ThreeAdapter directly. */
export class Preview {
	private readonly renderer: WebGLRenderer;
	private readonly scene = new Scene();
	private readonly camera = new OrthographicCamera(-3, 3, 2.5, -2.5, 0.1, 100);
	private readonly adapter = new ThreeAdapter();

	constructor(canvas: HTMLCanvasElement) {
		this.renderer = new WebGLRenderer({
			canvas,
			alpha: true,
			antialias: true,
			preserveDrawingBuffer: true,
		});
		this.scene.add(this.adapter.object);
		this.camera.position.z = 10;
	}

	render(data: Float32Array): void {
		const canvas = this.renderer.domElement;
		const scale =
			canvas.clientWidth && canvas.clientHeight ? window.devicePixelRatio : 1;
		const width = Math.max(
			1,
			Math.round((canvas.clientWidth || canvas.width) * scale),
		);
		const height = Math.max(
			1,
			Math.round((canvas.clientHeight || canvas.height) * scale),
		);
		if (canvas.width !== width || canvas.height !== height) {
			this.renderer.setSize(width, height, false);
		}
		const units = Math.max(6 / width, 5 / height);
		this.camera.right = (width * units) / 2;
		this.camera.left = -this.camera.right;
		this.camera.top = (height * units) / 2;
		this.camera.bottom = -this.camera.top;
		this.camera.updateProjectionMatrix();
		this.adapter.update(data);
		this.renderer.render(this.scene, this.camera);
	}

	dispose(): void {
		this.adapter.dispose();
		this.renderer.dispose();
	}
}
