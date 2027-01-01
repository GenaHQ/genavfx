import {
	BufferAttribute,
	BufferGeometry,
	Color,
	DynamicDrawUsage,
	Group,
	InstancedBufferGeometry,
	InstancedInterleavedBuffer,
	InstancedMesh,
	InterleavedBuffer,
	InterleavedBufferAttribute,
	type Material,
	Matrix4,
	Mesh,
	MeshStandardMaterial,
	Quaternion,
	Vector2,
	Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ribbonMaterial, spriteMaterial } from "./particle-material";

export { GlowPulse, type GlowPulseOptions } from "./glow-pulse";

const stride = 16;
const ribbonStride = 13;
/** Sprite index of the solid particle, see `particleSprites` in `@genavfx/core`. */
const solid = 9;

/** Streams of a `ParticleStage` from `@genavfx/core`. */
export interface ParticleStreams {
	/** Particle stream, 16 floats each. */
	packets(): Float32Array;
	/** Vertex count of each trail strip. */
	strips(): Uint32Array;
	/** Trail vertices, 13 floats each. */
	ribbons(): Float32Array;
}

/** Options of `ParticleView`. */
export interface ParticleViewOptions {
	/**
	 * Material of `chunk` particles. The view tints it per particle and does not dispose it.
	 * By default the view owns a rough standard material.
	 */
	chunkMaterial?: Material;
	/** Let `chunk` particles cast shadows. Defaults to false. */
	castShadow?: boolean;
	/**
	 * Sprites and trails fade between these two distances from the camera, in world units, and are gone
	 * below the first one. For cameras that fly through their particles. Off by default.
	 */
	nearFade?: readonly [gone: number, full: number];
}

const capacityFor = (count: number) =>
	2 ** Math.ceil(Math.log2(Math.max(64, count)));

function spriteGeometry(capacity: number) {
	const geometry = new InstancedBufferGeometry();
	geometry.setAttribute(
		"position",
		new BufferAttribute(
			new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]),
			3,
		),
	);
	geometry.setIndex([0, 1, 2, 0, 2, 3]);
	const buffer = new InstancedInterleavedBuffer(
		new Float32Array(capacity * stride),
		stride,
	);
	buffer.setUsage(DynamicDrawUsage);
	for (const [index, name] of [
		"centerSize",
		"orientation",
		"tint",
		"look",
	].entries())
		geometry.setAttribute(
			name,
			new InterleavedBufferAttribute(buffer, 4, index * 4),
		);
	geometry.instanceCount = 0;
	return { geometry, buffer };
}

function ribbonGeometry(capacity: number) {
	const geometry = new BufferGeometry();
	const buffer = new InterleavedBuffer(
		new Float32Array(capacity * ribbonStride),
		ribbonStride,
	);
	buffer.setUsage(DynamicDrawUsage);
	for (const [name, size, offset] of [
		["position", 3, 0],
		["side", 1, 3],
		["tangentDirection", 3, 4],
		["width", 1, 7],
		["tint", 4, 8],
		["additive", 1, 12],
	] as const)
		geometry.setAttribute(
			name,
			new InterleavedBufferAttribute(buffer, size, offset),
		);
	const index = new BufferAttribute(new Uint16Array(capacity * 3), 1);
	index.setUsage(DynamicDrawUsage);
	geometry.setIndex(index);
	geometry.setDrawRange(0, 0);
	return { geometry, buffer, index };
}

function upload(attribute: InterleavedBuffer | BufferAttribute, count: number) {
	attribute.clearUpdateRanges();
	attribute.addUpdateRange(0, count);
	attribute.needsUpdate = true;
}

/**
 * Draws the streams of a `ParticleStage` in at most three draw calls: sprites, solid chunks and trails.
 * Add `object` to a scene without giving it or its parents a transform, because the streams are in world space.
 * Colors are not tone mapped. Particles are drawn in emission order and are not sorted by depth.
 */
export class ParticleView {
	/** Scene object to add to the host scene. */
	readonly object = new Group();
	private sprites = spriteGeometry(256);
	private ribbon = ribbonGeometry(256);
	private readonly spriteMesh: Mesh;
	private readonly ribbonMesh: Mesh;
	private readonly ownMaterial?: Material;
	private chunks: InstancedMesh;
	private readonly matrix = new Matrix4();
	private readonly position = new Vector3();
	private readonly rotation = new Quaternion();
	private readonly scale = new Vector3();
	private readonly color = new Color();

	/** Create an empty view. Buffers grow by powers of two when needed. */
	constructor(options: ParticleViewOptions = {}) {
		if (!options.chunkMaterial)
			this.ownMaterial = new MeshStandardMaterial({ roughness: 0.7 });
		const nearFade = new Vector2(...(options.nearFade ?? [0, 0]));
		this.spriteMesh = new Mesh(this.sprites.geometry, spriteMaterial(nearFade));
		this.ribbonMesh = new Mesh(this.ribbon.geometry, ribbonMaterial(nearFade));
		this.chunks = new InstancedMesh(
			new RoundedBoxGeometry(1, 1, 1, 1, 0.18),
			options.chunkMaterial ?? this.ownMaterial,
			64,
		);
		this.chunks.castShadow = options.castShadow ?? false;
		this.chunks.instanceMatrix.setUsage(DynamicDrawUsage);
		this.chunks.setColorAt(0, this.color);
		this.chunks.count = 0;
		for (const mesh of [this.chunks, this.ribbonMesh, this.spriteMesh]) {
			mesh.frustumCulled = false;
			mesh.visible = false;
			this.object.add(mesh);
		}
		// Trails go behind sprites that share their place.
		this.ribbonMesh.renderOrder = 1;
		this.spriteMesh.renderOrder = 2;
	}

