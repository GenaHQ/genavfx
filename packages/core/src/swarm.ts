import { Flock } from "./generated/genavfx_wasm.js";
import type { Triple } from "./particles";

/** Floats per member in `Swarm.stream`: position, phase, velocity and size factor. */
export const swarmStride = 8;

/** How the members of a swarm move. Weights are accelerations in m/s² at full effect. */
export interface SwarmStyle {
	/** Cruising speed in m/s. Defaults to 1. */
	speed?: number;
	/** Largest acceleration in m/s². Defaults to 4. */
	agility?: number;
	/** Distance at which members notice each other. Defaults to 0.8. */
	sight?: number;
	/** Push away from close neighbours. Defaults to 3. */
	separation?: number;
	/** Pull toward the direction of the neighbours. Defaults to 0.6. */
	alignment?: number;
	/** Pull toward the middle of the neighbours. Defaults to 0.5. */
	cohesion?: number;
	/** Pull toward the nearest goal from outside its reach. Defaults to 2. */
	attraction?: number;
	/** Distance around a goal in which members move freely. Defaults to 1. */
	reach?: number;
	/** Push around the goal about the +Y axis. Negative values turn the other way. Defaults to 0. */
	orbit?: number;
	/** Smooth random steering. Defaults to 2. */
	wander?: number;
	/** Constant push, such as a common direction or wind. */
	drift?: Triple;
}

/** Options of a `Swarm`. */
export interface SwarmOptions extends SwarmStyle {
	/** Number of members, 1–512. */
	count: number;
	/** Center of the start positions and first goal. Defaults to the origin. */
	center?: Triple;
	/** Spread of the start positions. Defaults to 1. */
	radius?: number;
	/** Defaults to 1. */
	seed?: number;
}

/** Movement styles to start from. */
export const swarmStyles = {
	/** Slow and fluttering, each for itself. */
	butterflies: {
		speed: 0.8,
		agility: 5,
		separation: 2.5,
		alignment: 0,
		cohesion: 0,
		reach: 1.6,
		wander: 4,
	},
	/** Slow glowing points. */
	fireflies: {
		speed: 0.35,
		agility: 1.5,
		separation: 1,
		alignment: 0,
		cohesion: 0,
		reach: 2,
		wander: 1.2,
	},
	/** A dense ball of small insects. */
	insects: {
		speed: 2.2,
		agility: 16,
		sight: 0.4,
		separation: 5,
		alignment: 0.2,
		cohesion: 1,
		attraction: 9,
		reach: 0.5,
		wander: 9,
	},
	/** Moves as one body. */
	fish: {
		speed: 1.4,
		agility: 3.5,
		sight: 1,
		separation: 3.5,
		alignment: 2.6,
		cohesion: 1.4,
		attraction: 1.6,
		reach: 2,
		wander: 0.8,
	},
	/** Circles a goal. */
	energy: {
		speed: 2.6,
		agility: 14,
		sight: 0.4,
		separation: 2,
		alignment: 0.4,
		cohesion: 0,
		attraction: 10,
		reach: 0.9,
		orbit: 7,
		wander: 2,
	},
	/** Carried by the wind. */
	leaves: {
		speed: 1.1,
		agility: 3,
		separation: 1,
		alignment: 0.3,
		cohesion: 0,
		attraction: 3,
		reach: 3,
		wander: 3,
		drift: [1, -0.1, 0],
	},
} satisfies Record<string, SwarmStyle>;

/**
 * Flock for ambience. The simulation runs in Wasm. It decides how things look and never what they do:
 * members that a player can touch belong to the game.
 */
export class Swarm {
	private readonly flock: Flock;
	private style: SwarmStyle;
	private disposed = false;

	/** Use `createSwarm`, which loads the module and passes its memory. */
	constructor(
		private readonly memory: WebAssembly.Memory,
		options: SwarmOptions,
	) {
		const { count, center = [0, 0, 0], radius = 1, seed = 1 } = options;
		this.flock = new Flock(count, ...center, radius, seed);
		this.style = options;
		this.setStyle({});
	}
	/** Change parts of the movement. Fields that are left out keep their value. */
	setStyle(style: SwarmStyle): void {
		this.style = { ...this.style, ...style };
		const s = this.style;
		this.flock.style(
			new Float32Array([
				s.speed ?? 1,
				s.agility ?? 4,
				s.sight ?? 0.8,
				s.separation ?? 3,
				s.alignment ?? 0.6,
				s.cohesion ?? 0.5,
				s.attraction ?? 2,
				s.reach ?? 1,
				s.orbit ?? 0,
				s.wander ?? 2,
				...(s.drift ?? [0, 0, 0]),
			]),
		);
	}
	/** Set up to 16 places. Each member stays near the closest one. */
	setGoals(goals: readonly Triple[]): void {
		this.flock.goals(new Float32Array(goals.flat()));
	}
	/** Throw members within `reach` of a point away with up to `speed` m/s. */
	scatter([x, y, z]: Triple, reach: number, speed: number): void {
		this.flock.scatter(x, y, z, reach, speed);
	}
	/** Advance by elapsed seconds, at most one. */
	update(seconds: number): void {
		this.flock.update(seconds);
	}
	/** Borrowed stream, see `swarmStride`. Consume it before the next call into Wasm. */
	stream(): Float32Array {
		return new Float32Array(
			this.memory.buffer,
			this.flock.streamPointer(),
			this.flock.streamLength(),
		);
	}
	/** Free the Wasm memory. Safe to call more than once. */
	dispose(): void {
		if (!this.disposed) this.flock.free();
		this.disposed = true;
	}
}
