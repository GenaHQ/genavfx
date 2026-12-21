import { Matrix4, OrthographicCamera, Scene, WebGLRenderer } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { ThreeAdapter } from "./adapter";
import { GpuTimer } from "./gpu-timer";

export { ThreeAdapter };

/** Standalone viewport. For existing Three.js scenes use ThreeAdapter directly. */
export class Preview {
	private readonly renderer: WebGLRenderer;
	private readonly scene = new Scene();
	private readonly camera = new OrthographicCamera(-3, 3, 2.5, -2.5, 0.1, 100);
	private readonly adapter = new ThreeAdapter();
	private timer: GpuTimer;
	private readonly projectionView = new Matrix4();
	private readonly matrix = new Float32Array(16);
	private readonly resetTimer = () => {
		this.timer = new GpuTimer(
			this.renderer.getContext() as WebGL2RenderingContext,
		);
	};

	constructor(canvas: HTMLCanvasElement) {
		this.renderer = new WebGLRenderer({
			canvas,
			alpha: true,
			antialias: true,
			preserveDrawingBuffer: true,
		});
		this.scene.add(this.adapter.object);
		this.camera.position.z = 10;
		this.timer = new GpuTimer(
			this.renderer.getContext() as WebGL2RenderingContext,
		);
		canvas.addEventListener("webglcontextrestored", this.resetTimer);
	}

	private controls?: OrbitControls;

	/** Opt in only for interactive canvases. Capture and thumbnail cameras stay fixed. */
	enableOrbit(redraw: () => void) {
		this.controls?.dispose();
		this.controls = new OrbitControls(this.camera, this.renderer.domElement);
		this.controls.addEventListener("change", redraw);
	}

	resetView() {
		this.controls?.reset();
		this.controls?.update();
	}
	zoomBy(factor: number) {
		if (!Number.isFinite(factor) || factor <= 0)
			throw RangeError("Expected positive zoom");
		this.camera.zoom = Math.max(0.1, Math.min(12, this.camera.zoom * factor));
		this.camera.updateProjectionMatrix();
		this.controls?.update();
	}
	private resize() {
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
	}

	/** The column-major matrix is borrowed until the next getView call. */
	getView() {
		this.resize();
		const camera = this.camera;
		camera.updateMatrixWorld();
		this.projectionView
			.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
			.toArray(this.matrix);
		const { x, y, z } = camera.position;
		return {
			matrix: this.matrix,
			x,
			y,
			z,
			height: this.renderer.domElement.height,
		};
	}

	warmUp(): void {
		const clear = this.renderer.autoClear;
		this.renderer.autoClear = false;
		try {
			this.adapter.warmUp(() => this.renderer.render(this.scene, this.camera));
		} finally {
			this.renderer.autoClear = clear;
		}
	}

	trim(): void {
		this.adapter.trim();
	}

	getPerformance() {
		const { render, programs, memory } = this.renderer.info;
		return {
			drawCalls: render.calls,
			triangles: render.triangles,
			programs: programs?.length ?? 0,
			geometries: memory.geometries,
			gpuBytes: this.adapter.bufferBytes,
			textures: memory.textures,
			gpuMs: this.timer.ms,
		};
	}

	render(data: Float32Array): void {
		this.resize();
		this.adapter.update(data);
		this.timer.begin();
		try {
			this.renderer.render(this.scene, this.camera);
		} finally {
			this.timer.end();
		}
	}

	dispose(): void {
		this.renderer.domElement.removeEventListener(
			"webglcontextrestored",
			this.resetTimer,
		);
		this.controls?.dispose();
		this.timer.dispose();
		this.adapter.dispose();
		this.renderer.dispose();
	}
}
export { AtlasCache } from "./atlas-cache";
export { cue, duels } from "./duel-script";

export { createDuelStage } from "./duel-stage";
export { LabRenderer } from "./lab";
