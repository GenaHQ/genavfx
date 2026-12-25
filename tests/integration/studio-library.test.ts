import { afterAll, beforeAll, expect, test } from "bun:test";
import {
	exported,
	isParticles,
	library,
	type ParticleItem,
	readEffect,
	summons,
} from "../../apps/studio/src/library-effects";
import { ParticlePlayer } from "../../apps/studio/src/particle-player";
import { ultimateSkills } from "../../packages/combat/src/combo";
import {
	createParticleStage,
	createRuntime,
	type ParticleStage,
	particlePresets,
	presets,
	type Runtime,
} from "../../packages/core/src";

let runtime: Runtime;
let stage: ParticleStage;
beforeAll(async () => {
	const wasm = await Bun.file(
		"packages/core/src/generated/genavfx_wasm_bg.wasm",
	).arrayBuffer();
	runtime = await createRuntime(wasm);
	stage = await createParticleStage(wasm);
});
afterAll(() => {
	stage.dispose();
	runtime.disposeRuntime();
});

const particles = library.filter(isParticles);
const find = (id: string) => particles.find((e) => e.id === id) as ParticleItem;

test("the library holds every bundled effect once", () => {
	expect(library.length).toBe(
		presets.length + Object.keys(particlePresets).length + summons.length,
	);
	expect(new Set(library.map((e) => e.id)).size).toBe(library.length);
	expect(new Set(library.map((e) => e.name)).size).toBe(library.length);
});

test("the library starts with the sculpted ultimates", () => {
	expect(library.slice(0, summons.length)).toEqual(summons);
	expect(library[summons.length]).toEqual(presets[0]);
});

test("the sculpted ultimates point at their skills", () => {
	expect(summons.map((e) => e.name)).toEqual(ultimateSkills.slice(14));
	for (const { name, ultimate } of summons)
		expect(ultimateSkills[ultimate] as string).toBe(name);
});

test("a draft of a sculpted ultimate keeps its loop and nothing else", () => {
	const draft = { ...summons[2], loop: true };
	expect(readEffect(JSON.stringify(draft), runtime, stage)).toEqual(draft);
	const edited = JSON.stringify({ ...draft, name: "Other", duration: 99 });
	expect(readEffect(edited, runtime, stage)).toEqual(draft);
	expect(() =>
		readEffect(JSON.stringify({ ultimate: 3 }), runtime, stage),
	).toThrow();
});

test("every one-shot particle effect is over at the end of its timeline", () => {
	const player = new ParticlePlayer(stage);
	for (const item of particles) {
		player.select(item);
		player.seek(item.duration * 0.5);
		const { particles: alive } = player.getStatistics();
		if (!item.loop) {
			player.seek(item.duration + 0.1);
			expect([item.id, player.getStatistics().particles]).toEqual([item.id, 0]);
		} else expect([item.id, alive > 0]).toEqual([item.id, true]);
	}
	player.dispose();
});

test("the same seed and moment give the same particles", () => {
	const player = new ParticlePlayer(stage);
	const at = (seed: number, time: number) => {
		player.select({ ...find("energy-burst"), seed });
		player.seek(time);
		return stage.packets().join();
	};
	const first = at(7, 0.2);
	expect(first.length).toBeGreaterThan(100);
	expect(at(7, 0.4)).not.toBe(first);
	expect(at(7, 0.2)).toBe(first);
	expect(at(8, 0.2)).not.toBe(first);
	player.dispose();
});

test("a second instance doubles the effects and clearing removes them", () => {
	const player = new ParticlePlayer(stage);
	player.select(find("cartoon-star"), true);
	player.seek(0.1);
	expect(player.getStatistics().effects).toBe(2);
	player.select();
	expect(player.getStatistics()).toMatchObject({ effects: 0, particles: 0 });
	expect(stage.packets().length).toBe(0);
	player.dispose();
});

test("exports of both kinds can be read again", () => {
	for (const effect of [presets[0], find("ink-splash")]) {
		const [name, json] = exported(effect);
		expect(name).toBe(
			`${effect.id}.${isParticles(effect) ? "particles" : "genavfx"}.json`,
		);
		expect(readEffect(json, runtime, stage)).toEqual(effect);
	}
});

test("a draft of a particle effect keeps its seed", () => {
	const draft = { ...find("portal"), seed: 42 };
	expect(readEffect(JSON.stringify(draft), runtime, stage)).toEqual(draft);
});

test("invalid documents are refused", () => {
	const { particles: document } = find("portal");
	const broken = { ...document, emitters: [{ sprite: "nothing" }] };
	for (const text of ["{}", "no json", JSON.stringify(broken)])
		expect(() => readEffect(text, runtime, stage)).toThrow();
});
