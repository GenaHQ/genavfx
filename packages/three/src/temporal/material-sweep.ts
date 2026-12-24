import {
	Box3,
	Color,
	type ColorRepresentation,
	InstancedMesh,
	type Material,
	Matrix4,
	Mesh,
	type Object3D,
	SkinnedMesh,
	Vector2,
	Vector3,
} from "three";
import { sweepable, sweepCopy } from "./sweep-shader";
import { above, seeded, share, type TemporalPoint } from "./temporal-effect";

/** Options of `MaterialSweep`. */
export interface MaterialSweepOptions {
	/** `reveal` lets the object appear, `hide` lets it disappear. Defaults to `reveal`. */
	mode?: "reveal" | "hide";
	/** A line that moves along an axis, or spots that grow. Defaults to `sweep`. */
	pattern?: "sweep" | "dissolve";
	/** Direction of the line in the space of the object. Defaults to +Y. */
	axis?: TemporalPoint;
	/** Color of the edge. Defaults to a light blue. */
	edgeColor?: ColorRepresentation;
	/** Brightness of the edge. 0 leaves it out. Defaults to 1.6. */
	edgeIntensity?: number;
	/** Width of the edge as a share of the object. Defaults to 0.06. */
	edgeWidth?: number;
	/** Spots per meter in the space of the object. Defaults to 7. */
	cells?: number;
	/** Seed of the spots. Defaults to 1. */
	seed?: number;
	/** Dims the edge to a third. */
	reducedMotion?: boolean;
}

/** State of a `MaterialSweep`. */
export type MaterialSweepState = "running" | "finished" | "cancelled";

/** Which sweep a mesh is part of, so that a second one never takes a masked copy for the original. */
const owners = new WeakMap<Mesh, MaterialSweep>();
const box = new Box3();
const part = new Box3();
const matrix = new Matrix4();
const corner = new Vector3();

/** Box of the meshes in the space of the object. */
function boundsOf(root: Object3D, meshes: readonly Mesh[]): Box3 {
	box.makeEmpty();
	const inverse = root.matrixWorld.clone().invert();
	for (const mesh of meshes) {
		part.makeEmpty();
		if (mesh instanceof SkinnedMesh || mesh instanceof InstancedMesh) {
			mesh.computeBoundingBox();
			if (mesh.boundingBox) part.copy(mesh.boundingBox);
		} else {
			if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
			if (mesh.geometry.boundingBox) part.copy(mesh.geometry.boundingBox);
		}
		if (!part.isEmpty())
			box.union(
				part.applyMatrix4(matrix.multiplyMatrices(inverse, mesh.matrixWorld)),
			);
	}
	return box;
}

/**
 * Mask that reveals or hides all meshes under an object, for an outfit, a skin or a part that is exchanged. Use one
 * sweep that hides the old look and one that reveals the new one, with the same progress.
 *
 * Every mesh shows a masked copy of its material meanwhile. `finish`, `cancel` and `dispose` put the original
 * materials back and free the copies. The mask follows the object, so it needs no shift of the origin.
 */
export class MaterialSweep {
	private readonly swapped: {
		mesh: Mesh;
		original: Material | Material[];
		masked: Material | Material[];
	}[] = [];
	private readonly copies = new Map<Material, Material>();
	private readonly uniforms;
	private readonly margin: number;
	private readonly before: boolean;
	private readonly hides: boolean;
	private readonly edge: Color;
	private readonly brightness: number;
	private omitted = 0;
	private shown = 0;
	private now: MaterialSweepState = "running";

