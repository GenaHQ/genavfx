import { createRuntime, presets } from "@genavfx/core";
import { ThreeAdapter } from "@genavfx/three";
import { PerspectiveCamera, Scene, WebGLRenderer } from "three";

// 1. An ordinary Three.js setup. GenaVFX does not need to own any of it.
const canvas = document.querySelector("canvas") as HTMLCanvasElement;
const renderer = new WebGLRenderer({ canvas, antialias: true });
const scene = new Scene();
const camera = new PerspectiveCamera(45, 1, 0.1, 100);
camera.position.z = 8;

function resize() {
	renderer.setPixelRatio(devicePixelRatio);
	renderer.setSize(innerWidth, innerHeight, false);
	camera.aspect = innerWidth / innerHeight;
	camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

// 2. The runtime simulates effects in WebAssembly. It never draws anything.
const runtime = await createRuntime();

// 3. The adapter turns simulation output into meshes under one scene object.
const adapter = new ThreeAdapter();
scene.add(adapter.object);

// 4. Compile a preset into a definition, then spawn an instance at the origin.
// Instances keep what they need, so the definition can be released right away.
const preset = presets.find(({ name }) => name === "Ember Arc");
if (!preset) throw Error("Ember Arc preset missing");
const definition = runtime.compileEffect(preset);
const effect = runtime.spawnEffect(definition, [0, 0, 0]);
runtime.releaseEffect(definition);

// 5. Every frame: advance the simulation, upload its packets, render the scene.
let previous = performance.now();
renderer.setAnimationLoop((now) => {
	// Seconds, never negative: the first frame can be stamped before `previous`.
	const dt = Math.max(0, now - previous) / 1000;
	previous = now;
	runtime.updateRuntime(dt);
	// Packets are a view into Wasm memory. Use them before calling the runtime again.
	adapter.update(runtime.getRenderPackets());
	renderer.render(scene, camera);
});

// 6. Stop the loop first, then free Wasm and GPU resources.
addEventListener("pagehide", () => {
	renderer.setAnimationLoop(null);
	runtime.destroyEffect(effect);
	runtime.disposeRuntime();
	adapter.dispose();
	renderer.dispose();
});
