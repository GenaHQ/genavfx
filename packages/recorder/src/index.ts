import { createRuntime, type Effect, type Runtime } from "@genavfx/core";
import { Preview } from "@genavfx/three";
import { Atlas } from "./atlas";
import {
	layout,
	type SpriteSheetMetadata,
	type SpriteSheetOptions,
} from "./layout";

export type {
	SpriteFrame,
	SpriteSheetMetadata,
	SpriteSheetOptions,
} from "./layout";

function project(packets: Float32Array, angle: number, pitch: number) {
	const cos = Math.cos(angle),
		sin = Math.sin(angle);
	const up = Math.cos(pitch),
		depth = Math.sin(pitch);
	for (let i = 0; i < packets.length; i += 10) {
		const x = packets[i],
			y = packets[i + 1],
			z = packets[i + 2];
		packets[i] = x * cos + z * sin;
		packets[i + 1] = y * up - (z * cos - x * sin) * depth;
		// The additive pass has no depth writes. Flatten after projection to
		// keep even extreme aspect ratios inside the preview's depth range.
		packets[i + 2] = 0;
	}
}

function visitSamples(
	runtime: Runtime,
	sheet: SpriteSheetMetadata,
	visit: (packets: Float32Array, direction: number, index: number) => void,
) {
	// A fixed elevation keeps horizontal ribbons visible in profile views.
	const pitch = sheet.directions === 1 ? 0 : Math.PI / 9;
	for (let direction = 0; direction < sheet.directions; direction++) {
		const yaw = (direction * 2 * Math.PI) / sheet.directions;
		for (let index = 0; index < sheet.frameCount; index++) {
			runtime.seek(sheet.startTime + index / sheet.fps);
			const packets = runtime.getRenderPackets().slice();
			project(packets, yaw, pitch);
			visit(packets, direction, index);
		}
	}
}

function capture(runtime: Runtime, sheet: SpriteSheetMetadata) {
	const { frameWidth: w, frameHeight: h } = sheet;
	let extentX = 0,
		extentY = 0;
	visitSamples(runtime, sheet, (packets) => {
		for (let i = 0; i < packets.length; i += 10) {
			// Preview reserves a full particle diameter on each side for glow.
			const glow = packets[i + 8] === 0 ? packets[i + 3] : 0;
			extentX = Math.max(extentX, Math.abs(packets[i]) + glow);
			extentY = Math.max(extentY, Math.abs(packets[i + 1]) + glow);
		}
	});
	const pixelsPerUnit = Math.min((w / 2 - 2) / extentX, (h / 2 - 2) / extentY);
	if (!Number.isFinite(pixelsPerUnit)) throw Error("No finite frame bounds");
	// Match the detached Preview's orthographic projection across both axes.
	const scale = pixelsPerUnit * Math.max(6 / w, 5 / h);
	const atlas = new Atlas(sheet);
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	const preview = new Preview(canvas);
	const gl = canvas.getContext("webgl2");
	try {
		if (!gl || gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h)
			throw Error("WebGL2 frame resolution unavailable");
		visitSamples(runtime, sheet, (packets, direction, index) => {
			for (let i = 0; i < packets.length; i += 10) {
				packets[i] *= scale;
				packets[i + 1] *= scale;
				if (packets[i + 8] === 0) packets[i + 3] *= scale;
			}
			preview.render(packets);
			atlas.append(gl, direction, index);
		});
		return atlas;
	} finally {
		preview.dispose();
		gl?.getExtension("WEBGL_lose_context")?.loseContext();
	}
}

/**
 * Bake direction-major frames, packed left-to-right then top-to-bottom.
 * Requires a browser with WebGL2. Creates and disposes its own runtime and renderer.
 * @returns The PNG Blob and its metadata.
 * @throws RangeError for invalid options.
 * @throws Error if frames are blank, touch a frame edge or cannot be captured.
 * @throws A string if Rust rejects the effect.
 */
export async function exportSpriteSheet(
	effect: Effect,
	options: SpriteSheetOptions,
) {
	const metadata = layout(effect.id, effect.seed, options);
	const json = JSON.stringify(effect);
	const runtime = await createRuntime();
	let atlas: Atlas;
	try {
		const def = runtime.compileEffect(runtime.loadEffect(json));
		runtime.spawnEffect(def, [0, 0, 0], metadata.seed);
		runtime.releaseEffect(def);
		atlas = capture(runtime, metadata);
	} finally {
		runtime.disposeRuntime();
	}
	return { png: await atlas.encode(), metadata };
}
