import { PresentationTimeline, seedOf } from "../presentation-timeline";
import type {
	TemporalAddress,
	TemporalBridgeHost,
	TemporalBridgeOptions,
	TemporalClearReason,
	TemporalEvent,
	TemporalId,
	TemporalMoment,
} from "./bridge-events";
import { TimelineLineage } from "./timeline-lineage";

interface Entry<E> {
	kind: "play" | "begin" | "end";
	run: string;
	branch: number;
	tick: number;
	id: TemporalId;
	event: E;
	seed: number;
	shown: boolean;
	/** The loop that a `begin` or `end` entry belongs to. */
	loop: Loop<E> | null;
}
interface Loop<E> {
	entry: Entry<E>;
	/** Tick at which it ends, or `null` while it is open. */
	end: number | null;
	/** Whether the host shows it now. */
	active: boolean;
	/** Whether its end was shown once. */
	endShown: boolean;
}

/**
 * Carries the events of a fixed-tick simulation to its effects, across seeks and rewinds that start a new course.
 *
 * An event is known by run, branch, tick and id. It is shown once, however often it is submitted. `resume` forgets
 * what the abandoned course did after a tick, so its ticks and ids are free again. The bridge only listens: it asks
 * the simulation nothing, returns nothing that a rule could need, uses no random numbers and catches the exceptions
 * of the host. A game that ignores every return value plays the same with and without it.
 */
export class TemporalEventBridge<E> {
	private readonly timeline: PresentationTimeline<Entry<E>>;
	private readonly lineage = new TimelineLineage();
	private readonly loops: Loop<E>[] = [];
	private readonly tickRate: number;
	private readonly window: number;
	private readonly maxLatency: number;
	private readonly maxEvents: number;
	private run: string | null = null;
	private showing = true;
	/** Tick that a scrub shows, or `null` in ordinary playback. */
	private scrubbed: number | null = null;
	/** Second at which the picture starts to be rebuilt, during a seek. */
	private restart: number | null = null;
	private stale = 0;
	private errors = 0;

	/**
	 * @param host Picture to drive.
	 * @throws RangeError for options that are not positive.
	 */
	constructor(
		private readonly host: TemporalBridgeHost<E>,
		options: TemporalBridgeOptions = {},
	) {
		const { tickRate = 60, window = 2, maxLatency = 0.25 } = options;
		if (!(tickRate > 0 && Number.isFinite(tickRate)))
			throw RangeError("tickRate must be positive");
		this.tickRate = tickRate;
		this.window = window;
		this.maxLatency = maxLatency;
		this.maxEvents = options.maxEvents ?? 2000;
		this.timeline = new PresentationTimeline<Entry<E>>(
			{
				clear: () => this.rebuild(),
				advance: (seconds) => {
					if (this.showing) this.attempt(() => host.advance(seconds));
				},
			},
			(entry, { replay }) => this.show(entry, replay),
			{ window, step: options.step, maxLatency, maxEvents: this.maxEvents },
		);
	}

	/** Presentation time in seconds. */
	get time(): number {
		return this.scrubbed === null
			? this.timeline.time
			: this.scrubbed / this.tickRate;
	}
	/** Current branch. 0 before the first `resume`, unless `start` chose another one. */
	get branch(): number {
		return this.lineage.current;
	}
	/** Whether `scrub` holds the picture. */
	get scrubbing(): boolean {
		return this.scrubbed !== null;
	}
	/** False after `setEnabled(false)`. */
	get enabled(): boolean {
		return this.showing;
	}

	/**
	 * Start a run at tick 0 and forget the last one. The id of the current run changes nothing.
	 * @returns Whether a new run started.
	 */
	start(run: string, branch = 0): boolean {
		if (run === this.run) return false;
		this.run = run;
		this.scrubbed = null;
		this.stale = this.errors = 0;
		this.loops.length = 0;
		this.lineage.reset(branch);
		this.timeline.reset();
		return true;
	}

	/**
	 * Record a one-shot event. It is shown when the presentation time reaches its tick, at once if it is due.
	 * @returns False for an event that is already known, and for one of another run or of an abandoned course.
	 * @throws RangeError for a tick that is not an integer from 0.
	 */
	emit(event: TemporalEvent<E>): boolean {
		const entry = this.entry("play", event, event.event, event.seed);
		return entry !== null && this.submit(entry);
	}
	/**
	 * Record that something lasting begins, such as an engine or a shield. A loop of the same id that is still open
	 * ends at that tick.
	 * @returns False as for `emit`.
	 */
	beginLoop(event: TemporalEvent<E>): boolean {
		const entry = this.entry("begin", event, event.event, event.seed);
		if (!entry || this.timeline.has(this.key(entry))) {
			if (entry) this.submit(entry);
			return false;
		}
		if (this.open(event.id, event.tick)) this.endLoop(event);
		entry.loop = { entry, end: null, active: false, endShown: false };
		this.loops.push(entry.loop);
		if (this.loops.length > this.maxEvents) this.forgetLoop();
		this.submit(entry);
		this.settle(event.tick);
		return true;
	}
	/**
	 * Record that the open loop of this id ends.
	 * @returns False when there is none, and as for `emit`.
	 */
	endLoop(address: TemporalAddress): boolean {
		const loop = this.open(address.id, address.tick);
		if (!loop) return false;
		const entry = this.entry("end", address, loop.entry.event, 0);
		if (!entry) return false;
		entry.loop = loop;
		loop.end = address.tick;
		this.submit(entry);
		this.settle(address.tick);
		return true;
	}

