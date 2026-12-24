import {
	BufferAttribute,
	BufferGeometry,
	type Color,
	DynamicDrawUsage,
	InterleavedBuffer,
	InterleavedBufferAttribute,
	Mesh,
	type ShaderMaterial,
	type Vector3,
} from "three";
import { ribbonMaterial } from "./particle-material";

/** Floats per vertex, in the layout of the trails of a `ParticleView`. */
const stride = 13;
const layout = [
	["position", 3, 0],
	["side", 1, 3],
	["tangentDirection", 3, 4],
	["width", 1, 7],
	["tint", 4, 8],
	["additive", 1, 12],
] as const;

function createGeometry(capacity: number) {
	const geometry = new BufferGeometry();
	const buffer = new InterleavedBuffer(
		new Float32Array(capacity * stride),
		stride,
	);
	buffer.setUsage(DynamicDrawUsage);
	for (const [name, size, offset] of layout)
		geometry.setAttribute(
			name,
			new InterleavedBufferAttribute(buffer, size, offset),
		);
	const index = new BufferAttribute(new Uint32Array(capacity * 3), 1);
	index.setUsage(DynamicDrawUsage);
	geometry.setIndex(index);
	geometry.setDrawRange(0, 0);
	return { geometry, buffer, index };
}

/**
 * Draws every line of the mechanical effects in one call: one mesh, one pooled buffer and one material for any
 * number of handles. The handles write world-space strips each frame, so none of them owns a GPU resource.
 */
export class RibbonBatch {
	/** Scene object. It needs an identity transform. */
	readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
	/** How often the buffer had to grow. */
	growths = 0;
	private pool = createGeometry(512);
	private vertices = 0;
	private indices = 0;
	/** First vertex of the open strip. */
	private first = 0;
	private additive = 1;

	/** Create the empty batch. */
	constructor() {
		this.mesh = new Mesh(this.pool.geometry, ribbonMaterial());
		this.mesh.frustumCulled = false;
		this.mesh.visible = false;
		// With the trails, behind the sprites of a ParticleView.
		this.mesh.renderOrder = 1;
	}
	/** Vertices written in the last frame. */
	get used(): number {
		return this.vertices;
	}
	/** Vertices the buffer has room for. */
	get capacity(): number {
		return this.pool.buffer.count;
	}

	/** Start a frame. */
	begin(): void {
		this.vertices = this.indices = this.first = 0;
	}
	/** Start a strip that is not joined to the previous one. */
	open(additive: number): void {
		this.first = this.vertices;
		this.additive = additive;
	}
	/** Add a cross-section to the open strip. The strip faces the camera, across the direction of travel. */
	add(
		at: Vector3,
		along: Vector3,
		width: number,
		color: Color,
		alpha: number,
	): void {
		if (this.vertices + 2 > this.capacity) this.grow();
		const array = this.pool.buffer.array as Float32Array;
		for (let side = -1; side <= 1; side += 2) {
			const i = this.vertices++ * stride;
			array[i] = at.x;
			array[i + 1] = at.y;
			array[i + 2] = at.z;
			array[i + 3] = side;
			array[i + 4] = along.x;
			array[i + 5] = along.y;
			array[i + 6] = along.z;
			array[i + 7] = width;
			array[i + 8] = color.r;
			array[i + 9] = color.g;
			array[i + 10] = color.b;
			array[i + 11] = alpha;
			array[i + 12] = this.additive;
		}
		const v = this.vertices - 4;
		if (v < this.first) return;
		const index = this.pool.index.array;
		let k = this.indices;
		index[k++] = v;
		index[k++] = v + 1;
		index[k++] = v + 2;
		index[k++] = v + 2;
		index[k++] = v + 1;
		index[k++] = v + 3;
		this.indices = k;
	}
	/** Finish the frame and mark what has to be uploaded. */
	commit(): void {
		const { geometry, buffer, index } = this.pool;
		this.mesh.visible = this.indices > 0;
		geometry.setDrawRange(0, this.indices);
		if (!this.indices) return;
		buffer.clearUpdateRanges();
		buffer.addUpdateRange(0, this.vertices * stride);
		buffer.needsUpdate = true;
		index.clearUpdateRanges();
		index.addUpdateRange(0, this.indices);
		index.needsUpdate = true;
	}
	private grow() {
		const old = this.pool;
		this.pool = createGeometry(this.capacity * 2);
		(this.pool.buffer.array as Float32Array).set(old.buffer.array);
		this.pool.index.array.set(old.index.array);
		this.mesh.geometry = this.pool.geometry;
		old.geometry.dispose();
		this.growths++;
	}
	/** Leave the scene and free the buffer and the material. */
	dispose(): void {
		this.mesh.removeFromParent();
		this.pool.geometry.dispose();
		this.mesh.material.dispose();
	}
}
