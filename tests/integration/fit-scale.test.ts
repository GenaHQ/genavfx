import { afterAll, expect, test } from "bun:test";
import {
	createParticleStage,
	fitScale,
	particlePresets,
} from "../../packages/core/src";

const stage = await createParticleStage(
	await Bun.file(
		"packages/core/src/generated/genavfx_wasm_bg.wasm",
	).arrayBuffer(),
);
afterAll(() => stage.dispose());

/** Centers and sizes of all particles after a while, for an effect that moves along X. No step ends on a whole particle. */
function picture(id: string, scale: number) {
	stage.clear();
	const effect = stage.play(id, { scale, seed: 5 });
	for (let i = 1; i <= 24; i++) {
		effect.place([i * 0.0473 * scale, 0, 0]);
		stage.update(1 / 60);
	}
	const values: number[] = [];
	const packets = stage.packets();
	for (let i = 0; i < packets.length; i += 16)
		values.push(...packets.subarray(i, i + 4));
	return values;
}

test("a fitted preset looks the same in a small world", () => {
	for (const id of ["confetti", "water-splash", "surface-wake"] as const) {
		const large = picture(id, 1);
		stage.define(fitScale(particlePresets[id], 0.1));
		const small = picture(id, 0.1);
		stage.define(particlePresets[id]);
		const unfitted = picture(id, 0.1);
		expect(large.length).toBeGreaterThan(0);
		expect(small.length).toBe(large.length);
		for (const [i, value] of small.entries())
			expect(value * 10).toBeCloseTo(large[i], 1);
		const off = unfitted.some(
			(value, i) => Math.abs(value * 10 - (large[i] ?? 0)) > 0.1,
		);
		expect(off || unfitted.length !== large.length).toBe(true);
	}
});

test("fitting copies the document and checks the scale", () => {
	const before = structuredClone(particlePresets.confetti);
	const copy = fitScale(particlePresets.confetti, 0.5);
	expect(particlePresets.confetti).toEqual(before);
	expect(copy.emitters[0].turbulence?.strength).toBe(2.5);
	expect(copy.emitters[0].gravity).toBeCloseTo(0.21, 9);
	expect(
		fitScale(particlePresets["surface-wake"], 0.01).emitters[1].perMeter,
	).toBe(200);
	for (const scale of [0, -1, Number.NaN, Number.POSITIVE_INFINITY])
		expect(() => fitScale(before, scale)).toThrow(RangeError);
});
