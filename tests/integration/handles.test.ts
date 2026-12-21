import { expect, test } from "bun:test";
import { createRuntime, presets } from "../../packages/core/src";

test("invalid handles cannot alias a live instance", async () => {
	const runtime = await createRuntime(
		await Bun.file(
			"packages/core/src/generated/genavfx_wasm_bg.wasm",
		).arrayBuffer(),
	);
	const def = runtime.compileEffect(presets[0]);
	const id = runtime.spawnEffect(def);
	for (const bad of [id + 0.5, id + 2 ** 32, NaN, -1, 0]) {
		expect(() => runtime.destroyEffect(bad)).toThrow();
	}
	expect(runtime.getStatistics().instances).toBe(1);
	runtime.disposeRuntime();
	expect(() => runtime.updateRuntime(0)).toThrow("disposed");
});
