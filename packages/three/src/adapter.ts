import {
	BufferAttribute,
	BufferGeometry,
	DynamicDrawUsage,
	Group,
	InstancedBufferGeometry,
	InstancedInterleavedBuffer,
	InterleavedBuffer,
	InterleavedBufferAttribute,
	Mesh,
} from "three";
import { luminousMaterial } from "./material";

const stride = 10;

function particles(count: number) {
	const geometry = new InstancedBufferGeometry();
	geometry.setAttribute(
		"position",
		new BufferAttribute(
			new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]),
			3,
		),
	);
	geometry.setIndex([0, 1, 2, 0, 2, 3]);
	const buffer = new InstancedInterleavedBuffer(new Float32Array(count * 8), 8);
	buffer.setUsage(DynamicDrawUsage);
	geometry.setAttribute(
		"centerSize",
		new InterleavedBufferAttribute(buffer, 4, 0),
	);
	geometry.setAttribute("tint", new InterleavedBufferAttribute(buffer, 4, 4));
	geometry.instanceCount = 0;
	return { geometry, buffer };
}

function strips(count: number) {
	const geometry = new BufferGeometry();
	const buffer = new InterleavedBuffer(
		new Float32Array(count * stride),
		stride,
	);
	buffer.setUsage(DynamicDrawUsage);
	geometry.setAttribute(
		"position",
		new InterleavedBufferAttribute(buffer, 3, 0),
	);
	geometry.setAttribute("edge", new InterleavedBufferAttribute(buffer, 1, 3));
	geometry.setAttribute("tint", new InterleavedBufferAttribute(buffer, 4, 4));
	geometry.setAttribute("kindU", new InterleavedBufferAttribute(buffer, 2, 8));
	const Index = count < 65536 ? Uint16Array : Uint32Array;
	const index = new BufferAttribute(new Index(count * 3), 1).setUsage(
		DynamicDrawUsage,
	);
	geometry.setIndex(index);
	geometry.setDrawRange(0, 0);
	return { geometry, buffer, index };
}

function upload(
	attribute: InterleavedBuffer | BufferAttribute,
	length: number,
) {
	attribute.clearUpdateRanges();
	if (length) {
		attribute.addUpdateRange(0, length);
		attribute.needsUpdate = true;
	}
}

/** Attach object to a host scene and upload a complete frame before rendering. */
export class ThreeAdapter {
	/** Group to add to the host scene. Its additive meshes write no depth, skip frustum culling and hide when empty. */
	readonly object = new Group();
	private dots = particles(0);
	private bands = strips(0);
	private readonly billboards = new Mesh(
		this.dots.geometry,
		luminousMaterial(true),
	);
	private readonly surfaces = new Mesh(
		this.bands.geometry,
		luminousMaterial(false),
	);

	/** Create an empty adapter. Buffers are allocated by the first `update` or `warmUp`. */
	constructor() {
		this.billboards.visible = this.surfaces.visible = false;
		this.billboards.frustumCulled = this.surfaces.frustumCulled = false;
		this.object.add(this.billboards, this.surfaces);
	}

	/** Include the quad's positions and indices, counting interleaved buffers once. */
	get bufferBytes() {
		const { geometry, buffer } = this.dots;
		const particlesBytes = buffer.count
			? buffer.array.byteLength +
				geometry.attributes.position.array.byteLength +
				(geometry.index?.array.byteLength ?? 0)
			: 0;
		return (
			particlesBytes +
			this.bands.buffer.array.byteLength +
			this.bands.index.array.byteLength
		);
	}

	private resizeDots(capacity: number) {
		this.dots.geometry.dispose();
		this.dots = particles(capacity);
		this.billboards.geometry = this.dots.geometry;
	}

	private resizeBands(capacity: number) {
		this.bands.geometry.dispose();
		this.bands = strips(capacity);
		this.surfaces.geometry = this.bands.geometry;
	}

