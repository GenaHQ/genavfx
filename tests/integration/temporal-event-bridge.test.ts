import { expect, test } from "bun:test";
import {
	type TemporalBridgeOptions,
	type TemporalClearReason,
	TemporalEventBridge,
	type TemporalMoment,
} from "../../packages/core/src";

interface Heard extends TemporalMoment {
	kind: "play" | "begin" | "end";
	event: string;
}
/** A host that writes down what it hears and keeps the loops that run. */
function listener(options?: TemporalBridgeOptions) {
	const heard: Heard[] = [];
	const loops = new Set<string>();
	const cleared: TemporalClearReason[] = [];
	const steps: number[] = [];
	const bridge = new TemporalEventBridge<string>(
		{
			clear(reason) {
				cleared.push(reason);
				loops.clear();
			},
			advance: (seconds) => steps.push(seconds),
			play: (event, moment) => heard.push({ ...moment, kind: "play", event }),
			beginLoop(event, moment) {
				expect(loops.has(event)).toBe(false);
				loops.add(event);
				heard.push({ ...moment, kind: "begin", event });
			},
			endLoop(event, moment) {
				expect(loops.delete(event)).toBe(true);
				heard.push({ ...moment, kind: "end", event });
			},
		},
		options,
	);
	bridge.start("run");
	cleared.length = 0;
	const names = () => heard.map(({ kind, event }) => `${kind} ${event}`);
	return { bridge, heard, loops, cleared, steps, names };
}

test("an event plays once, however often it is submitted", () => {
	const { bridge, heard } = listener();
	const hit = { tick: 0, id: "hit", event: "hit" };
	expect(bridge.emit(hit)).toBe(true);
	for (let tick = 1; tick <= 30; tick++) {
		expect(bridge.emit(hit)).toBe(false);
		bridge.emit({ tick, id: 1, event: `step ${tick}` });
		bridge.advanceTo(tick);
	}
	expect(heard.length).toBe(31);
	expect(heard.every(({ replay }) => !replay)).toBe(true);
	expect(heard.map(({ tick }) => tick)).toEqual(
		Array.from({ length: 31 }, (_, i) => i),
	);
	// Numbers and texts are different names.
	expect(bridge.emit({ tick: 30, id: "1", event: "text" })).toBe(true);
	expect(bridge.getStatistics().duplicates).toBe(30);
});

test("a seek replays its window with the same seeds and marks it", () => {
	const { bridge, heard, steps, cleared } = listener({ window: 1 });
	for (let tick = 0; tick <= 300; tick += 20)
		bridge.emit({ tick, id: 0, event: `e${tick}` });
	bridge.advanceTo(300);
	for (let tick = 0; tick < 300; tick++) bridge.advanceTo(tick);
	const seeds = new Map(heard.map(({ tick, seed }) => [tick, seed]));
	heard.length = steps.length = 0;
	bridge.seek(200);
	expect(cleared).toEqual(["seek"]);
	expect(heard.map(({ tick }) => tick)).toEqual([140, 160, 180, 200]);
	for (const { tick, seed, replay } of heard) {
		expect(replay).toBe(true);
		if (seeds.has(tick)) expect(seed).toBe(seeds.get(tick) as number);
	}
	expect(steps.reduce((sum, step) => sum + step, 0)).toBeCloseTo(1, 6);
	expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
	expect(Math.max(...steps)).toBeLessThanOrEqual(1 / 30 + 1e-9);
});

test("playback after a seek marks events that were shown before", () => {
	const { bridge, heard } = listener();
	for (let tick = 0; tick <= 60; tick++) {
		if (tick % 10 === 0) bridge.emit({ tick, id: 0, event: `e${tick}` });
		bridge.advanceTo(tick);
	}
	expect(heard.length).toBe(7);
	bridge.seek(35);
	heard.length = 0;
	// Tick 70 is new, 40 to 60 are not.
	bridge.emit({ tick: 70, id: 0, event: "e70" });
	for (let tick = 36; tick <= 70; tick++) bridge.advanceTo(tick);
	expect(heard.map(({ tick, replay }) => [tick, replay])).toEqual([
		[40, true],
		[50, true],
		[60, true],
		[70, false],
	]);
});