	/**
	 * Advance ordinary playback, also after a scrub, which rebuilds the picture first. Pass the seconds that the
	 * simulation advanced, so that both stay together, and scale them for slow motion.
	 */
	advance(seconds: number): void {
		if (this.scrubbed !== null) this.seek(this.scrubbed);
		this.timeline.advance(seconds);
		// The timeline leaves out what is too old, but a loop that began then may still run.
		if (seconds > this.maxLatency) this.matchLoops(this.now(), false);
	}
	/** Advance to a tick, or part of one. A tick that is not ahead changes nothing. */
	advanceTo(tick: number): void {
		const seconds = this.valid(tick) / this.tickRate - this.time;
		if (seconds > 0 || this.scrubbed !== null)
			// A little more than nothing, so that rounding cannot leave out an event of the very tick.
			this.advance(Math.max(0, seconds) + 1e-9);
	}
	/**
	 * Show another tick of the same course. The picture is cleared, loops that ran at that time are restored, and the
	 * events of the last `window` seconds play again with their seeds. Later events wait for playback to reach them.
	 */
	seek(tick: number): void {
		const time = this.valid(tick) / this.tickRate;
		this.scrubbed = null;
		this.restart = Math.max(0, time - this.window);
		try {
			this.timeline.seek(time);
		} finally {
			this.restart = null;
		}
		this.matchLoops(tick, true);
	}
	/**
	 * Follow a time that runs backward or jumps every frame. Stateful effects are cleared once and stay away, because
	 * particles cannot run backward. Loops begin and end as they did at each tick. Effects that are functions of time
	 * take the time from the host. End it with `resume`, `seek` or `advance`.
	 */
	scrub(tick: number): void {
		this.valid(tick);
		if (this.scrubbed === null) this.empty("scrub");
		this.scrubbed = tick;
		this.matchLoops(tick, true);
	}
	/**
	 * Continue at a tick on a new branch, for example after a rewind. What the abandoned course did after that tick
	 * is forgotten and its loops are open again, and the picture of the tick is rebuilt.
	 * @param branch Number that this run has not used yet.
	 * @returns False when it is already the current branch. Nothing happens then.
	 * @throws RangeError for a branch that the run has left. Error before `start`.
	 */
	resume(branch: number, tick: number): boolean {
		if (this.run === null) throw Error("Start a run first");
		if (branch === this.lineage.current) return false;
		if (!(Number.isInteger(tick) && tick >= 0))
			throw RangeError("tick must be an integer from 0");
		this.lineage.fork(branch, tick);
		this.timeline.truncate(tick / this.tickRate);
		let kept = 0;
		for (const loop of this.loops) {
			if (loop.entry.tick > tick) continue;
			if (loop.end !== null && loop.end > tick) {
				loop.end = null;
				loop.endShown = false;
			}
			this.loops[kept++] = loop;
		}
		this.loops.length = kept;
		this.seek(tick);
		return true;
	}

	/** Switch all effects off or on. Events are still recorded, so switching on shows the present picture. */
	setEnabled(enabled: boolean): void {
		if (enabled === this.showing) return;
		if (!enabled) this.empty("disable");
		this.showing = enabled;
		if (!enabled) return;
		if (this.scrubbed === null) this.seek(this.now());
		else this.matchLoops(this.scrubbed, true);
	}
	/** Forget the run and clear the picture. */
	reset(): void {
		this.run = null;
		this.scrubbed = null;
		this.stale = this.errors = 0;
		this.loops.length = 0;
		this.lineage.reset(0);
		this.timeline.reset();
	}
	/** Counters of this run. `stale` counts events of other runs and of abandoned courses. */
	getStatistics() {
		let active = 0;
		for (const loop of this.loops) if (loop.active) active++;
		return {
			...this.timeline.getStatistics(),
			stale: this.stale,
			loops: this.loops.length,
			activeLoops: active,
			errors: this.errors,
		};
	}

