import { afterAll, beforeEach, expect, test } from "bun:test";
import Ajv from "ajv";
import {
	createParticleStage,
	type ParticlePresetName,
	type PlayOptions,
	particlePresets,
	particleSprites,
} from "../../packages/core/src";
import schema from "../../packages/schema/particles.schema.json";

const stage = await createParticleStage(
	await Bun.file(
		"packages/core/src/generated/genavfx_wasm_bg.wasm",
	).arrayBuffer(),
);
afterAll(() => stage.dispose());
beforeEach(() => {
	stage.clear();
	stage.update(0);
	stage.setWind([0, 0, 0]);
});

/** Seconds until the last particle is gone, and the most particles at once. Both are in the guide. */
const shots = {
	"firework-shell": [2.4, 90],
	"firework-burst": [1.5, 90],
	"envelope-open": [1.3, 32],
	"finish-burst": [2.6, 79],
	"coin-pop": [0.42, 5],
	"ready-glint": [0.54, 6],
	"sound-wave": [0.6, 3],
	"geyser-jet": [0.86, 56],
	"jump-ring": [0.4, 10],
} as const;
/** The most particles at once, for one that moves at 5 m/s. */
const loops = {
	"firework-fountain": 62,
	"sky-lantern-rise": 33,
	"dizzy-halo": 8,
	"shield-shimmer": 16,
	"petal-wind": 54,
	"cloud-puff-trail": 23,
} as const;
const names = [
	...Object.keys(shots),
	...Object.keys(loops),
] as ParticlePresetName[];

const frame = 1 / 60;
const count = () => stage.getStatistics().particles;
/** The living particles, copied out of the Wasm memory. */
const particles = () => {
	const packets = stage.packets();
	const all: number[][] = [];
	for (let i = 0; i < packets.length; i += 16)
		all.push([...packets.slice(i, i + 16)]);
	return all;
};
const drawnAs = (sprite: (typeof particleSprites)[number]) =>
	particles().filter((p) => p[12] % 16 === particleSprites.indexOf(sprite));
/** Plays an effect that flies along X, and reads it after every update. */
const watch = (
	name: ParticlePresetName,
	seconds: number,
	options: PlayOptions,
	read: (time: number) => void,
) => {
	stage.clear();
	const effect = stage.play(name, options);
	const [x = 0, y = 0, z = 0] = options.position ?? [];
	for (let i = 1; i <= Math.round(seconds / frame); i++) {
		if (name === "cloud-puff-trail" && effect.playing)
			effect.place([x + i * 5 * frame, y, z]);
		stage.update(frame);
		read(i * frame);
	}
	return effect;
};

test("the festival presets pass the schema and Rust, and are bundled by their id", () => {
	const validate = new Ajv().compile(schema);
	for (const name of names) {
		const document = particlePresets[name];
		expect(document.id).toBe(name);
		expect(validate(document)).toBe(true);
		expect(() => stage.define(document)).not.toThrow();
	}
});

test("one-shots end when the guide says and stay within their count", () => {
	for (const [name, [seconds, most]] of Object.entries(shots))
		for (const seed of [1, 2, 3, 4, 5]) {
			let peak = 0;
			let last = 0;
			const effect = watch(
				name as ParticlePresetName,
				seconds + 0.1,
				{ seed },
				(time) => {
					peak = Math.max(peak, count());
					if (count()) last = time;
				},
			);
			expect(effect.playing).toBe(false);
			expect(last).toBeGreaterThan(seconds * 0.75);
			expect(last).toBeLessThan(seconds + 2 * frame);
			expect(peak).toBeGreaterThan(most * 0.8);
			expect(peak).toBeLessThanOrEqual(most);
		}
});

test("loops play until they are stopped and stay within their count", () => {
	for (const [name, most] of Object.entries(loops))
		for (const seed of [1, 2, 3]) {
			let peak = 0;
			const effect = watch(name as ParticlePresetName, 20, { seed }, () => {
				peak = Math.max(peak, count());
			});
			expect(effect.playing).toBe(true);
			expect(peak).toBeGreaterThan(most * 0.7);
			expect(peak).toBeLessThanOrEqual(most);
			effect.stop();
			for (let i = 0; i < 600; i++) stage.update(frame);
			expect(effect.playing).toBe(false);
			expect(count()).toBe(0);
		}
});

test("the same seed gives the same particles and another seed others", () => {
	const seen = (name: ParticlePresetName, seed: number) => {
		watch(name, 0.3, { seed }, () => {});
		return particles();
	};
	for (const name of names) {
		expect(seen(name, 5)).toEqual(seen(name, 5));
		// The rings of a sound wave have nothing at random.
		if (name !== "sound-wave") expect(seen(name, 5)).not.toEqual(seen(name, 6));
	}
});

