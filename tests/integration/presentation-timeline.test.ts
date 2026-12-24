import { expect, test } from "bun:test";
import {
	impactMaterials,
	impactResponse,
	type PresentationMoment,
	PresentationTimeline,
	type PresentationTimelineOptions,
	particlePresets,
} from "../../packages/core/src";

/** A host that writes down what happens to it. */
function recorder(options?: PresentationTimelineOptions) {
	const plays: (PresentationMoment & { event: string; at: number })[] = [];
	const steps: number[] = [];
	const host = { cleared: 0, elapsed: 0 };
	const timeline = new PresentationTimeline<string>(
		{
			clear: () => {
				host.cleared++;
				host.elapsed = 0;
			},
			advance: (seconds) => {
				host.elapsed += seconds;
				steps.push(seconds);
			},
		},
		(event, moment) => plays.push({ ...moment, event, at: timeline.time }),
		options,
	);
	return { timeline, plays, steps, host };
}

test("the host learns the time of every step, also during a seek", () => {
	const times: number[] = [];
	let elapsed = 0;
	const timeline = new PresentationTimeline<string>(
		{
			clear: () => {},
			advance: (seconds, time) => {
				elapsed += seconds;
				times.push(time);
			},
		},
		() => {},
		{ window: 1, step: 0.25 },
	);
	timeline.submit("late", "hit", { time: 2.6 });
	timeline.advance(0.1);
	expect(times).toEqual([0.1]);
	times.length = elapsed = 0;
	timeline.seek(3);
	expect(times).toEqual([2.25, 2.5, 2.6, 2.85, 3]);
	expect(elapsed).toBeCloseTo(1, 9);
	times.length = 0;
	timeline.advance(1);
	expect(times).toEqual([3.75, 4]);
});

test("a key plays exactly once in ordinary playback", () => {
	const { timeline, plays } = recorder();
	expect(timeline.begin("a")).toBe(true);
	expect(timeline.submit("a:1", "hit")).toBe(true);
	expect(timeline.submit("a:1", "hit")).toBe(false);
	expect(timeline.submit("a:2", "later", { time: 0.1 })).toBe(true);
	expect(plays.map((p) => p.event)).toEqual(["hit"]);
	for (let i = 0; i < 30; i++) {
		timeline.advance(1 / 60);
		timeline.submit("a:2", "later", { time: 0.1 });
	}
	expect(plays.map((p) => p.event)).toEqual(["hit", "later"]);
	expect(plays[1].at).toBeCloseTo(0.1, 9);
	expect(timeline.getStatistics()).toEqual({
		events: 2,
		played: 2,
		skipped: 0,
		duplicates: 31,
	});
});

test("a seek rebuilds only its window, in bounded steps and with the same seeds", () => {
	const { timeline, plays, steps, host } = recorder({
		window: 1,
		step: 0.05,
	});
	for (let i = 0; i <= 10; i++)
		timeline.submit(`r:${i}`, `e${i}`, { time: i, seed: i * 7 });
	for (let i = 0; i < 105; i++) timeline.advance(0.1);
	expect(plays.length).toBe(11);
	plays.length = steps.length = 0;
	const cleared = host.cleared;
	timeline.seek(5.5);
	expect(host.cleared).toBe(cleared + 1);
	expect(timeline.time).toBe(5.5);
	expect(host.elapsed).toBeCloseTo(1, 9);
	expect(Math.max(...steps)).toBeLessThanOrEqual(0.05 + 1e-9);
	expect(steps.length).toBeLessThan(24);
	expect(plays).toMatchObject([
		{ key: "r:5", seed: 35, replay: true, time: 5 },
	]);
	expect(plays[0].at).toBeCloseTo(5, 9);
	// Later events play again when the time reaches them, although their keys are known.
	timeline.advance(0.2);
	expect(plays.length).toBe(1);
	for (let i = 0; i < 4; i++) timeline.advance(0.1);
	expect(plays[1]).toMatchObject({ key: "r:6", replay: false });
	// Events on both edges of the window belong to it.
	plays.length = 0;
	timeline.seek(4);
	expect(plays.map((p) => p.key)).toEqual(["r:3", "r:4"]);
	expect(steps.at(-1)).toBe(0);
});

