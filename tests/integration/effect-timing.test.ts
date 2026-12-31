import { afterAll, beforeEach, expect, test } from "bun:test";
import Ajv from "ajv";
import {
	createParticleStage,
	desktopEffects,
	EffectBudget,
	EffectSequence,
	effectLevels,
	IntensityCurve,
	mobileEffects,
	type ParticleDocument,
	type ParticleEmitter,
	particleSprites,
	SequencePlayer,
} from "../../packages/core/src";
import schema from "../../packages/schema/particles.schema.json";

const wasm = await Bun.file(
	"packages/core/src/generated/genavfx_wasm_bg.wasm",
).arrayBuffer();
const stage = await createParticleStage(wasm);
afterAll(() => stage.dispose());
beforeEach(() => {
	stage.clear();
	stage.update(0);
	stage.setBudget(1);
});
const probe = (
	id: string,
	change: Partial<ParticleEmitter> = {},
): ParticleDocument => ({
	schemaVersion: "1.0",
	id,
	name: "Probe",
	category: "test",
	emitters: [
		{
			sprite: "disc",
			facing: "camera",
			space: "world",
			volume: { kind: "point" },
			burst: 1,
			lifetime: [10, 10],
			size: [1, 1],
			colors: ["#ffffff"],
			...change,
		},
	],
});
const particle = (index = 0) => [
	...stage.packets().slice(index * 16, index * 16 + 16),
];

test("the cloud is a new last sprite, and the others keep their numbers", () => {
	expect(particleSprites.slice(0, 12)).toEqual([
		"puff",
		"disc",
		"sparkle",
		"star",
		"ring",
		"square",
		"streak",
		"arc",
		"glow",
		"chunk",
		"heart",
		"paw",
	]);
	const validate = new Ajv().compile(schema);
	particleSprites.forEach((sprite, index) => {
		const document = probe(`sprite-${sprite}`, { sprite, facing: "tumble" });
		expect(validate(document)).toBe(true);
		stage.clear();
		stage.play(document);
		stage.update(1 / 60);
		// Sprite and facing share one number of the packet.
		expect(particle()[12]).toBe(index + 3 * 16);
	});
	expect(particleSprites[12]).toBe("cloud");
});

test("an intensity curve goes from key to key and rests at its ends", () => {
	const curve = new IntensityCurve([
		[0.5, 1],
		[1, 3, "hold"],
		[2, 0, "smooth"],
		[3, 1, "in"],
		[4, 0],
	]);
	expect(curve.duration).toBe(4);
	expect([0, 0.5, 0.75, 1, 1.99].map((t) => curve.at(t))).toEqual([
		1, 1, 2, 3, 3,
	]);
	expect(curve.at(2.5)).toBeCloseTo(0.5);
	expect(curve.at(2.25)).toBeCloseTo(0.15625);
	expect(curve.at(3.5)).toBeCloseTo(0.75);
	expect(curve.at(99)).toBe(0);
	expect(curve.at(Number.NaN)).toBe(1);
});

test("an intensity curve can beat and refuses bad keys", () => {
	const beat = new IntensityCurve(
		[
			[0, 1, "out"],
			[0.5, 0],
			[1, 0],
		],
		{ loop: true },
	);
	expect(beat.at(7.25)).toBeCloseTo(beat.at(0.25));
	expect(beat.at(-0.75)).toBeCloseTo(0.25);
	expect(beat.at(3)).toBe(1);
	expect(() => new IntensityCurve([])).toThrow(RangeError);
	expect(
		() =>
			new IntensityCurve([
				[1, 0],
				[1, 1],
			]),
	).toThrow(RangeError);
	expect(() => new IntensityCurve([[0, Number.NaN]])).toThrow(RangeError);
	expect(() => new IntensityCurve([[0, 1]], { loop: true })).toThrow(
		RangeError,
	);
	expect(() => new IntensityCurve([[0, 1, "bounce" as never]])).toThrow(
		RangeError,
	);
});

