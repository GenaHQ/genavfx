import { expect, test } from "bun:test";
import Ajv from "ajv";
import { createRuntime, presets } from "../../packages/core/src";
import schema from "../../packages/schema/effect.schema.json";

const bytes = await Bun.file(
	"packages/core/src/generated/genavfx_wasm_bg.wasm",
).arrayBuffer();
const r = await createRuntime(bytes);
test("schema and Rust agree on all authored documents", () => {
	const check = new Ajv().compile(schema);
	for (const e of presets) {
		expect(check(e)).toBe(true);
		expect(r.loadEffect(JSON.stringify(e))).toEqual(e);
		for (const change of [
			{ duration: 0 },
			{ schemaVersion: "2.0" },
			{ color: "red" },
			{ seed: -1 },
			{ emission: 2001 },
			{ script: "alert()" },
		]) {
			const invalid = { ...e, ...change };
			expect(check(invalid)).toBe(false);
			expect(() => r.loadEffect(JSON.stringify(invalid))).toThrow();
		}
	}
});
test("instances own seeds, transforms and lifetime", () => {
	const d = r.compileEffect(presets[0]);
	const a = r.spawnEffect(d),
		b = r.spawnEffect(d, [2, 0, 0], 99);
	r.seek(1);
	const data = r.getRenderPackets().slice();
	const half = data.length / 2;
	expect(data[half] - data[0]).toBeCloseTo(2);
	r.stopEffect(b);
	r.updateRuntime(0);
	expect(r.getRenderPackets().length).toBe(half);
	r.restartEffect(b);
	r.seek(1);
	expect(r.getRenderPackets().every((v, i) => v === data[i])).toBe(true);
	r.setParameter(a, "emission", 10);
	r.updateRuntime(0);
	expect(r.getStatistics().particles).toBe(610);
	r.destroyEffect(a);
	r.destroyEffect(b);
	const c = r.spawnEffect(d, [0, 0, 0], 99);
	r.seek(1);
	expect(r.getRenderPackets().some((v, i) => v !== data[i])).toBe(true);
	r.destroyEffect(c);
	r.releaseEffect(d);
});
test("borrow after growth, bound repeated allocations", async () => {
	const runtime = await createRuntime();
	const def = runtime.compileEffect(presets[1]);
	function cycle() {
		const ids = Array.from({ length: 32 }, () => runtime.spawnEffect(def));
		runtime.updateRuntime(0.1);
		const view = runtime.getRenderPackets();
		expect(view.length).toBeGreaterThan(32 * 600 * 10);
		for (const id of ids) runtime.destroyEffect(id);
		return view.buffer.byteLength;
	}
	cycle();
	const limit = cycle();
	for (let i = 0; i < 20; i++) expect(cycle()).toBe(limit);
	runtime.updateRuntime(0);
	expect(runtime.getStatistics()).toEqual({ instances: 0, particles: 0 });
	runtime.disposeRuntime();
	runtime.disposeRuntime();
});