	/**
	 * Start at progress 0.
	 * @param object Object whose meshes take part. `null`, or one without meshes, gives a sweep that does nothing.
	 */
	constructor(
		private readonly object: Object3D | null | undefined,
		options: MaterialSweepOptions = {},
	) {
		const { mode = "reveal", pattern = "sweep", axis = [0, 1, 0] } = options;
		this.hides = mode === "hide";
		this.before = object?.visible ?? false;
		this.edge = new Color(options.edgeColor ?? "#8fe6ff");
		this.brightness = Math.max(0, options.edgeIntensity ?? 1.6);
		const width = Math.min(0.5, above(options.edgeWidth ?? 0.06, "edgeWidth"));
		// Beyond the ragged edge and its light, so that both ends of the progress are clean.
		this.margin = width + 0.05;
		const direction = new Vector3(axis[0], axis[1], axis[2]).normalize();
		if (!(direction.lengthSq() > 0.5)) direction.set(0, 1, 0);
		const random = seeded(options.seed ?? 1);
		this.uniforms = {
			// The matrix itself: the mask follows the object without an update.
			uSweepRoot: { value: object?.matrixWorld ?? new Matrix4() },
			uSweepAxis: { value: direction },
			uSweepSeed: {
				value: new Vector3(random(), random(), random()).multiplyScalar(64),
			},
			uSweepEdge: { value: new Color() },
			uSweepRange: { value: new Vector2(0, 1) },
			uSweepLimit: { value: 0 },
			uSweepFlip: { value: this.hides ? 1 : -1 },
			uSweepDissolve: { value: pattern === "dissolve" ? 1 : 0 },
			uSweepWidth: { value: width },
			uSweepCells: { value: above(options.cells ?? 7, "cells") },
		};
		this.setReducedMotion(options.reducedMotion ?? false);
		if (object) this.swap(object, direction);
		this.setProgress(0);
		if (object && !this.hides) object.visible = true;
	}
	/** Meshes that show a masked material now. */
	get meshes(): number {
		return this.swapped.length;
	}
	/** Materials that cannot be masked and stay as they are, such as a shader without the chunks of Three.js. */
	get skipped(): number {
		return this.omitted;
	}
	get progress(): number {
		return this.shown;
	}
	get state(): MaterialSweepState {
		return this.now;
	}
	/** Move the mask, 0–1, in any order. Does nothing after the end. */
	setProgress(progress: number): void {
		if (this.now !== "running") return;
		this.shown = share(progress);
		this.uniforms.uSweepLimit.value =
			-this.margin + this.shown * (1 + 2 * this.margin);
	}
	setReducedMotion(reduced: boolean): void {
		this.uniforms.uSweepEdge.value
			.copy(this.edge)
			.multiplyScalar(this.brightness * (reduced ? 0.33 : 1));
	}
	/** End as planned: original materials, and an object that was to be hidden becomes invisible. */
	finish(): void {
		this.end("finished", !this.hides);
	}
	/** End as if nothing had happened: original materials and the visibility from before. */
	cancel(): void {
		this.end("cancelled", this.before);
	}
	/** Cancel a sweep that still runs. Safe to call more than once and after `finish`. */
	dispose(): void {
		this.cancel();
	}

	private swap(object: Object3D, axis: Vector3) {
		const meshes: Mesh[] = [];
		object.traverse((child) => {
			if (child instanceof Mesh) meshes.push(child);
		});
		for (const mesh of meshes) owners.get(mesh)?.cancel();
		object.updateWorldMatrix(true, true);
		try {
			// Copy everything first, so that a material that cannot be copied leaves all meshes as they were.
			for (const mesh of meshes) {
				const original: Material | Material[] = mesh.material;
				const masked = Array.isArray(original)
					? original.map((material) => this.mask(material))
					: this.mask(original);
				this.swapped.push({ mesh, original, masked });
			}
		} catch (error) {
			for (const copy of this.copies.values()) copy.dispose();
			throw error;
		}
		for (const { mesh, masked } of this.swapped) {
			mesh.material = masked;
			owners.set(mesh, this);
		}
		const { min, max } = boundsOf(object, meshes);
		if (box.isEmpty()) return;
		let low = Number.POSITIVE_INFINITY;
		let high = Number.NEGATIVE_INFINITY;
		for (let i = 0; i < 8; i++) {
			corner.set(
				i & 1 ? max.x : min.x,
				i & 2 ? max.y : min.y,
				i & 4 ? max.z : min.z,
			);
			low = Math.min(low, corner.dot(axis));
			high = Math.max(high, corner.dot(axis));
		}
		this.uniforms.uSweepRange.value.set(low, Math.max(1e-6, high - low));
	}
	private mask(material: Material): Material {
		if (!sweepable(material)) {
			this.omitted++;
			return material;
		}
		let copy = this.copies.get(material);
		if (!copy) {
			copy = sweepCopy(material, this.uniforms);
			this.copies.set(material, copy);
		}
		return copy;
	}
	private end(state: MaterialSweepState, visible: boolean) {
		if (this.now !== "running") return;
		this.now = state;
		for (const { mesh, original, masked } of this.swapped) {
			// Leave a material that the host assigned in the meantime.
			if (mesh.material === masked) mesh.material = original;
			if (owners.get(mesh) === this) owners.delete(mesh);
		}
		this.swapped.length = 0;
		for (const copy of this.copies.values()) copy.dispose();
		this.copies.clear();
		if (this.object) this.object.visible = visible;
	}
}
