import {
	Box3,
	Box3Helper,
	BoxGeometry,
	ConeGeometry,
	CylinderGeometry,
	DynamicDrawUsage,
	InstancedBufferGeometry,
	InstancedInterleavedBuffer,
	InterleavedBufferAttribute,
	Mesh,
	OctahedronGeometry,
	PlaneGeometry,
	type Scene,
	type ShaderMaterial,
	SphereGeometry,
	TorusGeometry,
	Vector3,
} from "three";

const shapes = [
	() => new PlaneGeometry(),
	() => new BoxGeometry(),
	() => new SphereGeometry(1, 48, 32),
	() => new OctahedronGeometry(),
	() => new CylinderGeometry(1, 1, 1, 12),
	() => new PlaneGeometry(),
	() => new TorusGeometry(1, 0.035, 10, 128),
	() => new ConeGeometry(1, 1, 6),
];
/** Floats per instance in a `Composition` snapshot. */
export const stride = 17;
// Retain the shared simulation ABI. Only the GPU stream carries per-instance light data.
const gpuStride = stride + 7;
/** Find the float offset of the most opaque ImpactFlash instance in a snapshot, or -1 if none is visible. */
export function strongestFlash(frame: Float32Array) {
	let flash = -1;
	for (let i = 0; i < frame.length; i += stride) {
		if (
			frame[i + 1] === 15 &&
			frame[i + 15] > (flash < 0 ? 0 : frame[flash + 15])
		)
			flash = i;
	}
	return flash;
}

/** Instanced mesh for one geometry and primitive pair, with an optional bounds outline. */
export class LabBatch {
	private readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	private readonly helper = new Box3Helper(new Box3(), 0x76dfce);
	private readonly point = new Vector3();
	private readonly extent = new Vector3();
	private readonly buffer: InstancedInterleavedBuffer;
	/** Bytes in the instance buffer and shared template geometry. */
	bytes: number;
	/**
	 * Allocate a fixed instance capacity and add the mesh and bounds outline to their scenes.
	 * @param shape Geometry ID from 0 to 7.
	 * @param kind Primitive ID from 0 to 19.
	 * @param scene Receives the mesh.
	 * @param overlay Receives the bounds outline.
	 */
	constructor(
		private shape: number,
		kind: number,
		capacity: number,
		material: ShaderMaterial,
		scene: Scene,
		overlay: Scene,
	) {
		const geometry = new InstancedBufferGeometry();
		const template = shapes[shape]();
		geometry.index = template.index;
		geometry.attributes = template.attributes;
		this.buffer = new InstancedInterleavedBuffer(
			new Float32Array(capacity * gpuStride),
			gpuStride,
		).setUsage(DynamicDrawUsage);
		this.bytes =
			this.buffer.array.byteLength + (geometry.index?.array.byteLength ?? 0);
		for (const attr of Object.values(template.attributes))
			this.bytes += attr.array.byteLength;
		for (const [name, size, start] of [
			["effect", 1, 1],
			["centerPos", 3, 2],
			["spin", 4, 5],
			["sizeXYZ", 3, 9],
			["tint", 4, 12],
			["qualityTier", 1, 16],
			["burst", 4, 17],
			["burstColor", 3, 21],
		] as const)
			geometry.setAttribute(
				name,
				new InterleavedBufferAttribute(this.buffer, size, start),
			);
		this.mesh = new Mesh(geometry, material);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = material.depthWrite
			? 0
			: kind === 16
				? 1
				: kind === 12
					? 2
					: 3;
		scene.add(this.mesh);
		overlay.add(this.helper);
	}
	/** Maximum number of instances. */
	get capacity() {
		return this.buffer.count;
	}
	/**
	 * Clear the batch for a new frame. Follow with exactly `count` calls to `append`.
	 * @param count Instances to upload, at most `capacity`.
	 * @param wireframe Applied to the material, which other batches may share.
	 */
	reset(count: number, bounds: boolean, wireframe: boolean) {
		this.mesh.geometry.instanceCount = 0;
		this.helper.box.makeEmpty();
		this.helper.visible = bounds && count > 0;
		this.mesh.visible = count > 0;
		this.mesh.material.wireframe = wireframe;
		if (count) {
			this.buffer.clearUpdateRanges();
			this.buffer.addUpdateRange(0, count * gpuStride);
			this.buffer.needsUpdate = true;
		}
	}
	/**
	 * Copy one instance from a snapshot and extend the bounds outline when visible.
	 * @param data Source snapshot.
	 * @param i Float offset of the instance.
	 * @param x World X offset for its grid cell.
	 * @param y World Y offset for its grid cell.
	 * @param flash Float offset from `strongestFlash`, or -1 for no flash lighting.
	 */
	append(data: Float32Array, i: number, x: number, y: number, flash: number) {
		const array = this.buffer.array;
		const j = this.mesh.geometry.instanceCount++ * gpuStride;
		for (let k = 0; k < stride; k++) array[j + k] = data[i + k];
		if (flash < 0) array.fill(0, j + 17, j + 24);
		else {
			for (let axis = 0; axis < 3; axis++) {
				array[j + 17 + axis] = data[flash + 2 + axis] - data[i + 2 + axis];
				array[j + 21 + axis] = data[flash + 12 + axis];
			}
			array[j + 20] = data[flash + 15];
		}
		array[j + 2] += x;
		array[j + 3] += y;
		if (!this.helper.visible) return;
		// Conservative world-space extents include camera-facing sprites at any angle.
		const s = this.shape;
		const scale = this.extent.fromArray(data, i + 9);
		const radius =
			s === 0 || s === 5
				? Math.hypot(scale.x, scale.y) * 0.5
				: s === 1
					? Math.hypot(scale.x, scale.y * 1.38, scale.z) * 0.5
					: s === 4 || s === 7
						? Math.hypot(Math.max(scale.x, scale.z), scale.y * 0.5)
						: Math.max(scale.x, scale.y, scale.z) * (s === 6 ? 1.035 : 1);
		this.helper.box.expandByPoint(
			this.point.fromArray(array, j + 2).addScalar(radius),
		);
		this.helper.box.expandByPoint(
			this.point.fromArray(array, j + 2).addScalar(-radius),
		);
	}
	/** Detach the mesh and outline and free their geometry. The material is left to its owner. */
	dispose() {
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		this.helper.removeFromParent();
		this.helper.dispose();
	}
}
