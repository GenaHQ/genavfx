// The simulation of this example: a pure function of tick, seed and branch. It knows nothing about effects.

/** Ticks per second. */
export const tickRate = 60;
export const lastTick = 24 * tickRate;
/** Distances of the portals in meters. */
export const portals = [70, 150, 230] as const;
export const trackWidth = 6;

export interface Dash {
	tick: number;
	seed: number;
}
/** What the simulation reports. Places are distances along the track, so that no shift of the origin can spoil them. */
export type Cue =
	| { type: "step"; distance: number; side: number; speed: number; era: number }
	| { type: "dash"; seed: number }
	| { type: "charge" };
export interface Report {
	kind: "event" | "begin" | "end";
	id: string;
	cue: Cue;
}

const smooth = (x: number) => {
	const t = Math.min(1, Math.max(0, x));
	return t * t * (3 - 2 * t);
};
const chance = (seed: number, index: number) =>
	((Math.imul((seed ^ (index * 7919)) >>> 0, 0x9e3779b1) >>> 0) % 4096) / 4096;
const charges = [
	[8.5, 10.5],
	[16, 18],
] as const;

export class TrackModel {
	readonly dashes: Dash[] = [];
	constructor(private readonly seed: number) {
		this.plan(-1, seed);
	}
	/** Go another way after a tick. */
	fork(tick: number, branch: number): void {
		this.plan(tick, (this.seed + branch * 7717) >>> 0);
	}
	private plan(after: number, seed: number) {
		const kept = this.dashes.filter((dash) => dash.tick <= after);
		this.dashes.length = 0;
		this.dashes.push(...kept);
		for (const [i, second] of [3, 8, 13, 18].entries()) {
			const tick = Math.round((second + chance(seed, i) * 2.5) * tickRate);
			// Two dashes do not overlap.
			if (tick > Math.max(after, (this.dashes.at(-1)?.tick ?? -99) + 90))
				this.dashes.push({ tick, seed: seed + i });
		}
	}
	/** Meters travelled. */
	distance(tick: number): number {
		let sum = (tick / tickRate) * 10.5;
		for (const dash of this.dashes)
			sum += 5 * smooth((tick - dash.tick) / (0.6 * tickRate));
		return sum;
	}
	/** Speed in m/s. */
	speed(tick: number): number {
		return (this.distance(tick + 0.5) - this.distance(tick - 0.5)) * tickRate;
	}
	side(tick: number): number {
		return Math.sin(tick * 0.021) * 1.5;
	}
	/** Height of a hopping ride. It touches the ground every 18 ticks. */
	height(tick: number): number {
		return Math.abs(Math.sin((tick * Math.PI) / 18)) * 0.35;
	}
	/** Distance up to which the ground has broken. */
	front(tick: number): number {
		return this.distance(tick) - 5.5 - Math.sin(tick * 0.012) * 2.5;
	}
	/** Number of portals behind a distance. */
	era(distance: number): number {
		return portals.filter((at) => at <= distance).length;
	}
	/** Tick at which the ride passes a portal. */
	crossing(index: number): number {
		let low = 0;
		let high = lastTick * 2;
		while (high - low > 0.01) {
			const middle = (low + high) / 2;
			if (this.distance(middle) < portals[index]) low = middle;
			else high = middle;
		}
		return high;
	}
	/** What happens in one tick. */
	reports(tick: number): Report[] {
		const list: Report[] = [];
		const distance = this.distance(tick);
		if (tick % 18 === 0)
			list.push({
				kind: "event",
				id: "step",
				cue: {
					type: "step",
					distance,
					side: this.side(tick),
					speed: this.speed(tick),
					era: this.era(distance),
				},
			});
		for (const dash of this.dashes)
			if (dash.tick === tick)
				list.push({
					kind: "event",
					id: "dash",
					cue: { type: "dash", seed: dash.seed },
				});
		for (const [from, to] of charges)
			if (tick === from * tickRate)
				list.push({ kind: "begin", id: "charge", cue: { type: "charge" } });
			else if (tick === to * tickRate)
				list.push({ kind: "end", id: "charge", cue: { type: "charge" } });
		return list;
	}
	/** Marks for the time slider, in ticks. */
	marks(): { type: string; from: number; to: number }[] {
		return [
			...this.dashes.map(({ tick }) => ({
				type: "dash",
				from: tick,
				to: tick,
			})),
			...portals.map((_, i) => {
				const tick = this.crossing(i);
				return { type: "portal", from: tick, to: tick };
			}),
			...charges.map(([from, to]) => ({
				type: "charge",
				from: from * tickRate,
				to: to * tickRate,
			})),
		].filter(({ from }) => from <= lastTick);
	}
}
