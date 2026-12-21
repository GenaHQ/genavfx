import {
	Color,
	DepthTexture,
	GridHelper,
	OrthographicCamera,
	Scene,
	WebGLRenderer,
	WebGLRenderTarget,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GpuTimer } from "./gpu-timer";
import { LabBatch, stride, strongestFlash } from "./lab-batch";
import { LabMaterials } from "./lab-material";

interface LabOptions {
	grid?: boolean;
	wireframe: boolean;
	bounds: boolean;
	background: string;
	copies: number;
}

const particleKinds = new Set([0, 1, 7, 11, 12, 13, 18, 19]);

export class LabRenderer {
	private grid?: GridHelper;
	private readonly renderer: WebGLRenderer;
	private readonly camera = new OrthographicCamera(-3, 3, 3, -3, 0.1, 100);
	private readonly controls: OrbitControls;
	private readonly surfaces = new Scene();
	private readonly overlay = new Scene();
	private readonly backdrop = new Color();
	private readonly target = new WebGLRenderTarget(1, 1, {
		depthTexture: new DepthTexture(1, 1),
	});
	private readonly materials = new LabMaterials(
		this.target,
		this.camera.far - this.camera.near,
	);
	private readonly batches = new Map<number, LabBatch>();
	private readonly counts = new Uint32Array(20 * 8);
	private readonly timer: GpuTimer;
	private disposed = false;
	readonly diagnostics: string[] = [];

	constructor(canvas: HTMLCanvasElement) {
		const renderer = new WebGLRenderer({
			canvas,
			antialias: true,
			preserveDrawingBuffer: true,
		});
		this.renderer = renderer;
		renderer.info.autoReset = false;
		renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
			const log = [
				gl.getProgramInfoLog(program),
				gl.getShaderInfoLog(vertex),
				gl.getShaderInfoLog(fragment),
			]
				.filter(Boolean)
				.join("\n");
			this.diagnostics.push(log);
			console.error("Lab shader compilation failed", log);
		};
		this.timer = new GpuTimer(renderer.getContext() as WebGL2RenderingContext);
		this.camera.position.set(0, 4.9, 10);
		this.controls = new OrbitControls(this.camera, canvas);
		this.controls.target.set(0, 0.7, 0);
		this.controls.update();
		this.surfaces.background = this.backdrop;
		this.overlay.background = this.target.texture;
	}

	/** Reproduce an orbit view in radians around the current focus. */
	setView(azimuth: number, elevation: number) {
		const { camera, controls } = this;
		camera.position
			.setFromSphericalCoords(
				camera.position.distanceTo(controls.target),
				Math.PI / 2 - elevation,
				azimuth,
			)
			.add(controls.target);
		controls.update();
	}

	private resize(copies: number) {
		const canvas = this.renderer.domElement;
		const dpr =
			canvas.clientWidth && canvas.clientHeight ? window.devicePixelRatio : 1;
		const w = Math.max(
			1,
			Math.round((canvas.clientWidth || canvas.width) * dpr),
		);
		const h = Math.max(
			1,
			Math.round((canvas.clientHeight || canvas.height) * dpr),
		);
		if (w !== canvas.width || h !== canvas.height)
			this.renderer.setSize(w, h, false);
		this.target.setSize(w, h);
		this.materials.uniforms.viewportSize.value.set(w, h);
		const cols = Math.min(copies, Math.ceil(Math.sqrt((copies * w) / h)));
		const rows = Math.ceil(copies / cols);
		const unit = 2.9 * Math.max(cols / w, rows / h);
		const camera = this.camera;
		camera.right = unit * w;
		camera.left = -camera.right;
		camera.top = unit * h;
		camera.bottom = -camera.top;
		camera.updateProjectionMatrix();
		return { cols, rows };
	}

	render(
		input: Float32Array | readonly Float32Array[],
		time: number,
		options: LabOptions,
	) {
		if (this.disposed) throw Error("LabRenderer disposed");
		const { copies, background, wireframe, bounds } = options;
		const frames = input instanceof Float32Array ? [input] : input;
		if (
			frames.length !== copies ||
			!copies ||
			frames.some((frame) => frame.length % stride)
		)
			throw RangeError("Invalid lab frame");
		this.counts.fill(0);
		let particles = 0;
		for (const packets of frames)
			for (let i = 0; i < packets.length; i += stride) {
				const shape = packets[i],
					kind = packets[i + 1];
				if (
					!Number.isInteger(shape) ||
					shape < 0 ||
					shape >= 8 ||
					!Number.isInteger(kind) ||
					kind < 0 ||
					kind >= 20
				)
					throw RangeError("Invalid lab instance");
				this.counts[kind * 8 + shape] += 1;
				if (particleKinds.has(kind)) particles++;
			}
		const { cols, rows } = this.resize(copies);
		if (options.grid && !this.grid) {
			const grid = new GridHelper(24, 48, 0x52747b, 0x375360);
			grid.position.y = -0.015;
			grid.material.transparent = true;
			grid.material.opacity = 0.38;
			grid.material.depthWrite = false;
			grid.renderOrder = -1;
			this.surfaces.add(grid);
			this.grid = grid;
		}
		if (this.grid) this.grid.visible = !!options.grid;
		this.backdrop.set(background);
		this.materials.uniforms.time.value = time;
		let bytes = this.target.width * this.target.height * 8;
		for (let key = 0; key < this.counts.length; key++) {
			const count = this.counts[key];
			let batch = this.batches.get(key);
			if (count > (batch?.capacity ?? 0)) {
				batch?.dispose();
				const shape = key % 8,
					kind = Math.floor(key / 8);
				const scene = shape === 0 || kind === 16 ? this.overlay : this.surfaces;
				batch = new LabBatch(
					shape,
					kind,
					2 ** Math.ceil(Math.log2(count)),
					this.materials.get(shape, kind),
					scene,
					this.overlay,
				);
				this.batches.set(key, batch);
			}
			batch?.reset(count, bounds, wireframe);
			bytes += batch?.bytes ?? 0;
		}
		for (const [j, packets] of frames.entries()) {
			const flash = strongestFlash(packets);
			for (let i = 0; i < packets.length; i += stride) {
				const batch = this.batches.get(packets[i + 1] * 8 + packets[i]);
				if (!batch) throw Error("Lab instance capacity exceeded");

				batch.append(
					packets,
					i,
					5.8 * ((j % cols) - (cols - 1) / 2),
					6.2 * ((rows - 1) / 2 - Math.floor(j / cols)),
					flash,
				);
			}
		}
		const { renderer, camera, timer } = this;
		renderer.info.reset();
		timer.begin();
		try {
			renderer.setRenderTarget(this.target);
			renderer.render(this.surfaces, camera);
			renderer.setRenderTarget(null);
			renderer.render(this.overlay, camera);
		} finally {
			renderer.setRenderTarget(null);
			timer.end();
		}
		const { calls, triangles } = renderer.info.render;
		return {
			particles,
			calls,
			triangles,
			gpuMs: timer.ms,
			gpuFrame: timer.completedFrame,
			bytes,
		};
	}

	dispose() {
		if (this.disposed) return;
		this.disposed = true;
		this.grid?.dispose();
		this.controls.dispose();
		for (const batch of this.batches.values()) batch.dispose();
		this.batches.clear();
		this.materials.dispose();
		this.timer.dispose();
		this.target.dispose();
		this.renderer.dispose();
	}
}