test("a new branch forgets the abandoned future and takes its ids again", () => {
	const { bridge, heard } = listener();
	for (let tick = 0; tick <= 120; tick++) {
		if (tick % 30 === 0)
			bridge.emit({ tick, id: "coin", event: `old ${tick}` });
		bridge.advanceTo(tick);
	}
	const old = heard.find(({ tick }) => tick === 90);
	expect(bridge.resume(1, 60)).toBe(true);
	expect(bridge.resume(1, 60)).toBe(false);
	expect(bridge.branch).toBe(1);
	heard.length = 0;
	// The simulation runs the ticks up to the fork again: known, whatever branch it names.
	expect(bridge.emit({ tick: 60, id: "coin", event: "again" })).toBe(false);
	expect(bridge.emit({ tick: 30, id: "coin", event: "again", branch: 0 })).toBe(
		false,
	);
	// A late message of the abandoned course.
	expect(bridge.emit({ tick: 90, id: "coin", event: "stale", branch: 0 })).toBe(
		false,
	);
	expect(bridge.emit({ tick: 90, id: "coin", event: "other", run: "x" })).toBe(
		false,
	);
	expect(bridge.getStatistics().stale).toBe(2);
	expect(bridge.emit({ tick: 90, id: "coin", event: "new" })).toBe(true);
	for (let tick = 61; tick <= 125; tick++) bridge.advanceTo(tick);
	expect(heard.map(({ event }) => event)).toEqual(["new"]);
	expect(heard[0]).toMatchObject({ branch: 1, tick: 90, replay: false });
	expect(heard[0].seed).not.toBe(old?.seed as number);
	// A seek on the new branch never shows the old one.
	heard.length = 0;
	bridge.seek(125);
	expect(heard.map(({ event }) => event)).toEqual(["old 30", "old 60", "new"]);
	// A second rewind to before the first fork.
	bridge.resume(2, 40);
	expect(bridge.emit({ tick: 50, id: 0, event: "stale", branch: 1 })).toBe(
		false,
	);
	expect(bridge.emit({ tick: 60, id: "coin", event: "third" })).toBe(true);
	expect(() => bridge.resume(1, 10)).toThrow(RangeError);
	expect(() => bridge.resume(0, 10)).toThrow(RangeError);
});

test("loops that ran at a tick are restored, also from before the window", () => {
	const { bridge, heard, loops, names } = listener({ window: 0.5 });
	const at = (tick: number) => {
		if (tick === 10) bridge.beginLoop({ tick, id: "engine", event: "engine" });
		if (tick === 100) bridge.beginLoop({ tick, id: "shield", event: "shield" });
		if (tick === 150) bridge.endLoop({ tick, id: "shield" });
		if (tick === 200) bridge.endLoop({ tick, id: "engine" });
		bridge.advanceTo(tick);
	};
	for (let tick = 0; tick <= 240; tick++) at(tick);
	expect(names()).toEqual([
		"begin engine",
		"begin shield",
		"end shield",
		"end engine",
	]);
	expect(heard.every(({ replay }) => !replay)).toBe(true);
	expect(loops.size).toBe(0);
	for (const [tick, running] of [
		[5, []],
		[10, ["engine"]],
		[99, ["engine"]],
		[100, ["engine", "shield"]],
		[149, ["engine", "shield"]],
		[150, ["engine"]],
		[200, []],
	] as const) {
		bridge.seek(tick);
		expect([...loops].sort()).toEqual([...running]);
	}
	heard.length = 0;
	bridge.seek(120);
	const engine = heard.find(({ event }) => event === "engine");
	expect(engine?.replay).toBe(true);
	// It began before the window, so it starts with the window and in phase.
	expect(engine?.elapsed).toBeCloseTo(80 / 60, 6);
	// The end of the shield belongs to the abandoned future, so the new course keeps it until it ends there.
	bridge.resume(1, 120);
	expect([...loops].sort()).toEqual(["engine", "shield"]);
	for (let tick = 121; tick <= 260; tick++) bridge.advanceTo(tick);
	expect(loops.size).toBe(2);
	heard.length = 0;
	expect(bridge.endLoop({ tick: 261, id: "shield" })).toBe(true);
	expect(bridge.endLoop({ tick: 261, id: "shield" })).toBe(false);
	bridge.advanceTo(261);
	expect(heard[0]).toMatchObject({ kind: "end", replay: false });
	expect([...loops]).toEqual(["engine"]);
});