test("one color replaces the whole palette", () => {
	for (const name of names)
		watch(name, 1, { colors: ["#0000ff"], seed: 2 }, () => {
			for (const [, , , , , , , , red, green, blue] of particles()) {
				expect([red, green]).toEqual([0, 0]);
				expect(blue).toBeGreaterThan(0);
			}
		});
});

test("a shell opens where its spark ends, at any strength and scale", () => {
	for (const [strength, scale] of [
		[1, 1],
		[0.5, 1],
		[2, 1],
		[1, 0.5],
	]) {
		const reach = scale * Math.sqrt(strength);
		let spark = 0;
		let flower = 0;
		watch("firework-shell", 1, { strength, scale, seed: 4 }, (time) => {
			if (time < 0.89) spark = Math.max(...drawnAs("streak").map(([, y]) => y));
			else if (time > 0.91) flower ||= drawnAs("glow")[0][1];
		});
		expect(flower).toBeCloseTo(12 * reach, 3);
		expect(Math.abs(spark - flower)).toBeLessThan(0.4 * reach);
	}
});

test("a sound wave sends three rings to about 13 meters", () => {
	const alive: number[] = [];
	let radius = 0;
	watch("sound-wave", 0.6, {}, () => {
		alive.push(count());
		for (const ring of particles()) radius = Math.max(radius, ring[3] / 2);
	});
	expect(alive[2]).toBe(1);
	expect(alive[8]).toBe(2);
	expect(alive[14]).toBe(3);
	expect(radius).toBeGreaterThan(12.2);
	expect(radius).toBeLessThanOrEqual(13);
});

test("five stars circle a head from the first moment, without a gap", () => {
	const position = [2, 1.7, -1] as const;
	watch("dizzy-halo", 6, { position, seed: 3 }, (time) => {
		const stars = drawnAs("star");
		expect(stars.length).toBeGreaterThanOrEqual(5);
		expect(stars.length).toBeLessThanOrEqual(6);
		for (const [x, y, z] of stars) {
			expect(Math.hypot(x - 2, z + 1)).toBeCloseTo(0.4, 2);
			expect(y).toBeCloseTo(1.7, 3);
		}
		if (time < 0.12) return;
		// Equal steps around the head, also where one star takes over from another.
		const turns = stars
			.filter((star) => star[3] > 0.05)
			.map(([x, , z]) => Math.atan2(z + 1, x - 2))
			.sort((a, b) => a - b);
		const gaps = turns.map(
			(turn, i) => (turns[i + 1] ?? turns[0] + 2 * Math.PI) - turn,
		);
		expect(Math.max(...gaps)).toBeLessThan((2 * Math.PI) / 5 + 0.15);
	});
});

test("shield glints stay on a sphere of 0.9 meters around a moving emitter", () => {
	stage.play("shield-shimmer", { seed: 6 }).place([4, 1, 0]);
	for (let i = 0; i < 120; i++) stage.update(frame);
	const middle = drawnAs("ring");
	const glints = [...drawnAs("glow"), ...drawnAs("sparkle")];
	expect(middle.length).toBeGreaterThan(0);
	expect(glints.length).toBeGreaterThan(5);
	for (const [x, y, z] of middle)
		expect(Math.hypot(x - 4, y - 1, z)).toBeCloseTo(0, 4);
	for (const [x, y, z] of glints)
		expect(Math.hypot(x - 4, y - 1, z)).toBeCloseTo(0.9, 2);
});

test("the paper, the light and the flame of a lantern rise together in the wind", () => {
	stage.setWind([4, 0, 1]);
	watch("sky-lantern-rise", 12, { seed: 8 }, () => {});
	const papers = drawnAs("square");
	const lights = drawnAs("glow");
	expect(papers.length).toBeGreaterThan(6);
	expect(lights.length).toBe(papers.length * 2);
	for (const [x, y, z] of papers)
		expect(
			lights.filter((l) => Math.hypot(l[0] - x, l[1] - y, l[2] - z) < 0.15)
				.length,
		).toBe(2);
});

test("petals drift with the wind of the stage and puffs need movement", () => {
	const middle = () => {
		watch("petal-wind", 4, { seed: 2 }, () => {});
		const all = particles();
		return all.reduce((sum, [x]) => sum + x, 0) / all.length;
	};
	const still = middle();
	stage.setWind([4, 0, 0]);
	expect(middle() - still).toBeGreaterThan(1);

	stage.clear();
	stage.play("cloud-puff-trail");
	for (let i = 0; i < 60; i++) stage.update(frame);
	expect(count()).toBe(0);
});
