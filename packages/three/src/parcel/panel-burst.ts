import {
	BoxGeometry,
	type ColorRepresentation,
	DynamicDrawUsage,
	InstancedBufferAttribute,
	InstancedMesh,
	type MeshStandardMaterial,
	Quaternion,
	Vector3,
} from "three";
import { above } from "../temporal/temporal-effect";
import { panelMaterial } from "./panel-material";
import { PanelBox, panelsPerBox } from "./panel-motion";
import { type ParcelPoint, readPoint } from "./parcel-point";

/** Options of `PanelBurst`. */
export interface PanelBurstOptions {
	/** Edge length of the closed box, or its width, height and depth, in meters. Defaults to 1. */
	size?: number | readonly [number, number, number];
	/** Outer side of the cardboard. Defaults to kraft brown. */
	color?: ColorRepresentation;
	/** Inner side and cut edges. */
	insideColor?: ColorRepresentation;
	tapeColor?: ColorRepresentation;
	/** Seconds until all panels are gone. Defaults to 1.1. */
	duration?: number;
	/** Boxes that can open at the same time. Defaults to 2. */
	capacity?: number;
	/** Always fold down flat, without flying panels. */
	reducedMotion?: boolean;
}
/** One box that opens. */
export interface PanelBurstStart {
	/** Middle of the closed box. */
	position: ParcelPoint;
	/** XYZW quaternion of the box. */
	rotation?: readonly [number, number, number, number];
	/** Way the content leaves through. The nearest side of the box opens first and widest. Defaults to +Y. */
	direction?: ParcelPoint;
	/** Unsigned 32-bit seed. By default every box takes the next one. */
	seed?: number;
	/** `tumble` lets the panels go, `fold` lays them flat around the bottom. Defaults to `tumble`. */
	mode?: "tumble" | "fold";
}

const position = new Vector3();
const direction = new Vector3();
const rotation = new Quaternion();

/**
 * A cardboard box that opens. Its flaps swing up first. Then the thick walls let go and tumble away, or fold down
 * flat. At age 0 it looks like a closed box, so it can take the place of the one in the scene.
 */
export class PanelBurst {
	/** Add it to the scene itself, without a transform on it or its parents. Set `castShadow` as you like. */
	readonly object: InstancedMesh<BoxGeometry, MeshStandardMaterial>;
	private readonly boxes: PanelBox[];
	private readonly panels: InstancedBufferAttribute;
	private readonly duration: number;
	private calm: boolean;
	private next = 1;

	/** @throws RangeError for a size, duration or capacity that is not above 0. */
	constructor(options: PanelBurstOptions = {}) {
		const { size = 1 } = options;
		const [x, y, z] = typeof size === "number" ? [size, size, size] : size;
		for (const side of [x, y, z]) above(side, "size");
		const extent = new Vector3(x, y, z);
		const least = Math.min(x, y, z);
		this.duration = above(options.duration ?? 1.1, "duration");
		this.calm = options.reducedMotion ?? false;
		const capacity = Math.ceil(above(options.capacity ?? 2, "capacity"));
		this.boxes = Array.from(
			{ length: capacity },
			() => new PanelBox(extent, least * 0.045),
		);
		const geometry = new BoxGeometry(1, 1, 1);
		this.panels = new InstancedBufferAttribute(
			new Float32Array(capacity * panelsPerBox * 4),
			4,
		);
		geometry.setAttribute("panel", this.panels);
		this.object = new InstancedMesh(
			geometry,
			panelMaterial(
				{
					color: options.color ?? "#c8965f",
					insideColor: options.insideColor ?? "#e2bd8d",
					tapeColor: options.tapeColor ?? "#f3e3bd",
				},
				least * 0.17,
			),
			capacity * panelsPerBox,
		);
		this.object.instanceMatrix.setUsage(DynamicDrawUsage);
		this.object.count = 0;
		this.object.visible = false;
		// The panels leave the place where they start.
		this.object.frustumCulled = false;
	}
	/** Whether a box is opening. */
	get playing(): boolean {
		return this.object.visible;
	}
	/** Open a box. The oldest one gives way when all are in use. A position that is not usable does nothing. */
	play(options: PanelBurstStart): void {
		if (!readPoint(options.position, position)) return;
		if (
			!readPoint(options.direction, direction) ||
			direction.lengthSq() < 1e-12
		)
			direction.set(0, 1, 0);
		rotation.identity();
		if (options.rotation) {
			const [x, y, z, w] = options.rotation;
			const length = Math.sqrt(x * x + y * y + z * z + w * w);
			if (length > 1e-6)
				rotation.set(x / length, y / length, z / length, w / length);
		}
		let box = this.boxes[0];
		for (const one of this.boxes)
			if (box.age >= 0 && (one.age < 0 || one.age > box.age)) box = one;
		const seed = options.seed ?? this.next++;
		const folds = this.calm || options.mode === "fold";
		box.start(position, rotation, direction, seed, folds);
		this.write();
	}
	/** Fold every box from the next one on, or let the panels fly again. Boxes that are open end as they began. */
	setReducedMotion(reduced: boolean): void {
		this.calm = reduced;
	}
	/** Advance by elapsed seconds, once per frame. */
	update(seconds: number): void {
		if (!this.playing || !(seconds > 0)) return;
		for (const box of this.boxes) {
			if (box.age < 0) continue;
			box.age += seconds;
			if (box.age >= this.duration) box.age = -1;
		}
		this.write();
	}
	/** Remove all boxes at once. */
	clear(): void {
		for (const box of this.boxes) box.age = -1;
		this.write();
	}
	/** Leave the scene and free every GPU resource. Safe to call more than once. */
	dispose(): void {
		this.clear();
		this.object.removeFromParent();
		this.object.geometry.dispose();
		this.object.material.dispose();
		this.object.dispose();
	}

	/** Write the boxes that are open one after the other. */
	private write() {
		const { instanceMatrix } = this.object;
		let count = 0;
		for (const box of this.boxes) {
			if (box.age < 0) continue;
			box.write(
				instanceMatrix.array as Float32Array,
				count * 16,
				this.duration,
			);
			box.describe(this.panels.array as Float32Array, count * 4);
			count += panelsPerBox;
		}
		this.object.count = count;
		this.object.visible = count > 0;
		instanceMatrix.needsUpdate = true;
		this.panels.needsUpdate = true;
	}
}
