import { createRuntime, presets } from "../../packages/core/src";

const r = await createRuntime(
	await Bun.file(
		"packages/core/src/generated/genavfx_wasm_bg.wasm",
	).arrayBuffer(),
);
const def = r.compileEffect(presets[0]);
r.spawnEffect(def);
function measure(label: string, n: number, run: () => void) {
	for (let i = 0; i < 100; i++) run();
	const start = performance.now();
	for (let i = 0; i < n; i++) run();
	console.log(
		label,
		(((performance.now() - start) * 1000) / n).toFixed(3),
		"µs per call",
		n,
		"calls",
	);
}
measure("Ember Arc update", 2000, () => r.updateRuntime(1 / 60));
measure("Packet view", 100000, () => r.getRenderPackets());
console.log(r.getStatistics(), r.getRenderPackets().byteLength);
r.disposeRuntime();