	/** Evict idle batches. Retain live geometry for host scenes that render again. */
	trim() {
		if (!this.billboards.visible && this.dots.buffer.count) this.resizeDots(0);
		if (!this.surfaces.visible && this.bands.buffer.count) this.resizeBands(0);
	}

	/** Submit both vertex layouts without writing any pixels or losing the current frame. */
	warmUp(draw: () => void) {
		if (!this.dots.buffer.count) this.resizeDots(1);
		if (!this.bands.buffer.count) this.resizeBands(4);
		const instances = this.dots.geometry.instanceCount;
		const indices = this.bands.geometry.drawRange.count;
		this.dots.geometry.instanceCount = 0;
		this.bands.geometry.setDrawRange(0, 0);
		this.billboards.visible = this.surfaces.visible = true;
		try {
			draw();
		} finally {
			this.dots.geometry.instanceCount = instances;
			this.bands.geometry.setDrawRange(0, indices);
			this.billboards.visible = instances > 0;
			this.surfaces.visible = indices > 0;
		}
	}

	/**
	 * Copy a complete packet buffer into the vertex streams, growing them by powers of two.
	 * @param data Packets from `Runtime.getRenderPackets`, 10 floats per record. Not retained.
	 * @throws Error for an incomplete record, unknown kind or malformed strip.
	 */
	update(data: Float32Array) {
		if (data.length % stride)
			throw new Error("Incomplete Genavfx render packet");
		let count = 0;
		for (let i = 8; i < data.length; i += stride) {
			if (data[i] === 0) count++;
			else if (data[i] !== 1 && data[i] !== 2)
				throw new Error("Unknown packet kind");
		}
		const vertices = data.length / stride - count;
		if (vertices % 2) throw new Error("Unpaired strip vertex");
		if (count > this.dots.buffer.count) {
			this.resizeDots(2 ** Math.ceil(Math.log2(count)));
		}
		if (vertices > this.bands.buffer.count) {
			this.resizeBands(2 ** Math.ceil(Math.log2(vertices)));
		}

		const dots = this.dots.buffer.array;
		const bands = this.bands.buffer.array;
		const indices = this.bands.index.array;
		let topologyChanged = false;
		let p = 0,
			v = 0,
			k = 0;
		for (let i = 0; i < data.length; i += stride) {
			if (data[i + 8] === 0) {
				for (let j = 0; j < 8; j++) dots[p++] = data[i + j];
				continue;
			}
			const offset = v * stride;
			for (let j = 0; j < stride; j++) bands[offset + j] = data[i + j];
			// Strip size is already baked into the positions. Reuse its slot for UV.
			bands[offset + 3] = v % 2 ? 1 : -1;
			if (v % 2 === 0 && data[i + 9] !== 0) {
				if (v < 2) throw new Error("Missing strip origin");
				// Each quad is determined by its final pair. Reuse unchanged indices.
				if (indices[k + 5] === v + 1) {
					k += 6;
				} else {
					topologyChanged = true;
					indices[k++] = v - 2;
					indices[k++] = v - 1;
					indices[k++] = v;
					indices[k++] = v;
					indices[k++] = v - 1;
					indices[k++] = v + 1;
				}
			}
			v++;
		}
		this.billboards.visible = count > 0;
		this.surfaces.visible = k > 0;
		this.dots.geometry.instanceCount = count;
		this.bands.geometry.setDrawRange(0, k);
		upload(this.dots.buffer, p);
		upload(this.bands.buffer, v * stride);
		if (topologyChanged) upload(this.bands.index, indices.length);
	}

	/** Detach the group and free its geometries and materials. The adapter cannot be used afterwards. */
	dispose() {
		this.object.removeFromParent();
		this.object.clear();
		this.billboards.material.dispose();
		this.surfaces.material.dispose();
		this.dots.geometry.dispose();
		this.bands.geometry.dispose();
	}
}
