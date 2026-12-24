import {
	Matrix4,
	type Object3D,
	OrthographicCamera,
	Scene,
	WebGLRenderer,
} from "three";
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

	/**
	 * Create a transparent WebGL2 renderer on the canvas with a fixed orthographic camera on +Z.
	 * The view covers at least 6 × 5 world units around the origin. Call `dispose` when finished.
	 */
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

	/**
	 * Show another object with the effects, such as the object of a `ParticleView`. The caller disposes it.
	 */
	add(object: Object3D): void {
		this.scene.add(object);
	}

	private controls?: OrbitControls;

	/** Opt in only for interactive canvases. Capture and thumbnail cameras stay fixed. */
	enableOrbit(redraw: () => void) {
		this.controls?.dispose();
		this.controls = new OrbitControls(this.camera, this.renderer.domElement);
		this.controls.addEventListener("change", redraw);
	}

	/** Restore the camera to its state when orbit was enabled. Does nothing without orbit controls. */
	resetView() {
		this.controls?.reset();
		this.controls?.update();
	}
	/**
	 * Multiply the camera zoom, clamped to 0.1–12. Factors above 1 zoom in.
	 * @throws RangeError unless the factor is positive and finite.
	 */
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

	/** Submit both effect materials ahead of the first effect without changing the canvas contents. */
	warmUp(): void {
		const clear = this.renderer.autoClear;
		this.renderer.autoClear = false;
		try {
			this.adapter.warmUp(() => this.renderer.render(this.scene, this.camera));
		} finally {
			this.renderer.autoClear = clear;
		}
	}

	/** Compile the materials of everything added so far. Otherwise each compiles when it is first seen. */
	compile(): void {
		this.renderer.compile(this.scene, this.camera);
	}

	/** Release idle geometry buffers. Call it after rendering an empty packet buffer. */
	trim(): void {
		this.adapter.trim();
	}

	/** Read counters for the last render along with current resource counts. */
	getPerformance() {
		const { render, programs, memory } = this.renderer.info;
		return {
			/** Draw calls in the last render. */
			drawCalls: render.calls,
			/** Triangles in the last render. */
			triangles: render.triangles,
			/** Shader programs held by the renderer. */
			programs: programs?.length ?? 0,
			/** Geometries held by the renderer. */
			geometries: memory.geometries,
			/** Estimated bytes in the effect's geometry buffers. Textures and render targets are excluded. */
			gpuBytes: this.adapter.bufferBytes,
			/** Textures held by the renderer. */
			textures: memory.textures,
			/** Last completed GPU time in milliseconds, or null when timer queries are unavailable. */
			gpuMs: this.timer.ms,
		};
	}

	/**
	 * Fit the drawing buffer to the canvas and draw one complete packet buffer. An attached canvas uses its CSS size
	 * times the device pixel ratio. A detached one uses its width and height attributes.
	 * @throws Error for malformed packets, as in `ThreeAdapter.update`.
	 */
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

	/** Release the controls, GPU resources and renderer. The preview cannot be used afterwards. */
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
