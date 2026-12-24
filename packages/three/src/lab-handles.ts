import {
	Box3,
	Box3Helper,
	type OrthographicCamera,
	Object3D,
	Scene,
	Vector3,
	type WebGLRenderer,
} from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { instanceRadius, stride } from "./lab-batch";

type Vec3 = [number, number, number];
/** Where a composition layer sits. The fields and limits are those of `Layer` in `@genavfx/core`. */
export interface LabPlacement {
	/** World-space XYZ offset. */
	position: Vec3;
	/** XYZ rotation in radians. */
	rotation: Vec3;
	/** XYZ scale. */
	scale: Vec3;
}
/** What dragging a handle changes. */
export type LabHandleMode = "translate" | "rotate" | "scale";
/**
 * Receives the one field a drag changes, rounded to three decimals and kept inside the document limits.
 * `done` is true for the last call of a drag.
 */
export type LabPlace = (change: Partial<LabPlacement>, done: boolean) => void;

const limit = 1000;
const within = (value: number, min: number) =>
	Math.min(limit, Math.max(min, Math.round(value * 1000) / 1000 || 0));
const placed = (value: number) => within(value, -limit);
const scaled = (value: number) => within(value, 0.001);

/** Drag handles and the outline of one layer, drawn over the finished effect. */
export class LabHandles {
	private readonly scene = new Scene();
	private readonly anchor = new Object3D();
	private readonly controls: TransformControls;
	private readonly box = new Box3Helper(new Box3(), 0xff5a00);
	private readonly point = new Vector3();
	/** Called while a handle is dragged and once more when it is released. */
	onPlace?: LabPlace;

	/** Listen on the canvas. The orbit controls pause while a handle is dragged. */
	constructor(
		private readonly camera: OrthographicCamera,
		canvas: HTMLElement,
		orbit: OrbitControls,
	) {
		const controls = new TransformControls(camera, canvas);
		this.controls = controls;
		controls.addEventListener("dragging-changed", (event) => {
			orbit.enabled = !event.value;
		});
		controls.addEventListener("objectChange", () => this.place(false));
		controls.addEventListener("mouseUp", () => this.place(true));
		this.box.visible = false;
		this.scene.add(this.anchor, controls.getHelper(), this.box);
	}

	/** Whether the pointer is over a handle or drags one. */
	get active() {
		return this.controls.dragging || this.controls.axis !== null;
	}

	private place(done: boolean) {
		const { position, rotation, scale } = this.anchor;
		const mode = this.controls.mode;
		this.onPlace?.(
			mode === "translate"
				? { position: position.toArray().map(placed) as Vec3 }
				: mode === "rotate"
					? {
							rotation: [rotation.x, rotation.y, rotation.z].map(
								placed,
							) as Vec3,
						}
					: { scale: scale.toArray().map(scaled) as Vec3 },
			done,
		);
	}

	/** Show the handles of a mode at a placement, or hide them without one. */
	show(mode: LabHandleMode, placement: LabPlacement | null) {
		const { controls, anchor } = this;
		if (!placement) {
			controls.detach();
			return;
		}
		controls.mode = mode;
		// Rings follow the layer. Arrows keep the world axes the position is measured on.
		controls.space = mode === "translate" ? "world" : "local";
		// The drag owns the anchor until it ends.
		if (!controls.dragging) {
			anchor.position.fromArray(placement.position);
			anchor.rotation.set(...placement.rotation);
			anchor.scale.fromArray(placement.scale);
		}
		if (controls.object !== anchor) controls.attach(anchor);
	}

	/**
	 * Outline the instances of a snapshot, or nothing for null or an empty one. The glow of a sprite
	 * reaches far past what shows, so sprites only count in a layer that has nothing else.
	 */
	outline(frame: Float32Array | null) {
		const { box, visible } = this.box;
		if (!frame?.length) {
			if (visible) this.box.visible = false;
			return;
		}
		let solid = false;
		for (let i = 0; i < frame.length; i += stride) solid ||= frame[i] !== 0;
		box.makeEmpty();
		for (let i = 0; i < frame.length; i += stride) {
			if (solid && frame[i] === 0) continue;
			const radius = instanceRadius(frame, i);
			box.expandByPoint(this.point.fromArray(frame, i + 2).addScalar(radius));
			box.expandByPoint(this.point.fromArray(frame, i + 2).addScalar(-radius));
		}
		this.box.visible = true;
	}

	/** Draw over what the canvas holds. */
	render(renderer: WebGLRenderer) {
		if (!this.controls.object && !this.box.visible) return;
		const { autoClear } = renderer;
		renderer.autoClear = false;
		try {
			renderer.clearDepth();
			renderer.render(this.scene, this.camera);
		} finally {
			renderer.autoClear = autoClear;
		}
	}

	/** Stop listening and free the GPU resources. */
	dispose() {
		this.controls.detach();
		this.controls.dispose();
		this.box.dispose();
	}
}