test("a sequence runs its steps in order of time, however long a frame is", () => {
	const log: string[] = [];
	const sequence = new EffectSequence<string>([
		{ at: 0.3, run: (who, late) => log.push(`c ${who} ${late.toFixed(2)}`) },
		{ at: 0, run: (who) => log.push(`a ${who}`) },
		{ at: 0.1, run: (_, late) => log.push(`b ${late.toFixed(2)}`) },
	]);
	expect(sequence.duration).toBeCloseTo(0.3);
	const player = new SequencePlayer();
	const run = player.play(sequence, {
		context: "x",
		done: (_, canceled) => log.push(`done ${canceled}`),
	});
	expect(log).toEqual(["a x"]);
	player.update(0);
	expect(log).toHaveLength(1);
	player.update(0.5);
	expect(log).toEqual(["a x", "b 0.40", "c x 0.20", "done false"]);
	expect(run.running).toBe(false);
	expect(player.running).toBe(0);
	expect(() => player.update(-1)).toThrow(RangeError);
	expect(() => new EffectSequence([{ at: -1 }])).toThrow(RangeError);
});

test("a lasting step reports its share and ends with 1", () => {
	const shares: number[] = [];
	const player = new SequencePlayer();
	player.play(
		new EffectSequence([
			{ at: 0.2, lasts: 0.4, during: (_, share) => shares.push(share) },
		]),
		{ context: undefined },
	);
	for (let i = 0; i < 9; i++) player.update(0.1);
	expect(shares.map((share) => +share.toFixed(2))).toEqual([
		0, 0.25, 0.5, 0.75, 1,
	]);
	expect(player.running).toBe(0);
});

test("a run can be canceled from outside and by its own steps", () => {
	const log: string[] = [];
	const player = new SequencePlayer();
	const sequence = new EffectSequence([
		{ at: 0.1, run: () => log.push("first") },
		{ at: 0.2, run: () => run.cancel() },
		{ at: 0.2, run: () => log.push("never") },
	]);
	const done = (_: undefined, canceled: boolean) => log.push(`${canceled}`);
	const run = player.play(sequence, { context: undefined, done });
	const other = player.play(sequence, { context: undefined, done });
	other.cancel();
	other.cancel();
	player.update(1);
	expect(log).toEqual(["true", "first", "true"]);
	player.play(sequence, { context: undefined, done });
	player.clear();
	expect(player.running).toBe(0);
	expect(log).toHaveLength(4);
});

test("a sequence plays effects at the place, scale and colors of its run", () => {
	const small = probe("small");
	const large = probe("large", { size: [2, 2] });
	stage.define(small);
	stage.define(large);
	const player = new SequencePlayer(stage);
	const run = player.play(
		new EffectSequence([
			{ at: 0, effect: "small", offset: [0, 1, 0] },
			{ at: 0.1, effect: "large", with: { scale: 0.5, colors: ["#0000ff"] } },
		]),
		{ context: undefined, position: [5, 0, 0], scale: 2, colors: ["#ff0000"] },
	);
	stage.update(0);
	expect(particle().slice(0, 4)).toEqual([5, 2, 0, 2]);
	expect(particle().slice(8, 11)).toEqual([1, 0, 0]);
	run.place([9, 0, 0]);
	player.update(0.1);
	stage.update(0);
	expect(particle(1).slice(0, 4)).toEqual([9, 0, 0, 2]);
	expect(particle(1).slice(8, 11)).toEqual([0, 0, 1]);
	expect(() =>
		new SequencePlayer().play(
			new EffectSequence([{ at: 0, effect: "small" }]),
			{ context: undefined },
		),
	).toThrow();
});

test("a budget thins by distance and load, and never drops what is essential", () => {
	const budget = new EffectBudget({ level: "medium" });
	const { near, far, maxParticles } = desktopEffects.medium;
	expect(budget.shareOf("normal", near)).toBe(1);
	expect(budget.shareOf("normal", (near + far) / 2)).toBeCloseTo(0.5);
	expect(budget.shareOf("normal", far)).toBe(0);
	expect(budget.shareOf("important", near * 2)).toBe(1);
	expect(budget.shareOf("important", far * 2)).toBe(0);
	expect(budget.shareOf("ambient", near)).toBeLessThan(1);
	budget.observe(maxParticles * 0.6);
	expect(budget.shareOf("important")).toBe(1);
	expect(budget.shareOf("normal")).toBeCloseTo(0.4 / 0.45);
	expect(budget.shareOf("ambient")).toBeCloseTo(0.4 / 0.7);
	budget.observe(maxParticles * 2);
	for (const priority of ["important", "normal", "ambient"] as const)
		expect(budget.shareOf(priority)).toBe(0);
	expect(budget.shareOf("essential", 1e6)).toBe(1);
});

