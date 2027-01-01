import { afterAll, expect, test } from "bun:test";
import Ajv from "ajv";
import {
	createParticleStage,
	type ParticleDocument,
	particlePresets,
	particleSprites,
} from "../../packages/core/src";
import schema from "../../packages/schema/particles.schema.json";
import { ParticleView } from "../../packages/three/src/particles";

const stage = await createParticleStage(
	await Bun.file(
		"packages/core/src/generated/genavfx_wasm_bg.wasm",
	).arrayBuffer(),
);
afterAll(() => stage.dispose());
const validate = new Ajv().compile(schema);
const base = particlePresets["landing-dust"];
const run = (seconds: number) => {
	const ended: number[] = [];
	for (let t = 0; t < seconds; t += 1 / 60) ended.push(...stage.update(1 / 60));
	return ended;
};

test("bundled documents pass the schema, play and draw", () => {
	const view = new ParticleView();
	for (const [name, document] of Object.entries(particlePresets)) {
		expect(validate(document)).toBe(true);
		expect(document.id).toBe(name);
		stage.clear();
		const effect = stage.play(document);
		let most = 0;
		for (let i = 0; i < 60; i++) {
			effect.place([i * 0.05, 0, 0]);
			stage.update(1 / 60);
			const packets = stage.packets();
			expect(packets.length % 16).toBe(0);
			expect(packets.every(Number.isFinite)).toBe(true);
			view.update(stage);
			most = Math.max(most, packets.length / 16);
		}
		expect(most).toBeGreaterThan(0);
	}
	view.dispose();
});

test("the schema and Rust reject the same documents", () => {
	const emitter = base.emitters[0];
	for (const change of [
		{ sprite: "cube" },
		{ burst: 2001 },
		{ burst: 1.5 },
		{ lifetime: [0, 1] },
		{ additive: 2 },
		{ offset: [0, 101, 0] },
		{ offset: [0, 1] },
		{ colors: [] },
		{ colors: ["red"] },
		{ sizeCurve: [] },
		{ volume: { kind: "cone", radius: 1 } },
		{ volume: { kind: "point", radius: 1 } },
		{ script: "x" },
	]) {
		const document = {
			...base,
			emitters: [{ ...emitter, ...change }],
		} as ParticleDocument;
		expect(validate(document)).toBe(false);
		expect(() => stage.define(document)).toThrow();
	}
});

test("effects end by themselves, loops end when stopped", () => {
	stage.clear();
	stage.update(0);
	const burst = stage.play("landing-dust");
	const loop = stage.play("sparkle");
	expect(run(3)).toEqual([burst.id]);
	expect([burst.playing, loop.playing]).toEqual([false, true]);
	loop.stop();
	expect(run(3)).toEqual([loop.id]);
	// Handles of finished effects are inert.
	burst.place([1, 2, 3]);
	burst.stop();
	burst.kill();
	expect(stage.getStatistics()).toMatchObject({ effects: 0, particles: 0 });
});

test("options set the surface, palette and seed", () => {
	const document: ParticleDocument = {
		...base,
		id: "probe",
		emitters: [
			{
				sprite: "disc",
				facing: "camera",
				space: "world",
				volume: { kind: "point" },
				burst: 1,
				lifetime: [1, 1],
				size: [1, 1],
				lift: [2, 2],
				colors: ["#000000"],
			},
		],
	};
	for (const normal of [
		[1, 0, 0],
		[0, -1, 0],
		[0, 0, 3],
	] as const) {
		stage.clear();
		stage.play(document, { normal, colors: ["#ff0000"] });
		stage.update(0);
		stage.update(0.5);
		const packet = stage.packets().slice(0, 16);
		const length = Math.hypot(...normal);
		for (const axis of [0, 1, 2])
			expect(packet[axis]).toBeCloseTo(normal[axis] / length, 2);
		expect([...packet.slice(8, 11)]).toEqual([1, 0, 0]);
	}
	const sample = (seed?: number) => {
		stage.clear();
		stage.play("landing-dust", { seed });
		stage.update(0.1);
		return [...stage.packets()];
	};
	expect(sample(5)).toEqual(sample(5));
	expect(sample()).not.toEqual(sample());
	expect(() => stage.play("landing-dust", { normal: [0, 0, 0] })).toThrow();
	expect(() => stage.play("landing-dust", { colors: ["red"] })).toThrow();
	expect(() => stage.play("missing")).toThrow("missing");
});

test("a time scale of zero pauses", () => {
	stage.clear();
	stage.play("confetti", { seed: 1 });
	run(0.2);
	const before = [...stage.packets()];
	stage.timeScale = 0;
	run(0.5);
	expect([...stage.packets()]).toEqual(before);
	stage.timeScale = 1;
});

test("trails upload as separate strips and solid chunks as instances", () => {
	stage.clear();
	const view = new ParticleView();
	const trail = stage.trail({ spacing: 0.05, lifetime: 1 });
	for (let i = 0; i < 12; i++) {
		if (i === 6) trail.cut();
		trail.extend([i * 0.1, i < 6 ? 0 : 5, 0]);
		stage.update(1 / 60);
	}
	const debris = stage.play("debris-burst", { seed: 2 });
	stage.update(1 / 60);
	const strips = stage.strips();
	expect(strips.length).toBe(2);
	const packets = stage.packets();
	const solids = Array.from(
		{ length: packets.length / 16 },
		(_, i) => packets[i * 16 + 12] % 16,
	).filter((sprite) => particleSprites[sprite] === "chunk").length;
	expect(solids).toBe(14);
	view.update(stage);
	const [chunks, ribbon] = view.object.children as unknown as {
		count: number;
		geometry: { drawRange: { count: number } };
	}[];
	expect(chunks.count).toBe(solids);
	// Two triangles between consecutive pairs, none across the cut.
	expect(ribbon.geometry.drawRange.count).toBe(
		strips.reduce((sum, count) => sum + (count / 2 - 1) * 6, 0),
	);
	debris.kill();
	trail.release();
	run(2);
	expect(stage.getStatistics()).toMatchObject({ particles: 0, trails: 0 });
	view.dispose();
});

test("a gravity center pulls from every side until a direction returns", () => {
	const document: ParticleDocument = {
		schemaVersion: "1.0",
		id: "falling",
		name: "Falling",
		category: "test",
		emitters: [
			{
				sprite: "disc",
				facing: "camera",
				space: "world",
				volume: { kind: "point" },
				burst: 1,
				lifetime: [5, 5],
				size: [1, 1],
				gravity: 1,
				colors: ["#ffffff"],
			},
		],
	};
	for (const side of [
		[0, 5, 0],
		[0, -5, 0],
		[3, 0, 4],
	] as const) {
		stage.clear();
		stage.setGravityCenter([0, 0, 0], 4);
		stage.play(document, { position: side });
		run(1);
		expect(Math.hypot(...stage.packets().slice(0, 3))).toBeCloseTo(3, 0);
	}
	stage.clear();
	stage.setGravity([0, -9.81, 0]);
	stage.play(document, { position: [0, -5, 0] });
	run(1);
	expect(stage.packets()[1]).toBeLessThan(-9);
	expect(() => stage.setGravityCenter([Number.NaN, 0, 0])).toThrow();
	stage.clear();
});
