import { Buffer, BufferUsage, Geometry, Mesh } from "pixi.js";
import { luminousShader } from "./shader";

const packet = 10;
const stride = 9 * Float32Array.BYTES_PER_ELEMENT;
const corners = [-1, -1, 1, -1, 1, 1, -1, 1];

/** Attach object to a PixiJS WebGL stage. Dimensions are in stage pixels. */
export class PixiAdapter {
	private readonly buffer = new Buffer({
		data: new Float32Array(0),
		usage: BufferUsage.VERTEX | BufferUsage.COPY_DST,
	});
	private readonly geometry = new Geometry({
		attributes: {
			aPosition: {
				buffer: this.buffer,
				format: "float32x2",
				stride,
				offset: 0,
			},
			aCoordKind: {
				buffer: this.buffer,
				format: "float32x3",
				stride,
				offset: 8,
			},
			aLight: { buffer: this.buffer, format: "float32x4", stride, offset: 20 },
		},
		indexBuffer: new Uint32Array(0),
	});
	private readonly shader = luminousShader();
	/** Additive mesh to add to the host stage. Hidden until an update contains geometry. */
	readonly object = new Mesh({
		geometry: this.geometry,
		shader: this.shader,
		blendMode: "add-npm",
		visible: false,
	});

	/**
	 * Copy a complete packet buffer into the mesh, fitting a centered 6 × 5 world-unit XY view inside the given size.
	 * World Z is ignored.
	 * @param data Packets from `Runtime.getRenderPackets`, 10 floats per record. Not retained.
	 * @param width Stage width, excluding the renderer resolution multiplier.
	 * @param height Stage height, excluding the renderer resolution multiplier.
	 * @throws Error for an incomplete record, unknown kind or malformed strip.
	 */
	update(data: Float32Array, width: number, height: number) {
		if (data.length % packet)
			throw new Error("Incomplete Genavfx render packet");
		let dots = 0;
		for (let i = 8; i < data.length; i += packet) {
			if (data[i] === 0) dots++;
			else if (data[i] !== 1 && data[i] !== 2)
				throw new Error("Unknown packet kind");
		}
		const bands = data.length / packet - dots;
		if (bands % 2) throw new Error("Unpaired strip vertex");
		const count = dots * 4 + bands;
		if (count * stride > this.buffer.data.byteLength) {
			const capacity = 2 ** Math.ceil(Math.log2(count));
			this.buffer.data = new Float32Array(capacity * 9);
			this.geometry.indexBuffer.data = new Uint32Array(capacity * 3);
		}

		// Keep strip vertices contiguous even with particles between strips.
		const vertices = this.buffer.data;
		const indices = this.geometry.indexBuffer.data;
		const scale = Math.min(width / 6, height / 5);
		let p = 0,
			v = 0,
			k = 0;
		for (let i = 0; i < data.length; i += packet) {
			const kind = data[i + 8];
			const dot = kind === 0;
			const base = dot ? p : dots * 4 + v;
			let offset = base * 9;
			for (let j = 0; j < (dot ? 4 : 1); j++) {
				const u = dot ? corners[j * 2] : data[i + 9];
				const edge = dot ? corners[j * 2 + 1] : v % 2 ? 1 : -1;
				const radius = dot ? data[i + 3] : 0;
				vertices[offset++] = width / 2 + (data[i] + u * radius) * scale;
				vertices[offset++] = height / 2 - (data[i + 1] + edge * radius) * scale;
				vertices[offset++] = u;
				vertices[offset++] = edge;
				vertices[offset++] = kind;
				for (let c = 4; c < 8; c++) vertices[offset++] = data[i + c];
			}
			if (dot) {
				indices[k++] = base;
				indices[k++] = base + 1;
				indices[k++] = base + 2;
				indices[k++] = base;
				indices[k++] = base + 2;
				indices[k++] = base + 3;
				p += 4;
			} else {
				if (v % 2 === 0 && data[i + 9] !== 0) {
					if (v < 2) throw new Error("Missing strip origin");
					indices[k++] = base - 2;
					indices[k++] = base - 1;
					indices[k++] = base;
					indices[k++] = base;
					indices[k++] = base - 1;
					indices[k++] = base + 1;
				}
				v++;
			}
		}
		this.geometry.indexCount = k;
		this.object.visible = k > 0;
		if (k) {
			this.buffer.update(count * stride);
			this.geometry.indexBuffer.update(k * 4);
		}
	}

	/** Destroy the mesh, its buffers and shader. The adapter cannot be used afterwards. */
	dispose() {
		this.object.destroy();
		this.geometry.destroy(true);
		this.shader.destroy();
	}
}
