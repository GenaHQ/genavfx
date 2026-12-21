import { expect, test } from "bun:test";
import { createRuntime, presets } from "../../packages/core/src";

const bytes = await Bun.file(
	"packages/core/src/generated/genavfx_wasm_bg.wasm",
).arrayBuffer();

test("Auto smooths frame spikes, steps down under load and recovers slowly", async () => {
	const r = await createRuntime(bytes);
	r.configure({ quality: "Auto" });
	const def = r.compileEffect(presets[0]);
	r.spawnEffect(def);
	function play(n: number, ms: number) {
		for (let i = 0; i < n; i++) r.recordFrame(ms);
		r.updateRuntime(0);
		return r.getPerformance();
	}
	play(30, 16);
	play(1, 40);
	expect(play(15, 16).quality).toBe("Ultra");
	expect(play(25, 30).quality).toBe("High");
	expect(play(1, 30).particles).toBe(450);
	expect(play(100, 16).quality).toBe("High");
	expect(play(200, 16).quality).toBe("Ultra");
	r.configure({ quality: "Medium" });
	expect(play(200, 40).particles).toBe(270);
	expect(() => r.configure({ targetFPS: 0 })).toThrow();
	expect(() => r.recordFrame(-2)).toThrow();
	r.disposeRuntime();
});

test("visibility, priority budgets and slot reuse are independent of playback time", async () => {
	const r = await createRuntime(bytes);
	const d = r.compileEffect(presets[0]);
	const id = r.spawnEffect(d, [100, 0, 0]);
	const visible = r.spawnEffect(d);
	const view = {
		matrix: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
		x: 0,
		y: 0,
		z: 0,
		height: 600,
	};
	r.setView(view);
	r.updateRuntime(1);
	expect(r.getPerformance()).toMatchObject({
		active: 1,
		culled: 1,
		particles: 600,
	});
	r.setView({ ...view, height: 10 });
	r.updateRuntime(0);
	expect(r.getPerformance()).toMatchObject({ reduced: 1, particles: 120 });
	r.setView({ ...view, z: 45 });
	r.updateRuntime(0);
	expect(r.getPerformance().particles).toBe(270);
	r.setView();
	r.updateRuntime(0);
	const data = r.getRenderPackets().slice();
	r.seek(1);
	expect(r.getRenderPackets().every((x, i) => x === data[i])).toBe(true);
	r.setPriority(visible, 1);
	r.configure({ maxActiveEffects: 1, maxParticles: 20 });
	expect(() => r.setPriority(id, 2)).toThrow();
	r.updateRuntime(0);
	expect(r.getPerformance()).toMatchObject({
		particles: 20,
		active: 1,
		skipped: 1,
	});
	expect(Math.abs(r.getRenderPackets()[0])).toBeLessThan(7);
	r.configure({ maxDrawCalls: 1 });
	r.updateRuntime(0);
	expect(r.getPerformance().particles).toBe(0);
	expect(r.getRenderPackets().length).toBeGreaterThan(0);
	r.destroyEffect(id);
	const replacement = r.spawnEffect(d);
	expect(replacement).not.toBe(id);
	expect(() => r.stopEffect(id)).toThrow();
	expect(r.getPerformance().reused).toBe(1);
	r.disposeRuntime();
});
