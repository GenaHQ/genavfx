import {
	Color,
	DepthTexture,
	GridHelper,
	OrthographicCamera,
	Plane,
	Raycaster,
	Scene,
	Vector2,
	Vector3,
	WebGLRenderer,
	WebGLRenderTarget,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GpuTimer } from "./gpu-timer";
import { LabBatch, stride, strongestFlash } from "./lab-batch";
import {
	type LabHandleMode,
	LabHandles,
	type LabPlace,
	type LabPlacement,
} from "./lab-handles";
import { LabMaterials } from "./lab-material";

export type { LabHandleMode, LabPlace, LabPlacement };

/** View settings for `LabRenderer.render`. None of them affect the composition document. */
interface LabOptions {
	/** Show a 24-unit ground grid. Defaults to false. */
	grid?: boolean;
	/** Draw effect geometry as wireframe. */
	wireframe: boolean;
	/** Outline a conservative box around each geometry and primitive batch. */
	bounds: boolean;
	/** Background as a CSS color string. */
	background: string;
	/** Number of frames to draw in a grid. Must equal the number of input frames. */
	copies: number;
}

/** Square of canvas pixels compared by `pick`, and the margin refraction may sample around it. */
const pickSize = 5,
	pickMargin = 64;
/** Mean colour change per pixel, summed over RGB from 0 to 765, below which a layer counts as invisible. */
const pickThreshold = 6;

const particleKinds = new Set([0, 1, 7, 11, 12, 13, 18, 19]);

