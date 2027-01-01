import type { ParticleSource } from "./attached-emitter";
import type { ParticleStage, PlayOptions, Triple } from "./particles";

/** One thing in a sequence: an effect of a particle stage, a call, or something that lasts. */
export interface SequenceStep<C = undefined> {
	/** Seconds after the start of the run. */
	at: number;
	/** Effect to play at the place of the run, with its scale, strength and colors. */
	effect?: ParticleSource;
	/** Changes to the options of the run for this effect. `scale` multiplies the scale of the run. */
	with?: Omit<PlayOptions, "position" | "seed">;
	/** Place of the effect relative to the run in meters, before its scale and in world axes. */
	offset?: Triple;
	/**
	 * Called once, for example to start a ring or a flash.
	 * @param late Seconds since the exact time, because an update covers a whole frame.
	 */
	run?(context: C, late: number): void;
	/** Seconds that `during` lasts. Defaults to 0. */
	lasts?: number;
	/** Called in every update while the step lasts, with a share from 0 to 1. The last call has 1. */
	during?(context: C, share: number): void;
}

/** Options of `SequencePlayer.play`. */
export interface SequenceOptions<C>
	extends Omit<PlayOptions, "seed" | "position"> {
	/** World position of the effects. Defaults to the origin. */
	position?: Triple;
	/** Passed to every call of the steps. */
	context: C;
	/** Called once when the run is over, also when it was canceled. */
	done?(context: C, canceled: boolean): void;
}

/** Steps in order of time. Make it once and play it as often as you like. */
export class EffectSequence<C = undefined> {
	readonly steps: readonly SequenceStep<C>[];
	/** Seconds until the last step has begun and every lasting one is over. */
	readonly duration: number;
	/** @throws RangeError for a time that is negative or not finite. */
	constructor(steps: readonly SequenceStep<C>[]) {
		let duration = 0;
		for (const { at, lasts = 0 } of steps) {
			if (!(at >= 0 && lasts >= 0 && Number.isFinite(at + lasts)))
				throw RangeError("Steps need times of 0 or above");
			duration = Math.max(duration, at + lasts);
		}
		this.duration = duration;
		// Sorting is stable, so steps of the same time keep their order.
		this.steps = [...steps].sort((a, b) => a.at - b.at);
	}
}

/** One run of a sequence. */
export interface SequenceRun {
	/** False once every step is over or the run was canceled. */
	readonly running: boolean;
	/** Seconds since the start. */
	readonly time: number;
	/** Move the place of the effects that are still to come. */
	place(position: Triple): void;
	/** Nothing of it happens from now on. Effects that already play go on. */
	cancel(): void;
}

class Run<C> implements SequenceRun {
	time = 0;
	running = true;
	private next = 0;
	private readonly at: [number, number, number];
	/** Lasting steps that have begun and are not over. */
	private readonly active: SequenceStep<C>[] = [];

	constructor(
		private readonly sequence: EffectSequence<C>,
		private readonly options: SequenceOptions<C>,
		private readonly stage?: ParticleStage,
	) {
		const [x, y, z] = options.position ?? [0, 0, 0];
		this.at = [x, y, z];
	}
	place([x, y, z]: Triple): void {
		this.at[0] = x;
		this.at[1] = y;
		this.at[2] = z;
	}
	cancel(): void {
		if (this.running) this.end(true);
	}
	advance(seconds: number): void {
		const { steps, duration } = this.sequence;
		const { context } = this.options;
		this.time += seconds;
		// A step may cancel its own run.
		while (
			this.running &&
			this.next < steps.length &&
			steps[this.next].at <= this.time
		) {
			const step = steps[this.next++];
			if (step.effect !== undefined) this.start(step);
			step.run?.(context, this.time - step.at);
			if (step.during) this.active.push(step);
		}
		for (let i = 0; this.running && i < this.active.length; i++) {
			const step = this.active[i];
			const { at, lasts = 0 } = step;
			// The rounding error of a sum of frames must not add a frame.
			const over = this.time >= at + lasts - 1e-9;
			const share = over ? 1 : (this.time - at) / lasts;
			if (over) this.active.splice(i--, 1);
			step.during?.(context, share);
		}
		if (
			this.running &&
			this.next === steps.length &&
			this.time >= duration - 1e-9
		)
			this.end(false);
	}

	private start(step: SequenceStep<C>) {
		if (!this.stage)
			throw Error("The player needs a particle stage for steps with an effect");
		const { context, done, position, scale = 1, ...shared } = this.options;
		const [x, y, z] = step.offset ?? [0, 0, 0];
		this.stage.play(step.effect as ParticleSource, {
			...shared,
			...step.with,
			scale: scale * (step.with?.scale ?? 1),
			position: [
				this.at[0] + x * scale,
				this.at[1] + y * scale,
				this.at[2] + z * scale,
			],
		});
	}
	private end(canceled: boolean) {
		this.running = false;
		this.active.length = 0;
		this.options.done?.(this.options.context, canceled);
	}
}

/**
 * Plays sequences on the time that the host gives, so that slow motion and a pause apply to them like to everything
 * else. Steps of a run that fall into one update happen in order of their time, however long the frame was.
 */
export class SequencePlayer {
	private readonly runs: Run<never>[] = [];
	/** @param stage Stage for steps with an `effect`. Update it yourself, after the player. */
	constructor(private readonly stage?: ParticleStage) {}
	/** Runs that are not over. */
	get running(): number {
		let count = 0;
		for (const run of this.runs) if (run.running) count++;
		return count;
	}
	/** Start a sequence. Its steps at 0 happen at once, before this returns. */
	play<C>(
		sequence: EffectSequence<C>,
		options: SequenceOptions<C>,
	): SequenceRun {
		const run = new Run(sequence, options, this.stage);
		this.runs.push(run as unknown as Run<never>);
		run.advance(0);
		return run;
	}
	/**
	 * Let time pass. Call it once per frame, before `ParticleStage.update`.
	 * @param seconds Seconds of the game: fewer in slow motion, 0 in a pause.
	 * @throws RangeError for a negative time.
	 */
	update(seconds: number): void {
		if (!(seconds >= 0)) throw RangeError("seconds must be 0 or above");
		const { runs } = this;
		// A run that starts in here begins with the next update.
		const count = runs.length;
		for (let i = 0; i < count; i++)
			if (runs[i]?.running) runs[i].advance(seconds);
		let kept = 0;
		for (const run of runs) if (run.running) runs[kept++] = run;
		runs.length = kept;
	}
	/** Cancel every run. */
	clear(): void {
		for (const run of [...this.runs]) run.cancel();
		this.runs.length = 0;
	}
}
