import { createRuntime, presets } from "@genavfx/core";
import { PixiAdapter } from "@genavfx/pixi";
import { Application } from "pixi.js";

// 1. An ordinary PixiJS application. The adapter's shader is GLSL, so ask for WebGL.
const app = new Application();
await app.init({
	canvas: document.querySelector("canvas") as HTMLCanvasElement,
	preference: "webgl",
	resizeTo: window,
	resolution: devicePixelRatio,
	autoDensity: true,
	antialias: true,
});

// 2. The runtime simulates effects in WebAssembly. It never draws anything.
const runtime = await createRuntime();

// 3. The adapter turns simulation output into one mesh on the stage.
const adapter = new PixiAdapter();
app.stage.addChild(adapter.object);

// 4. Compile a preset into a definition, then spawn an instance at the origin.
// Instances keep what they need, so the definition can be released right away.
const preset = presets.find(({ name }) => name === "Ember Arc");
if (!preset) throw Error("Ember Arc preset missing");
const definition = runtime.compileEffect(preset);
const effect = runtime.spawnEffect(definition, [0, 0, 0]);
runtime.releaseEffect(definition);

// 5. Every frame: advance the simulation, then upload its packets.
// PixiJS renders the stage itself after the ticker callbacks have run.
app.ticker.add((ticker) => {
	runtime.updateRuntime(ticker.deltaMS / 1000);
	// Packets are a view into Wasm memory. Use them before calling the runtime again.
	// There is no camera: the adapter centers the origin and fits 6 x 5 world units
	// into the given size. `screen` is in stage pixels, without the resolution.
	const { width, height } = app.screen;
	adapter.update(runtime.getRenderPackets(), width, height);
});

// 6. Stop the loop first, then free Wasm and GPU resources.
addEventListener("pagehide", () => {
	app.stop();
	runtime.destroyEffect(effect);
	runtime.disposeRuntime();
	adapter.dispose();
	app.destroy();
});
