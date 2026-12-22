import {
	LinearFilter,
	SRGBColorSpace,
	Texture,
	type WebGLRenderer,
} from "three";

interface Entry {
	texture: Texture<ImageBitmap>;
	bytes: number;
	users: number;
}

/** Per-renderer LRU for straight-alpha RGBA8 sheets. A lease pins an entry. */
export class AtlasCache {
	private entries = new Map<Blob, Entry>();
	private bytes = 0;
	private disposed = false;
	private readonly budget: number;
	/**
	 * @param renderer Renderer that uploads and owns the textures.
	 * @param maxTextureMemoryMB Budget in MiB, estimated as RGBA8 texels without mipmaps.
	 * @throws RangeError unless the budget is positive and finite.
	 */
	constructor(
		private renderer: WebGLRenderer,
		maxTextureMemoryMB: number,
	) {
		if (!Number.isFinite(maxTextureMemoryMB) || maxTextureMemoryMB <= 0)
			throw RangeError("Invalid texture budget");
		this.budget = maxTextureMemoryMB * 1048576;
	}
	/** Estimated bytes of all cached textures, including idle ones. */
	get byteLength() {
		return this.bytes;
	}
	/**
	 * Decode and upload a sheet, or reuse the texture already cached for the same Blob object.
	 * Idle entries are evicted least recently used first to make room.
	 * @returns The shared texture and a `release` function to call once when done. Do not dispose the texture directly.
	 * @throws RangeError if the sheet alone exceeds the budget or the renderer's texture size limit.
	 * @throws Error if active leases hold the budget or the cache is disposed. Decoding failures also reject.
	 */
	async acquire(sheet: Blob) {
		if (this.disposed) throw Error("Cache disposed");
		let entry = this.entries.get(sheet);
		if (!entry) {
			const image = await createImageBitmap(sheet, {
				imageOrientation: "flipY",
				premultiplyAlpha: "none",
			});
			// Another request can finish while this bitmap is being decoded.
			entry = this.entries.get(sheet);
			if (this.disposed || entry) {
				image.close();
				if (!entry) throw Error("Cache disposed");
			} else {
				const bytes = image.width * image.height * 4;
				const max = this.renderer.capabilities.maxTextureSize;
				if (bytes > this.budget || image.width > max || image.height > max) {
					image.close();
					throw RangeError("Atlas exceeds texture limits");
				}
				this.evict(bytes);
				if (this.bytes + bytes > this.budget) {
					image.close();
					throw Error("Texture budget pinned by active leases");
				}
				const texture = new Texture(image);
				texture.generateMipmaps = false;
				texture.minFilter = LinearFilter;
				texture.colorSpace = SRGBColorSpace;
				texture.needsUpdate = true;
				try {
					this.renderer.initTexture(texture);
				} catch (error) {
					texture.dispose();
					image.close();
					throw error;
				}
				entry = { texture, bytes, users: 0 };
				this.bytes += bytes;
			}
		}
		this.entries.delete(sheet);
		this.entries.set(sheet, entry);
		entry.users++;
		let active = true;
		return {
			texture: entry.texture,
			release: () => {
				if (active) {
					entry.users--;
					active = false;
				}
			},
		};
	}
	private evict(needed: number) {
		for (const [key, entry] of this.entries) {
			if (this.bytes + needed <= this.budget) break;
			if (entry.users && !this.disposed) continue;
			this.entries.delete(key);
			this.bytes -= entry.bytes;
			entry.texture.dispose();
			entry.texture.image.close();
		}
	}
	/** Evict every idle entry. Leased textures stay. */
	trim() {
		this.evict(this.budget);
	}
	/** Free every texture, including leased ones, and reject later requests. Release consumers first. */
	dispose() {
		this.disposed = true;
		this.trim();
	}
}
