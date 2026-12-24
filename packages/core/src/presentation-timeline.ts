/** What a `PresentationTimeline` drives, usually a particle stage and the effects drawn next to it. */
export interface PresentationHost {
	/** Remove everything that events started. Called before a seek and at the start of a run. */
	clear(): void;
	/**
	 * Advance the picture by seconds. 0 must still start what was just played.
	 * @param time Presentation time after the step. A host that keeps a recording can set its lasting effects from it,
	 * so that they are rebuilt during a seek as well.
	 */
	advance(seconds: number, time: number): void;
}

/** What an event knows about itself while it is played. */
export interface PresentationMoment {
	/** Key it was submitted with. */
	key: string;
	/** Presentation time in seconds. */
	time: number;
	/** Seed to pass to every effect of the event, so that a replay looks the same. */
	seed: number;
	/** True while a seek rebuilds the picture. Skip sounds and vibration then. */
	replay: boolean;
}

/** Options of `PresentationTimeline.submit`. */
export interface PresentationSubmitOptions {
	/** Presentation time in seconds, such as tick / tick rate. Defaults to the current time. */
	time?: number;
	/** Unsigned 32-bit seed. By default it follows from the key. */
	seed?: number;
}

/** Options of `PresentationTimeline`. */
export interface PresentationTimelineOptions {
	/** Seconds before the target that a seek plays again. Use the longest effect that matters. Defaults to 2. */
	window?: number;
	/** Longest step of the host during a seek in seconds. Defaults to 1/30. */
	step?: number;
	/**
	 * Events that are later than this are recorded but not played, for example after a tab was in the background.
	 * In seconds, defaults to 0.25.
	 */
	maxLatency?: number;
	/** Most events that are kept for a seek. The oldest go first. Their keys stay known. Defaults to 5000. */
	maxEvents?: number;
}

interface Recorded<E> {
	key: string;
	event: E;
	time: number;
	seed: number;
}

/** FNV-1a. Seed that an event gets from its key. */
export function seedOf(key: string): number {
	let hash = 0x811c9dc5;
	for (let i = 0; i < key.length; i++)
		hash = Math.imul(hash ^ key.charCodeAt(i), 0x01000193);
	return hash >>> 0;
}
const positive = (value: number, name: string) => {
	if (!(value > 0 && Number.isFinite(value)))
		throw RangeError(`${name} must be positive`);
	return value;
};
/** Longest time that one step of a particle stage accepts. */
const longest = 10;

/**
 * Plays the events of a finished or running simulation once each, and rebuilds the picture when the time jumps.
 *
 * Every event has a key, such as `"<run>:<event>"`. In ordinary playback a key plays exactly once, however often
 * it is submitted. The timeline only calls `play` and the host. It never changes or asks the game.
 */
export class PresentationTimeline<E> {
	private readonly window: number;
	private readonly step: number;
	private readonly maxLatency: number;
	private readonly maxEvents: number;
	/** Time of every submitted key, also of events that `maxEvents` pushed out. */
	private readonly keys = new Map<string, number>();
	/** By time, and by submission for equal times. */
	private readonly events: Recorded<E>[] = [];
	/** First event that the time has not reached. */
	private next = 0;
	private now = 0;
	private run: string | null = null;
	private played = 0;
	private skipped = 0;
	private duplicates = 0;

	/**
	 * @param host Picture to clear and advance.
	 * @param play Starts the effects of one event. Pass `moment.seed` on to them.
	 * @throws RangeError for options that are not positive.
	 */
	constructor(
		private readonly host: PresentationHost,
		private readonly play: (event: E, moment: PresentationMoment) => void,
		options: PresentationTimelineOptions = {},
	) {
		this.window = positive(options.window ?? 2, "window");
		this.step = positive(options.step ?? 1 / 30, "step");
		this.maxLatency = positive(options.maxLatency ?? 0.25, "maxLatency");
		this.maxEvents = positive(options.maxEvents ?? 5000, "maxEvents");
	}

	/** Current presentation time in seconds. */
	get time(): number {
		return this.now;
	}

	/**
	 * Start a run at time 0 with no events. Calling it again with the id of the current run changes nothing.
	 * @returns Whether a new run started.
	 */
	begin(run: string): boolean {
		if (run === this.run) return false;
		this.reset();
		this.run = run;
		return true;
	}
	/** Forget the run, its events and keys, and clear the picture. */
	reset(): void {
		this.run = null;
		this.keys.clear();
		this.events.length = 0;
		this.next = this.now = 0;
		this.played = this.skipped = this.duplicates = 0;
		this.host.clear();
	}

