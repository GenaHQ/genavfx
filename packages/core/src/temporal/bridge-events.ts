/** Name of an event or a loop, unique within its tick. */
export type TemporalId = string | number;

/** Address of an event in a run. */
export interface TemporalAddress {
	/** Tick of the simulation, an integer from 0. */
	tick: number;
	/** Name that tells it from others of the same tick. For a loop, the name that `endLoop` uses as well. */
	id: TemporalId;
	/** Branch that produced it. Defaults to the current one. */
	branch?: number;
	/** Run that produced it. Defaults to the current one. An event of another run is refused. */
	run?: string;
}
/** An event for `TemporalEventBridge.emit` or `beginLoop`. */
export interface TemporalEvent<E> extends TemporalAddress {
	/** What happened, as plain data. It is kept for a replay, so do not change it afterwards. */
	event: E;
	/** Unsigned 32-bit seed. By default it follows from run, branch, tick and id. */
	seed?: number;
}

/** What an event knows about itself while it is shown. */
export interface TemporalMoment {
	run: string;
	/** Branch on which the event first happened. */
	branch: number;
	tick: number;
	id: TemporalId;
	/** Presentation time of the event in seconds: tick / tickRate. For a loop, of its beginning. */
	time: number;
	/** Seconds since the event. Lets a restored loop continue in phase. */
	elapsed: number;
	/** Pass it to every effect of the event, so that a replay looks the same. */
	seed: number;
	/** True when the event was shown before or a seek rebuilds it. Skip sounds, vibration and haptics then. */
	replay: boolean;
}

/**
 * Why the picture is emptied. `scrub`: stateful particles cannot run backward, so remove them. Effects that are
 * functions of time may stay. `run`, `seek` and `disable`: remove everything that events started.
 */
export type TemporalClearReason = "run" | "seek" | "scrub" | "disable";

/** The picture that a `TemporalEventBridge` drives. No method may change the simulation. */
export interface TemporalBridgeHost<E> {
	/** Empty the picture. Running loops count as ended and are begun again when needed. */
	clear(reason: TemporalClearReason): void;
	/** Advance stateful effects by seconds, which are never negative. 0 must still start what was just played. */
	advance(seconds: number): void;
	/** Show a one-shot event. */
	play(event: E, moment: TemporalMoment): void;
	/** Start the effect of a loop. */
	beginLoop?(event: E, moment: TemporalMoment): void;
	/** Stop the effect of a loop. Not called for loops that `clear` already removed. */
	endLoop?(event: E, moment: TemporalMoment): void;
	/** Hear about an exception from another method of this host. By default the first one goes to the console. */
	error?(error: unknown): void;
}

/** Options of `TemporalEventBridge`. */
export interface TemporalBridgeOptions {
	/** Ticks per second of the simulation. Defaults to 60. */
	tickRate?: number;
	/** Seconds before the target that a seek plays again. Use the longest effect that matters. Defaults to 2. */
	window?: number;
	/** Longest step of the host during a seek in seconds. Defaults to 1/30. */
	step?: number;
	/** Seconds after which a late event is recorded but not shown. Defaults to 0.25. */
	maxLatency?: number;
	/** Most events, and most loops, that are kept for a seek. The oldest go first. Defaults to 2000. */
	maxEvents?: number;
}
