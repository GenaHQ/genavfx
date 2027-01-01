/** How a value goes from one key to the next. `hold` keeps it until the next key. */
export type IntensityEase = "linear" | "smooth" | "in" | "out" | "hold";
/** Value at a time in seconds, and how it goes on to the next key. The ease defaults to `linear`. */
export type IntensityKey = readonly [
	time: number,
	value: number,
	ease?: IntensityEase,
];
/** Options of `IntensityCurve`. */
export interface IntensityCurveOptions {
	/** Start again after the last key, as for a heartbeat. The first key must then be at 0. Defaults to false. */
	loop?: boolean;
}

const eases: Readonly<Record<IntensityEase, (share: number) => number>> = {
	linear: (k) => k,
	smooth: (k) => k * k * (3 - 2 * k),
	in: (k) => k * k,
	out: (k) => k * (2 - k),
	hold: () => 0,
};

/**
 * Value over time from a few keys, for the strength, rate, size or light of something that the host drives: a warning
 * that beats faster, a flash with a soft end. Reading it allocates nothing, and any time may be asked in any order.
 */
export class IntensityCurve {
	/** Time of the last key in seconds. */
	readonly duration: number;
	private readonly times: Float64Array;
	private readonly values: Float64Array;
	private readonly ways: readonly ((share: number) => number)[];
	private readonly loop: boolean;

	/**
	 * @param keys At least one key, in order of time.
	 * @throws RangeError for keys that are not finite or not in order, and for an unknown ease.
	 */
	constructor(
		keys: readonly IntensityKey[],
		{ loop = false }: IntensityCurveOptions = {},
	) {
		if (!keys.length) throw RangeError("A curve needs a key");
		this.times = Float64Array.from(keys, ([time]) => time);
		this.values = Float64Array.from(keys, ([, value]) => value);
		this.ways = keys.map(([, , ease = "linear"]) => {
			const way = eases[ease];
			if (!way) throw RangeError(`Unknown ease ${ease}`);
			return way;
		});
		for (let i = 0; i < keys.length; i++)
			if (
				!Number.isFinite(this.times[i] + this.values[i]) ||
				(i > 0 && !(this.times[i] > this.times[i - 1]))
			)
				throw RangeError("Keys must be finite numbers with rising times");
		this.duration = this.times[keys.length - 1];
		this.loop = loop;
		if (loop && !(this.times[0] === 0 && this.duration > 0))
			throw RangeError("A loop needs a key at 0 and one after it");
	}
	/** Value at a time. Before the first key it is the first value, after the last key the last one. */
	at(time: number): number {
		const { times, values, duration } = this;
		let t = time;
		if (this.loop) t -= Math.floor(t / duration) * duration;
		if (!(t > times[0])) return values[0];
		if (t >= duration) return values[values.length - 1];
		let i = 1;
		while (times[i] <= t) i++;
		const share = (t - times[i - 1]) / (times[i] - times[i - 1]);
		const from = values[i - 1];
		return from + (values[i] - from) * this.ways[i - 1](share);
	}
}
