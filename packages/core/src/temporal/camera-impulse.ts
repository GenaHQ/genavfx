/** Offsets for the host camera, in its own frame: +X right, +Y up, −Z ahead. */
export interface CameraOffset {
	/** Meters. */
	position: [number, number, number];
	/** Pitch, yaw and roll in radians. */
	rotation: [number, number, number];
}
/** One push for `CameraImpulse.add`. */
export interface CameraImpulseOptions {
	/** Presentation time at which it starts, in seconds. */
	time: number;
	/** Share of the limits that it uses, 0–1. Defaults to 1. */
	strength?: number;
	/** Direction of the first push in the frame of the camera. Defaults to +Y. Need not be unit length. */
	direction?: readonly [number, number, number];
	/** Seconds until it is over. Defaults to 0.35. */
	duration?: number;
	/** Swings per second. Defaults to 11. */
	frequency?: number;
	/** Unsigned 32-bit seed of the side motion. Defaults to 1. */
	seed?: number;
}
/** Options of `CameraImpulse`. */
export interface CameraImpulseLimits {
	/** Longest offset in meters. Defaults to 0.18. */
	maxOffset?: number;
	/** Largest turn in radians. Defaults to 0.02. */
	maxAngle?: number;
	/** Share that is left with reduced motion, 0–1. Defaults to 0, which holds the camera still. */
	reducedShare?: number;
	reducedMotion?: boolean;
}

interface Impulse {
	time: number;
	strength: number;
	direction: [number, number, number];
	duration: number;
	frequency: number;
	phase: number;
}
/** Most impulses that are kept. The oldest go first. */
const room = 16;
/** Seconds in which a push builds up, so that no frame jumps. */
const attack = 0.045;

const limit = (value: number, name: string) => {
	if (!(value >= 0 && Number.isFinite(value)))
		throw RangeError(`${name} must be 0 or above`);
	return value;
};
/** Shorten a vector to a length. */
function bound(vector: [number, number, number], longest: number) {
	// Math.hypot allocates.
	const length = Math.sqrt(vector[0] ** 2 + vector[1] ** 2 + vector[2] ** 2);
	if (length <= longest) return;
	for (let i = 0; i < 3; i++) vector[i] *= longest / length;
}

/**
 * Small camera pushes as a function of time. The host adds the result to its camera for drawing only, after the game
 * has used the camera, so that no rule, ray or collision sees it. The same time gives the same offset, also when the
 * time runs backward.
 */
export class CameraImpulse {
	private readonly impulses: Impulse[] = [];
	private readonly maxOffset: number;
	private readonly maxAngle: number;
	private readonly reducedShare: number;
	private reduced: boolean;
	private readonly offset: CameraOffset = {
		position: [0, 0, 0],
		rotation: [0, 0, 0],
	};

	/** @throws RangeError for a limit that is negative or not finite. */
	constructor(limits: CameraImpulseLimits = {}) {
		this.maxOffset = limit(limits.maxOffset ?? 0.18, "maxOffset");
		this.maxAngle = limit(limits.maxAngle ?? 0.02, "maxAngle");
		this.reducedShare = Math.min(
			1,
			limit(limits.reducedShare ?? 0, "reducedShare"),
		);
		this.reduced = limits.reducedMotion ?? false;
	}
	/** Impulses that are kept, also those that are over. */
	get count(): number {
		return this.impulses.length;
	}
	/** Switch reduced motion on or off. It applies to running impulses as well. */
	setReducedMotion(reduced: boolean): void {
		this.reduced = reduced;
	}
	/** Add a push. One without a finite time or strength is left out. */
	add(options: CameraImpulseOptions): void {
		const { time, duration = 0.35, frequency = 11, seed = 1 } = options;
		const strength = Math.min(1, Math.max(0, options.strength ?? 1));
		const [x, y, z] = options.direction ?? [0, 1, 0];
		const length = Math.hypot(x, y, z);
		if (!(Number.isFinite(time) && strength > 0 && duration > 0)) return;
		if (this.impulses.length >= room) this.impulses.shift();
		this.impulses.push({
			time,
			strength,
			direction:
				length > 1e-9 && Number.isFinite(length)
					? [x / length, y / length, z / length]
					: [0, 1, 0],
			duration,
			frequency,
			phase:
				((Math.imul(seed >>> 0, 0x9e3779b1) >>> 0) / 2 ** 32) * Math.PI * 2,
		});
	}
	/** Offset at a time. The result is borrowed: it changes with the next call. */
	sample(time: number): Readonly<CameraOffset> {
		const { position, rotation } = this.offset;
		position.fill(0);
		rotation.fill(0);
		const share = this.reduced ? this.reducedShare : 1;
		if (!share) return this.offset;
		for (const impulse of this.impulses) {
			const age = time - impulse.time;
			if (!(age > 0 && age < impulse.duration)) continue;
			const left = 1 - age / impulse.duration;
			const level =
				impulse.strength * share * left * left * Math.min(1, age / attack);
			const angle = age * impulse.frequency * Math.PI * 2;
			const swing = Math.cos(angle * 0.5);
			for (let i = 0; i < 3; i++) {
				const side = Math.sin(
					angle * (0.8 + 0.23 * i) + impulse.phase * (i + 1),
				);
				position[i] +=
					this.maxOffset *
					level *
					(0.8 * impulse.direction[i] * swing + 0.2 * side);
				rotation[i] += this.maxAngle * level * side * 0.6;
			}
		}
		bound(position, this.maxOffset * share);
		bound(rotation, this.maxAngle * share);
		return this.offset;
	}
	/** Forget impulses that began after a time, when a run continues from there on another course. */
	truncate(time: number): void {
		let kept = 0;
		for (const impulse of this.impulses)
			if (impulse.time <= time) this.impulses[kept++] = impulse;
		this.impulses.length = kept;
	}
	/** Forget every impulse. */
	clear(): void {
		this.impulses.length = 0;
	}
}