	private now(): number {
		return this.timeline.time * this.tickRate;
	}
	private valid(tick: number): number {
		if (!(tick >= 0 && Number.isFinite(tick)))
			throw RangeError("tick must be 0 or above");
		return tick;
	}
	private key({ kind, tick, id }: Entry<E>): string {
		// 1 and "1" are different names.
		return `${kind}/${tick}/${typeof id}/${id}`;
	}
	private entry(
		kind: Entry<E>["kind"],
		address: TemporalAddress,
		event: E,
		seed?: number,
	): Entry<E> | null {
		const { tick, id, branch = this.lineage.current } = address;
		if (!(Number.isInteger(tick) && tick >= 0))
			throw RangeError("tick must be an integer from 0");
		const { run } = this;
		if (
			run === null ||
			(address.run ?? run) !== run ||
			!this.lineage.includes(branch, tick)
		) {
			this.stale++;
			return null;
		}
		return {
			kind,
			run,
			branch,
			tick,
			id,
			event,
			seed: (seed ?? seedOf(`${run}/${branch}/${tick}/${kind}/${id}`)) >>> 0,
			shown: false,
			loop: null,
		};
	}
	private submit(entry: Entry<E>): boolean {
		return this.timeline.submit(this.key(entry), entry, {
			time: entry.tick / this.tickRate,
			seed: entry.seed,
		});
	}
	/** Loop of a name that runs at a tick and has no end yet. */
	private open(id: TemporalId, tick: number): Loop<E> | null {
		for (let i = this.loops.length - 1; i >= 0; i--) {
			const loop = this.loops[i];
			if (loop.end === null && loop.entry.id === id && loop.entry.tick <= tick)
				return loop;
		}
		return null;
	}
	/** Drop the oldest loop that has ended. One that still runs is kept, because nothing else would restore it. */
	private forgetLoop() {
		const at = this.loops.findIndex(({ end }) => end !== null);
		if (at >= 0) this.loops.splice(at, 1);
	}
	/** A loop that was reported late must still show. */
	private settle(tick: number) {
		if (tick <= (this.scrubbed ?? this.now()))
			this.matchLoops(this.scrubbed ?? this.now(), false);
	}

	private empty(reason: TemporalClearReason) {
		for (const loop of this.loops) loop.active = false;
		if (this.showing) this.attempt(() => this.host.clear(reason));
	}
	/** Called when the timeline clears the picture. */
	private rebuild() {
		const { restart } = this;
		this.empty(restart === null ? "run" : "seek");
		if (restart === null || !this.showing) return;
		// Loops that began within the window are among the events that play again.
		for (const loop of this.loops)
			if (
				loop.entry.tick / this.tickRate < restart &&
				(loop.end === null || loop.end / this.tickRate > restart)
			)
				this.startLoop(loop, restart, true);
	}
	private show(entry: Entry<E>, rebuilding: boolean) {
		if (!this.showing || this.scrubbed !== null) return;
		const { loop } = entry;
		const now = this.timeline.time;
		if (entry.kind === "begin") {
			if (loop && !loop.active) this.startLoop(loop, now, rebuilding);
		} else if (entry.kind === "end") {
			if (loop?.active) this.stopLoop(loop, now, rebuilding);
		} else {
			const moment = this.moment(entry, now, rebuilding);
			entry.shown = true;
			this.attempt(() => this.host.play(entry.event, moment));
		}
	}
	/** Begin and end loops until exactly those of a tick are active. */
	private matchLoops(tick: number, rebuilding: boolean) {
		if (!this.showing) return;
		const time = tick / this.tickRate;
		// Ends come first, so that a loop can hand over to the next one of its name.
		for (const loop of this.loops)
			if (loop.active && !this.covers(loop, tick))
				this.stopLoop(loop, time, rebuilding);
		for (const loop of this.loops)
			if (!loop.active && this.covers(loop, tick))
				this.startLoop(loop, time, rebuilding);
	}
	private covers({ entry, end }: Loop<E>, tick: number): boolean {
		// Times are quotients of ticks, so the way back can be off by a rounding error.
		return entry.tick <= tick + 1e-6 && (end === null || end > tick + 1e-6);
	}
	private startLoop(loop: Loop<E>, now: number, rebuilding: boolean) {
		const moment = this.moment(loop.entry, now, rebuilding);
		loop.active = loop.entry.shown = true;
		this.attempt(() => this.host.beginLoop?.(loop.entry.event, moment));
	}
	private stopLoop(loop: Loop<E>, now: number, rebuilding: boolean) {
		loop.active = false;
		const moment = this.moment(loop.entry, now, rebuilding);
		moment.replay = loop.endShown || rebuilding;
		// Going back before the beginning also stops a loop, but that is not its end.
		if (loop.end !== null && loop.end / this.tickRate <= now + 1e-6)
			loop.endShown = true;
		this.attempt(() => this.host.endLoop?.(loop.entry.event, moment));
	}
	private moment(
		{ run, branch, tick, id, seed, shown }: Entry<E>,
		now: number,
		rebuilding: boolean,
	): TemporalMoment {
		const time = tick / this.tickRate;
		return {
			run,
			branch,
			tick,
			id,
			time,
			elapsed: Math.max(0, now - time),
			seed,
			replay: shown || rebuilding,
		};
	}
	/** An effect that fails must not stop the simulation that reported the event. */
	private attempt(call: () => void) {
		try {
			call();
		} catch (error) {
			this.errors++;
			if (this.host.error) this.host.error(error);
			else if (this.errors === 1)
				console.error("An effect of the event bridge failed", error);
		}
	}
}