/**
 * Three.js WebGL2 renderer for `Composition` snapshots, exported from `@genavfx/three/lab`.
 * Draws surfaces to a color and depth target, then composites sprites and refraction over it.
 */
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
	private readonly handles: LabHandles;
	private disposed = false;
	/** Shader compile and link logs, in order of occurrence. Empty when all shaders compiled. */
	readonly diagnostics: string[] = [];

	/** Create a renderer with orbit controls on the canvas. Call `dispose` when finished. */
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
		this.handles = new LabHandles(this.camera, canvas, this.controls);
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

	/** Follows the handles while they are dragged. See `showHandles`. */
	get onPlace() {
		return this.handles.onPlace;
	}
	set onPlace(listener: LabPlace | undefined) {
		this.handles.onPlace = listener;
	}
	/** Whether the pointer is over a handle or drags one, so a click there is not meant for the effect. */
	get handleActive() {
		return this.handles.active;
	}
	/**
	 * Show drag handles over the effect. They only report changes to `onPlace`: apply those to the
	 * document and pass the new placement back. Meant for a single copy.
	 * @param placement Layer to place, or null to hide the handles.
	 */
	showHandles(mode: LabHandleMode, placement: LabPlacement | null) {
		this.handles.show(mode, placement);
	}
	/** Outline the instances of one snapshot from the next render on, or clear the outline with null. */
	outline(frame: Float32Array | null) {
		this.handles.outline(frame);
	}

	/**
	 * Find the point of the ground, where Y is 0, under a point of the page.
	 * @param x Horizontal client coordinate, as in a pointer event.
	 * @param y Vertical client coordinate.
	 * @returns World X and Z, or null where the view does not reach the ground.
	 */
	ground(x: number, y: number): [number, number] | null {
		const box = this.renderer.domElement.getBoundingClientRect();
		const ray = new Raycaster();
		ray.setFromCamera(
			new Vector2(
				(2 * (x - box.left)) / box.width - 1,
				1 - (2 * (y - box.top)) / box.height,
			),
			this.camera,
		);
		const at = ray.ray.intersectPlane(
			new Plane(new Vector3(0, 1, 0)),
			new Vector3(),
		);
		return at && at.distanceTo(this.camera.position) < this.camera.far
			? [at.x, at.z]
			: null;
	}

	/**
	 * Find the layer that shows most at a point of the page. It compares the image with and without each
	 * layer, so a layer hidden behind another one is not found.
	 * @param x Horizontal client coordinate, as in a pointer event.
	 * @param y Vertical client coordinate.
	 * @param layers One snapshot per layer in document order, all sampled at `time`.
	 * @param time Shader animation clock in seconds.
	 * @param options View settings of the visible image. `copies` is ignored.
	 * @returns Index in `layers`, or -1 where no layer shows.
	 */
	pick(
		x: number,
		y: number,
		layers: readonly Float32Array[],
		time: number,
		options: LabOptions,
	) {
		if (this.disposed) throw Error("LabRenderer disposed");
		const { renderer } = this;
		const canvas = renderer.domElement;
		const box = canvas.getBoundingClientRect();
		const half = (pickSize - 1) / 2;
		const left = Math.floor(((x - box.left) * canvas.width) / box.width) - half;
		const bottom =
			Math.floor(((box.bottom - y) * canvas.height) / box.height) - half;
		if (
			!(left > -pickSize && left < canvas.width) ||
			!(bottom > -pickSize && bottom < canvas.height)
		)
			return -1;
		const gl = renderer.getContext();
		const view = { ...options, bounds: false, copies: 1 };
		const region = { left, bottom };
		const sample = (without: number) => {
			const shown = layers.filter((_, i) => i !== without);
			const frame = new Float32Array(
				shown.reduce((sum, layer) => sum + layer.length, 0),
			);
			let end = 0;
			for (const layer of shown) {
				frame.set(layer, end);
				end += layer.length;
			}
			this.draw([frame], time, view, region);
			const pixels = new Uint8Array(pickSize * pickSize * 4);
			gl.readPixels(
				left,
				bottom,
				pickSize,
				pickSize,
				gl.RGBA,
				gl.UNSIGNED_BYTE,
				pixels,
			);
			return pixels;
		};
		renderer.setScissor(left, bottom, pickSize, pickSize);
		renderer.setScissorTest(true);
		try {
			const full = sample(-1);
			let found = -1,
				most = pickThreshold * pickSize * pickSize;
			for (const [i, layer] of layers.entries()) {
				if (!layer.length) continue;
				const rest = sample(i);
				let change = 0;
				for (let j = 0; j < full.length; j++)
					if (j % 4 < 3) change += Math.abs(full[j] - rest[j]);
				if (change > most) {
					most = change;
					found = i;
				}
			}
			// The canvas keeps its pixels, so leave the whole effect in the region.
			sample(-1);
			this.handles.render(renderer);
			return found;
		} finally {
			renderer.setScissorTest(false);
		}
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

	/**
	 * Draw one snapshot, or one per copy, at the canvas size.
	 * @param input Snapshots from `Composition.seek`, 17 floats per instance. Not retained.
	 * @param time Shader animation clock in seconds. Pass the time used for `seek`.
	 * @returns Render counts for both passes. `particles` counts instances of particle kinds, `bytes` estimates render
	 * target and geometry memory, `gpuMs` is the last completed GPU time or null and `gpuFrame` the render it measured.
	 * @throws RangeError for a frame count other than `copies`, an incomplete record or an unknown geometry or primitive ID.
	 * @throws Error after disposal.
	 */
	render(
		input: Float32Array | readonly Float32Array[],
		time: number,
		options: LabOptions,
	) {
		if (this.disposed) throw Error("LabRenderer disposed");
		const result = this.draw(
			input instanceof Float32Array ? [input] : input,
			time,
			options,
		);
		// Drawn after the counts are taken, which describe the effect alone.
		this.handles.render(this.renderer);
		return result;
	}

	/** Draw the effect. A region limits the surface pass to what a pick around it can read. */
	private draw(
		frames: readonly Float32Array[],
		time: number,
		options: LabOptions,
		region?: { left: number; bottom: number },
	) {
		const { copies, background, wireframe, bounds } = options;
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
		// Resizing resets the scissor of the render target.
		this.target.scissorTest = !!region;
		if (region)
			this.target.scissor.set(
				region.left - pickMargin,
				region.bottom - pickMargin,
				pickSize + 2 * pickMargin,
				pickSize + 2 * pickMargin,
			);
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

	/** Release the controls, GPU resources and renderer. Safe to call more than once. */
	dispose() {
		if (this.disposed) return;
		this.disposed = true;
		this.grid?.dispose();
		this.handles.dispose();
		this.controls.dispose();
		for (const batch of this.batches.values()) batch.dispose();
		this.batches.clear();
		this.materials.dispose();
		this.timer.dispose();
		this.target.dispose();
		this.renderer.dispose();
	}
}