test("a scrub clears once, matches the loops at every tick and never steps the host", () => {
	const { bridge, loops, cleared, steps, heard } = listener();
	bridge.beginLoop({ tick: 20, id: "a", event: "a" });
	bridge.endLoop({ tick: 50, id: "a" });
	bridge.emit({ tick: 45, id: "x", event: "x" });
	for (let tick = 0; tick <= 80; tick++) bridge.advanceTo(tick);
	steps.length = 0;
	const expected = (tick: number) => (tick >= 20 && tick < 50 ? 1 : 0);
	for (let tick = 80; tick >= 5; tick--) {
		bridge.scrub(tick);
		expect(loops.size).toBe(expected(tick));
		expect(bridge.time).toBeCloseTo(tick / 60, 9);
	}
	for (let tick = 5; tick <= 40; tick++) bridge.scrub(tick);
	expect(loops.size).toBe(1);
	expect(cleared).toEqual(["scrub"]);
	expect(steps).toEqual([]);
	expect(bridge.scrubbing).toBe(true);
	heard.length = 0;
	bridge.resume(1, 40);
	expect(bridge.scrubbing).toBe(false);
	expect(cleared).toEqual(["scrub", "seek"]);
	expect(loops.size).toBe(1);
	// Without a new branch, playback simply goes on.
	bridge.scrub(30);
	bridge.advance(0.1);
	expect(bridge.scrubbing).toBe(false);
	expect(bridge.time).toBeCloseTo(0.6, 9);
});

test("switching effects off and errors of effects do not reach the simulation", () => {
	const played: string[] = [];
	const errors: unknown[] = [];
	const host = {
		clear() {},
		advance() {
			throw Error("broken");
		},
		play(event: string) {
			played.push(event);
			throw Error("broken");
		},
		error: (error: unknown) => errors.push(error),
	};
	/** A small simulation with its own random numbers. */
	const simulate = (mode: "none" | "on" | "off") => {
		const bridge =
			mode === "none" ? null : new TemporalEventBridge<string>(host);
		bridge?.start("a");
		if (mode === "off") bridge?.setEnabled(false);
		let state = 7;
		for (let tick = 0; tick < 200; tick++) {
			state = Math.imul(state ^ tick, 48271) >>> 0;
			if (state % 5 === 0) bridge?.emit({ tick, id: 0, event: `${state}` });
			bridge?.advanceTo(tick);
		}
		return { state, bridge };
	};
	const { random } = Math;
	Math.random = () => {
		throw Error("The bridge must not use random numbers");
	};
	try {
		const bare = simulate("none").state;
		expect(simulate("on").state).toBe(bare);
		expect(played.length).toBeGreaterThan(10);
		expect(errors.length).toBeGreaterThan(10);
		played.length = 0;
		const { state, bridge } = simulate("off");
		expect(state).toBe(bare);
		expect(played.length).toBe(0);
		// Switching on shows the present, as a replay.
		bridge?.setEnabled(true);
		expect(played.length).toBeGreaterThan(0);
	} finally {
		Math.random = random;
	}
});

test("the record is bounded, and a new run forgets everything", () => {
	const { bridge, heard, loops } = listener({ maxEvents: 50 });
	bridge.beginLoop({ tick: 0, id: "long", event: "long" });
	for (let tick = 1; tick <= 500; tick++) {
		bridge.beginLoop({ tick, id: "short", event: `s${tick}` });
		bridge.advanceTo(tick);
	}
	const { events, loops: kept } = bridge.getStatistics();
	expect(events).toBeLessThanOrEqual(50);
	expect(kept).toBeLessThanOrEqual(50);
	bridge.seek(499);
	expect([...loops].sort()).toEqual(["long", "s499"]);
	expect(bridge.start("run")).toBe(false);
	expect(bridge.start("next")).toBe(true);
	expect(loops.size).toBe(0);
	heard.length = 0;
	expect(bridge.emit({ tick: 0, id: "short", event: "new" })).toBe(true);
	expect(heard[0].replay).toBe(false);
	for (const tick of [-1, 0.5, Number.NaN])
		expect(() => bridge.emit({ tick, id: 0, event: "" })).toThrow(RangeError);
	expect(() => bridge.seek(-1)).toThrow(RangeError);
});

test("a loop reported after a pause of the tab still starts", () => {
	const { bridge, loops, heard } = listener();
	bridge.advanceTo(600);
	bridge.beginLoop({ tick: 100, id: "late", event: "late" });
	expect(loops.size).toBe(1);
	bridge.beginLoop({ tick: 700, id: "ahead", event: "ahead" });
	bridge.emit({ tick: 700, id: "old", event: "old" });
	bridge.advance(10);
	expect(loops.size).toBe(2);
	expect(heard.some(({ event }) => event === "old")).toBe(false);
});