test("an adaptive budget follows the frame time up to its level", () => {
	const budget = new EffectBudget({
		level: "medium",
		adaptive: true,
		levels: mobileEffects,
	});
	const feed = (ms: number, frames: number) => {
		let changes = 0;
		for (let i = 0; i < frames; i++) if (budget.record(ms)) changes++;
		return changes;
	};
	expect(feed(16, 600)).toBe(0);
	expect(budget.level).toBe("medium");
	expect(feed(40, 60)).toBe(1);
	expect(budget.level).toBe("low");
	expect(budget.limits).toBe(mobileEffects.low);
	feed(8, 3000);
	expect(budget.level).toBe("medium");
	budget.setLevel("ultra");
	expect(budget.level).toBe("ultra");
	const fixed = new EffectBudget({ level: "high" });
	for (let i = 0; i < 300; i++) expect(fixed.record(80)).toBe(false);
	expect(fixed.level).toBe("high");
	expect(fixed.frameMs).toBeCloseTo(80, 0);
	expect(() => fixed.setLevel("best" as never)).toThrow(RangeError);
	expect(() => new EffectBudget({ targetFPS: 0 })).toThrow(RangeError);
});

test("the levels of both presets rise, and phones get less", () => {
	for (const levels of [desktopEffects, mobileEffects])
		for (let i = 1; i < effectLevels.length; i++)
			for (const key of ["density", "maxParticles", "near", "far"] as const)
				expect(levels[effectLevels[i]][key]).toBeGreaterThanOrEqual(
					levels[effectLevels[i - 1]][key],
				);
	for (const level of effectLevels)
		expect(mobileEffects[level].maxParticles).toBeLessThan(
			desktopEffects[level].maxParticles,
		);
});

test("a budget limits a stage and lets essential effects through", () => {
	const many = probe("many", { burst: 100 });
	stage.define(many);
	const levels = {
		...desktopEffects,
		low: { density: 0.5, maxParticles: 40, near: 10, far: 20 },
	};
	const budget = new EffectBudget({ level: "low", levels });
	budget.apply(stage);
	expect(budget.play(stage, "many", "normal", {}, 30)).toBeNull();
	expect(budget.play(stage, "many", "normal", {}, 15)).not.toBeNull();
	stage.update(0);
	expect(stage.getStatistics().particles).toBe(25);
	budget.play(stage, "many", "important");
	stage.update(0);
	expect(stage.getStatistics().particles).toBe(40);
	budget.apply(stage);
	expect(budget.play(stage, "many", "important")).toBeNull();
	budget.play(stage, "many", "essential");
	stage.update(0);
	expect(stage.getStatistics().particles).toBe(140);
});

test("a share of an effect can change while it runs, and a bad one starts nothing", () => {
	const rain = probe("rain", { burst: undefined, rate: 60, loop: true });
	stage.define(rain);
	const effect = stage.play("rain", { density: 0.5 });
	const emit = () => {
		const before = stage.getStatistics().particles;
		for (let i = 0; i < 60; i++) stage.update(1 / 60);
		return stage.getStatistics().particles - before;
	};
	expect(Math.abs(emit() - 30)).toBeLessThanOrEqual(1);
	effect.setDensity(1);
	expect(Math.abs(emit() - 60)).toBeLessThanOrEqual(1);
	expect(() => effect.setDensity(2)).toThrow();
	effect.kill();
	const { effects } = stage.getStatistics();
	expect(() => stage.play("rain", { density: -1 })).toThrow();
	stage.update(0);
	expect(stage.getStatistics().effects).toBe(effects);
});

test("a color curve tints over life, and documents without one are as before", () => {
	stage.define(
		probe("sunset", {
			colorCurve: [
				[0, "#ffffff"],
				[0.5, "#ff0000"],
				[1, "#0000ff"],
			],
		}),
	);
	stage.define(probe("plain"));
	stage.play("sunset", { position: [1, 0, 0] });
	stage.play("plain");
	const at = (x: number) =>
		[0, 1].map((i) => particle(i)).find((one) => one[0] === x) as number[];
	const colors: number[][] = [];
	for (let step = 0; step < 3; step++) {
		stage.update(step ? 2.5 : 0);
		colors.push(at(1).slice(8, 11));
		expect(at(0).slice(8, 11)).toEqual([1, 1, 1]);
	}
	expect(colors[0]).toEqual([1, 1, 1]);
	expect(colors[1][1]).toBeCloseTo(0.5, 1);
	expect(colors[2][1]).toBeCloseTo(0, 1);
	expect(() =>
		stage.define(probe("bad", { colorCurve: [[2, "#ffffff"]] })),
	).toThrow("colorCurve");
});