	/** Whether this run already has a key. */
	has(key: string): boolean {
		return this.keys.has(key);
	}
	/**
	 * Record an event. One that is due plays at once, a later one when the time reaches it, and one that is later
	 * than `maxLatency` only in a seek.
	 * @returns False for a key that this run already has. Nothing happens then.
	 * @throws RangeError for a time that is negative or not finite.
	 */
	submit(
		key: string,
		event: E,
		options: PresentationSubmitOptions = {},
	): boolean {
		const { time = this.now, seed = seedOf(key) } = options;
		if (!(time >= 0 && Number.isFinite(time)))
			throw RangeError("time must be 0 or above");
		if (this.keys.has(key)) {
			this.duplicates++;
			return false;
		}
		this.keys.set(key, time);
		const entry = { key, event, time, seed: seed >>> 0 };
		let at = this.events.length;
		while (at > 0 && this.events[at - 1].time > time) at--;
		this.events.splice(at, 0, entry);
		if (time <= this.now) {
			this.next++;
			if (this.now - time <= this.maxLatency) this.show(entry, false);
			else this.skipped++;
		}
		if (this.events.length > this.maxEvents) {
			this.events.shift();
			if (this.next > 0) this.next--;
			else this.skipped++;
		}
		return true;
	}

	/**
	 * Advance ordinary playback and the host. Scale the seconds for slow motion or fast forward.
	 * After a step longer than `maxLatency` only the last part of it is played.
	 */
	advance(seconds: number): void {
		if (!(seconds >= 0 && Number.isFinite(seconds)))
			throw RangeError("seconds must be 0 or above");
		const target = this.now + seconds;
		if (seconds > this.maxLatency) {
			const from = target - this.maxLatency;
			const passed = this.next;
			this.next = this.after(from, passed);
			this.skipped += this.next - passed;
			this.host.advance(Math.min(longest, from - this.now), from);
			this.now = from;
		}
		this.march(target, longest, false);
	}

	/**
	 * Jump to a time. The host is cleared, and the events of the last `window` seconds play again with their seeds
	 * while it advances in steps of at most `step`. Later events wait for ordinary playback to reach them again.
	 */
	seek(time: number): void {
		if (!(time >= 0 && Number.isFinite(time)))
			throw RangeError("time must be 0 or above");
		this.host.clear();
		this.now = Math.max(0, time - this.window);
		let first = this.after(this.now, 0);
		// An event exactly at the start of the window belongs to it.
		while (first > 0 && this.events[first - 1].time === this.now) first--;
		this.next = first;
		this.march(time, this.step, true);
	}

	/**
	 * Forget every event later than a time, with its key, so that another course of the run can use the keys again.
	 * The picture does not change until the next `seek`. Current playback does not play the forgotten events.
	 * @returns Number of events that were forgotten.
	 * @throws RangeError for a time that is negative or not finite.
	 */
	truncate(time: number): number {
		if (!(time >= 0 && Number.isFinite(time)))
			throw RangeError("time must be 0 or above");
		const first = this.after(time, 0);
		const forgotten = this.events.length - first;
		this.events.length = first;
		this.next = Math.min(this.next, first);
		for (const [key, at] of this.keys) if (at > time) this.keys.delete(key);
		return forgotten;
	}

	/** Recorded events and what happened to the submitted keys of this run. Replays count as played. */
	getStatistics() {
		const { played, skipped, duplicates } = this;
		return { events: this.events.length, played, skipped, duplicates };
	}

	/** Index of the first event later than a time, searching from an index. */
	private after(time: number, from: number): number {
		let low = from;
		let high = this.events.length;
		while (low < high) {
			const middle = (low + high) >> 1;
			if (this.events[middle].time <= time) low = middle + 1;
			else high = middle;
		}
		return low;
	}
	/** Go to the target in steps that end at every event on the way. */
	private march(target: number, step: number, replay: boolean) {
		let fresh = false;
		for (;;) {
			while (
				this.next < this.events.length &&
				this.events[this.next].time <= this.now
			) {
				fresh = true;
				this.show(this.events[this.next++], replay);
			}
			if (this.now >= target) break;
			const due = this.events[this.next]?.time ?? target;
			const stop = Math.min(target, due, this.now + step);
			this.host.advance(stop - this.now, stop);
			this.now = stop;
			fresh = false;
		}
		// What just started has no particles until the host has seen it once.
		if (fresh) this.host.advance(0, this.now);
	}
	private show({ key, event, time, seed }: Recorded<E>, replay: boolean) {
		this.played++;
		this.play(event, { key, time, seed, replay });
	}
}