test("bursts older than the latency are not played after a pause of the tab", () => {
	const { timeline, plays, host } = recorder({ maxLatency: 0.2 });
	for (let i = 1; i <= 20; i++) timeline.submit(`${i}`, `e${i}`, { time: i });
	timeline.advance(15.1);
	expect(plays.map((p) => p.event)).toEqual(["e15"]);
	expect(timeline.time).toBeCloseTo(15.1, 9);
	expect(host.elapsed).toBeLessThanOrEqual(10.2);
	expect(timeline.getStatistics().skipped).toBe(14);
	// A late arrival counts as well, but a seek can still show it.
	expect(timeline.submit("late", "late", { time: 14.5 })).toBe(true);
	expect(plays.length).toBe(1);
	expect(timeline.submit("recent", "recent", { time: 15 })).toBe(true);
	expect(plays.at(-1)?.event).toBe("recent");
	plays.length = 0;
	timeline.seek(15);
	expect(plays.map((p) => p.event)).toEqual([
		"e13",
		"e14",
		"late",
		"e15",
		"recent",
	]);
});

test("a new run forgets the keys of the last one", () => {
	const { timeline, plays, host } = recorder();
	timeline.begin("one");
	timeline.submit("1", "x");
	timeline.advance(1);
	const cleared = host.cleared;
	expect(timeline.begin("one")).toBe(false);
	expect(host.cleared).toBe(cleared);
	expect(timeline.begin("two")).toBe(true);
	expect(host.cleared).toBe(cleared + 1);
	expect(timeline.time).toBe(0);
	expect(timeline.submit("1", "x")).toBe(true);
	expect(plays.length).toBe(2);
	expect(plays[0].seed).toBe(plays[1].seed);
});

test("the record is bounded and wrong input is refused", () => {
	const { timeline, plays } = recorder({ maxEvents: 3 });
	for (let i = 0; i < 6; i++) timeline.submit(`${i}`, `${i}`);
	expect(timeline.getStatistics().events).toBe(3);
	expect(timeline.submit("0", "0")).toBe(false);
	expect(plays.length).toBe(6);
	expect(() => timeline.submit("x", "x", { time: Number.NaN })).toThrow();
	expect(timeline.submit("x", "x")).toBe(true);
	expect(() => timeline.advance(-1)).toThrow(RangeError);
	expect(() => timeline.seek(Number.POSITIVE_INFINITY)).toThrow(RangeError);
	expect(() => recorder({ window: 0 })).toThrow(RangeError);
});

test("the answer to an impulse grows and stays within bounds", () => {
	for (const name of ["wood", "metal", "rubber"] as const) {
		const entry = impactMaterials[name];
		expect(entry.effect in particlePresets).toBe(true);
		const [softest, hardest] = entry.impulse;
		expect(impactResponse(name, softest / 2)).toBeNull();
		expect(impactResponse(name, Number.NaN)).toBeNull();
		const soft = impactResponse(name, softest);
		const middle = impactResponse(name, (softest + hardest) / 2);
		const huge = impactResponse(name, 1e9);
		expect(soft?.strength).toBeCloseTo(entry.strength[0]);
		expect(middle?.strength).toBeGreaterThan(soft?.strength as number);
		expect(huge?.strength).toBeCloseTo(entry.strength[1]);
		expect(huge?.scale).toBeCloseTo(entry.scale[1]);
	}
	const glass = {
		effect: "snap-sparks",
		colors: ["#ddf4ff"],
		impulse: [1, 5],
		strength: [1, 2],
		scale: [1, 1],
	} as const;
	expect(impactResponse(glass, 5)).toEqual({
		effect: "snap-sparks",
		strength: 2,
		scale: 1,
		colors: ["#ddf4ff"],
	});
	expect(() => impactResponse("jelly" as "wood", 1)).toThrow(RangeError);
	expect(() => impactResponse({ ...glass, impulse: [5, 1] }, 1)).toThrow();
});