	/** Copy the current streams. Call after `ParticleStage.update` and before rendering. */
	update(stage: ParticleStreams): void {
		this.updateParticles(stage.packets());
		const strips = stage.strips();
		this.updateRibbons(stage.ribbons(), strips);
	}

	private updateParticles(data: Float32Array) {
		if (data.length % stride) throw Error("Incomplete particle packet");
		const total = data.length / stride;
		if (total > this.sprites.buffer.count) {
			this.sprites.geometry.dispose();
			this.sprites = spriteGeometry(capacityFor(total));
			this.spriteMesh.geometry = this.sprites.geometry;
		}
		const target = this.sprites.buffer.array as Float32Array;
		let sprites = 0;
		let chunks = 0;
		for (let i = 0; i < data.length; i += stride) {
			if (data[i + 12] % 16 === solid) this.setChunk(data, i, chunks++);
			else {
				const to = sprites++ * stride;
				for (let j = 0; j < stride; j++) target[to + j] = data[i + j];
			}
		}
		this.sprites.geometry.instanceCount = sprites;
		this.spriteMesh.visible = sprites > 0;
		if (sprites) upload(this.sprites.buffer, sprites * stride);
		this.chunks.count = chunks;
		this.chunks.visible = chunks > 0;
		if (chunks) {
			upload(this.chunks.instanceMatrix, chunks * 16);
			if (this.chunks.instanceColor)
				upload(this.chunks.instanceColor, chunks * 3);
		}
	}

	private setChunk(data: Float32Array, i: number, index: number) {
		if (index >= this.chunks.instanceMatrix.count) this.growChunks();
		const size = data[i + 3];
		const short = size / data[i + 14];
		this.position.fromArray(data, i);
		if (data[i + 12] >= 32) this.rotation.fromArray(data, i + 4);
		else this.rotation.identity();
		this.scale.set(size, short, short);
		this.matrix.compose(this.position, this.rotation, this.scale);
		this.chunks.setMatrixAt(index, this.matrix);
		this.chunks.setColorAt(index, this.color.fromArray(data, i + 8));
	}

	private growChunks() {
		const old = this.chunks;
		const next = new InstancedMesh(
			old.geometry,
			old.material,
			old.instanceMatrix.count * 2,
		);
		next.instanceMatrix.setUsage(DynamicDrawUsage);
		next.instanceMatrix.array.set(old.instanceMatrix.array);
		next.setColorAt(0, this.color);
		if (old.instanceColor)
			next.instanceColor?.array.set(old.instanceColor.array);
		next.castShadow = old.castShadow;
		next.frustumCulled = false;
		this.object.add(next);
		old.removeFromParent();
		old.dispose();
		this.chunks = next;
	}

	private updateRibbons(data: Float32Array, strips: Uint32Array) {
		const vertices = data.length / ribbonStride;
		this.ribbonMesh.visible = vertices > 0;
		if (!vertices) return;
		if (vertices > this.ribbon.buffer.count) {
			this.ribbon.geometry.dispose();
			this.ribbon = ribbonGeometry(capacityFor(vertices));
			this.ribbonMesh.geometry = this.ribbon.geometry;
		}
		this.ribbon.buffer.array.set(data);
		const index = this.ribbon.index.array;
		let start = 0;
		let k = 0;
		for (const count of strips) {
			for (let v = start; v < start + count - 2; v += 2) {
				index[k++] = v;
				index[k++] = v + 1;
				index[k++] = v + 2;
				index[k++] = v + 2;
				index[k++] = v + 1;
				index[k++] = v + 3;
			}
			start += count;
		}
		this.ribbon.geometry.setDrawRange(0, k);
		upload(this.ribbon.buffer, data.length);
		upload(this.ribbon.index, k);
	}

	/** Show every mesh for one draw so that shaders compile before the first effect. Nothing is drawn. */
	warmUp(draw: () => void): void {
		const meshes = [this.spriteMesh, this.ribbonMesh, this.chunks];
		const before = meshes.map((mesh) => mesh.visible);
		for (const mesh of meshes) mesh.visible = true;
		try {
			draw();
		} finally {
			for (const [i, mesh] of meshes.entries()) mesh.visible = before[i];
		}
	}

	/** Detach the object and free its geometries and materials. The view cannot be used afterwards. */
	dispose(): void {
		this.object.removeFromParent();
		this.sprites.geometry.dispose();
		this.ribbon.geometry.dispose();
		(this.spriteMesh.material as Material).dispose();
		(this.ribbonMesh.material as Material).dispose();
		this.chunks.geometry.dispose();
		this.chunks.dispose();
		this.ownMaterial?.dispose();
	}
}
