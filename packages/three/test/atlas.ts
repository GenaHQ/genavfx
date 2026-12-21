import { WebGLRenderer } from "three";
import { AtlasCache } from "../src";
export async function check(encoded: string) {
	const sheet = new Blob(
		[Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))],
		{ type: "image/png" },
	);
	const renderer = new WebGLRenderer();
	const cache = new AtlasCache(renderer, 10);
	try {
		const start = performance.now();
		const a = await cache.acquire(sheet);
		renderer.getContext().finish();
		const upload = performance.now() - start;
		const b = await cache.acquire(sheet);
		if (a.texture !== b.texture || renderer.info.memory.textures !== 1)
			throw Error("Texture cache miss");
		a.release();
		let rejected = false;
		try {
			await cache.acquire(sheet.slice());
		} catch (e) {
			if (String(e).includes("pinned")) rejected = true;
			else throw e;
		}
		if (!rejected) throw Error("Pinned atlas was evicted");
		b.release();
		const c = await cache.acquire(sheet.slice());
		if (c.texture === a.texture || renderer.info.memory.textures !== 1)
			throw Error("Eviction failed");
		c.release();
		cache.trim();
		if (
			cache.byteLength ||
			Number(renderer.info.memory.textures) ||
			renderer.getContext().getError()
		)
			throw Error("Texture leak");
		return upload;
	} finally {
		cache.dispose();
		renderer.dispose();
	}
}
