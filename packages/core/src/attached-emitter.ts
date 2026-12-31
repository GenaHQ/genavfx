import { type ParticlePresetName, particlePresets } from "./particle-catalog";
import type {
	ParticleDocument,
	ParticleEffect,
	ParticleStage,
	ParticleTrail,
	PlayOptions,
	Quadruple,
	TrailOptions,
	Triple,
} from "./particles";

/** Id of a bundled or defined effect, or a document, as `ParticleStage.play` takes it. */
export type ParticleSource =
	ParticlePresetName | (string & {}) | ParticleDocument;

/** World pose of a mount, such as a socket on a moving part. */
export interface MountPose {
	/** World position in meters. */
	position: Triple;
	/** World rotation as an XYZW quaternion. */
	rotation: Quadruple;
	/** Scale along the mount axes. A negative value mirrors that axis. Defaults to 1. */
	scale?: Triple;
}

/**
 * Returns the current world pose of a mount, or `null` while the mount does not exist.
 * The result is read at once, so the same object may be returned every time.
 */
export type MountSource = () => MountPose | null | undefined;

/** Motion of the rigid body that carries a mount, in world space. */
export interface BodyMotion {
	/** Velocity of the point `center` in m/s. */
	linear: Triple;
	/** Angular velocity in rad/s, as a vector along the axis of rotation. */
	angular: Triple;
	/** World point that `linear` is measured at, usually the center of mass. */
	center: Triple;
}

/** Options of `AttachedEmitter`. */
export interface AttachedEmitterOptions
	extends Omit<PlayOptions, "position" | "normal" | "rotation"> {
	/** Emitter point in the mount frame, in meters before the mount scale. Defaults to the mount origin. */
	offset?: Triple;
	/**
	 * Direction in the mount frame that the effect stands on, like `normal` of `play`. It need not be unit length.
	 * A direction of zero length or one that is not finite gives the +Y axis of the mount. Defaults to +Y.
	 */
	direction?: Triple;
	/**
	 * Share of a velocity given to `update` that particles can inherit, 0–1. The `inheritVelocity` of each
	 * emitter applies on top. It has no effect while the stage derives the velocity. Defaults to 1.
	 */
	inherit?: number;
	/** Emit from the first update. With `false` the emitter waits for `start`. Defaults to true. */
	autoStart?: boolean;
	/** Also draw a ribbon behind the emitter point. It counts toward the 64 trails of a stage. */
	trail?: TrailOptions;
}

/** Options of `AttachedEmitter.burst`. */
export interface BurstOptions
	extends Omit<PlayOptions, "position" | "normal" | "rotation"> {
	/** Point in the mount frame. Defaults to the offset of the emitter. */
	offset?: Triple;
	/** Direction in the mount frame. Defaults to the direction of the emitter. */
	direction?: Triple;
	/** World velocity of the point in m/s, for emitters with `inheritVelocity`. */
	velocity?: Triple;
}

/**
 * World velocity of a point on a rigid body: `linear + angular × arm`. Give the result to
 * `AttachedEmitter.update` or `ParticleEffect.setVelocity`. The stage then uses it as it is, so the turning of the
 * body is counted once. Do not add it to a velocity taken from the movement of the point itself, which already
 * contains the turning.
 * @param linear Velocity of the reference point of the body in m/s, usually of its center of mass.
 * @param angular Angular velocity in rad/s, as a world vector along the axis of rotation.
 * @param arm World vector from the reference point to the point.
 */
export function pointVelocity(
	linear: Triple,
	angular: Triple,
	arm: Triple,
): [number, number, number] {
	return [
		linear[0] + angular[1] * arm[2] - angular[2] * arm[1],
		linear[1] + angular[2] * arm[0] - angular[0] * arm[2],
		linear[2] + angular[0] * arm[1] - angular[1] * arm[0],
	];
}

const up: Triple = [0, 1, 0];
const origin: Triple = [0, 0, 0];
const real = (value: number) => Number.isFinite(value);

/**
 * World pose of an effect on a mount: the mount pose, then the offset, then the direction.
 * Writes XYZ into `at` and an XYZW quaternion whose +Y is the direction into `turn`.
 * @returns False for a pose that is not finite.
 */
function locate(
	mount: MountPose,
	offset: Triple,
	direction: Triple,
	at: number[],
	turn: number[],
): boolean {
	const { position, rotation, scale } = mount;
	const sx = scale ? scale[0] : 1;
	const sy = scale ? scale[1] : 1;
	const sz = scale ? scale[2] : 1;
	const size = Math.hypot(rotation[0], rotation[1], rotation[2], rotation[3]);
	if (!(size > 1e-6 && real(size) && real(sx) && real(sy) && real(sz)))
		return false;
	const qx = rotation[0] / size;
	const qy = rotation[1] / size;
	const qz = rotation[2] / size;
	const qw = rotation[3] / size;
	// The offset in mount axes, then turned by the mount.
	const ox = offset[0] * sx;
	const oy = offset[1] * sy;
	const oz = offset[2] * sz;
	const tx = 2 * (qy * oz - qz * oy);
	const ty = 2 * (qz * ox - qx * oz);
	const tz = 2 * (qx * oy - qy * ox);
	at[0] = position[0] + ox + qw * tx + qy * tz - qz * ty;
	at[1] = position[1] + oy + qw * ty + qz * tx - qx * tz;
	at[2] = position[2] + oz + qw * tz + qx * ty - qy * tx;
	// A mirrored mount mirrors the direction as well.
	let x = direction[0] * sx;
	let y = direction[1] * sy;
	let z = direction[2] * sz;
	let length = Math.hypot(x, y, z);
	if (!(length > 1e-9 && real(length))) {
		x = z = 0;
		y = sy < 0 ? -1 : 1;
		length = 1;
	}
	// Shortest rotation from +Y to the direction, applied before the rotation of the mount.
	const w = 1 + y / length;
	const norm = Math.hypot(z / length, x / length, w);
	const ax = w < 1e-6 ? 1 : z / length / norm;
	const az = w < 1e-6 ? 0 : -x / length / norm;
	const aw = w < 1e-6 ? 0 : w / norm;
	turn[0] = qw * ax + qx * aw + qy * az;
	turn[1] = qy * aw - qx * az + qz * ax;
	turn[2] = qw * az - qy * ax + qz * aw;
	turn[3] = qw * aw - qx * ax - qz * az;
	return real(at[0]) && real(at[1]) && real(at[2]);
}

/** Whether an effect runs until it is stopped. Ids that are not bundled count as looping. */
function loops(source: ParticleSource): boolean {
	const document =
		typeof source === "string"
			? particlePresets[source as ParticlePresetName]
			: source;
	return !document || document.emitters.some((emitter) => emitter.loop);
}

/**
 * Keeps one effect on a mount that moves, turns, disappears and returns. The host supplies the world pose of the
 * mount through a callback and calls `update` once per frame before `ParticleStage.update`. The emitter converts
 * mount pose, offset and direction to one world pose and gives it to the stage. Everything else, such as physics
 * and when to emit, stays in the host.
 *
 * A looping effect is started again when it is gone, for example after `ParticleStage.clear`. An effect without
 * a looping emitter plays once per `start` and follows the mount meanwhile. Use `burst` for one-shots that
 * stay where they began.
 */
export class AttachedEmitter {
	/**
	 * `offset`, `direction` and `inherit` can be changed while the emitter runs. `scale`, `colors`, `seed`,
	 * `density`, `essential` and `trail` apply when the effect next starts. Change the strength with `setStrength`.
	 */
	readonly options: AttachedEmitterOptions;
	private effect: ParticleEffect | null = null;
	private ribbon: ParticleTrail | null = null;
	private source: MountSource | null;
	private wanted: boolean;
	private emitting = false;
	private present = false;
	/** The next placement must not count as travel. */
	private jumped = true;
	private supplied = false;
	private ended = false;
	private readonly looping: boolean;
	private readonly at: [number, number, number] = [0, 0, 0];
	private readonly turn: [number, number, number, number] = [0, 0, 0, 1];

	/**
	 * @param effect Id or document of the effect, usually a looping one.
	 * @param mount Callback with the world pose of the mount, or `null` to attach later.
	 * @throws RangeError for a strength outside 0–8 or an inherited share outside 0–1.
	 */
	constructor(
		private readonly stage: Pick<ParticleStage, "play" | "trail">,
		private readonly effectSource: ParticleSource,
		mount: MountSource | null,
		options: AttachedEmitterOptions = {},
	) {
		const { strength = 1, inherit = 1 } = options;
		if (!(strength >= 0 && strength <= 8))
			throw RangeError("strength must be 0–8");
		if (!(inherit >= 0 && inherit <= 1))
			throw RangeError("inherit must be 0–1");
		this.options = { ...options };
		this.source = mount;
		this.wanted = options.autoStart ?? true;
		this.looping = loops(effectSource);
	}

	/** World position of the emitter point at the last update. Borrowed: copy it to keep it. */
	get position(): Triple {
		return this.at;
	}
	/** World rotation of the effect at the last update, with +Y along the direction. Borrowed. */
	get rotation(): Quadruple {
		return this.turn;
	}
	/** Whether the mount existed at the last update. */
	get attached(): boolean {
		return this.present;
	}
	/** Whether the emitter emits when its mount exists. False after `stop` and once a one-shot has ended. */
	get running(): boolean {
		return this.wanted && !this.ended;
	}
	/** The mount source, or `null` after `detach`. */
	get mount(): MountSource | null {
		return this.source;
	}

	/**
	 * Follow the mount. Call once per frame before `ParticleStage.update`, also while the time is paused.
	 * @param motion World velocity of the emitter point in m/s, or the motion of the body that carries the mount,
	 * from which the velocity of the point follows. Without it the stage derives the velocity from the distance
	 * between updates. Use one or the other for a mount and never their sum.
	 */
	update(motion?: Triple | BodyMotion): void {
		if (this.ended) return;
		const { offset = origin, direction = up } = this.options;
		const pose = this.source?.();
		if (!pose || !locate(pose, offset, direction, this.at, this.turn)) {
			this.leave();
			return;
		}
		this.present = true;
		const jumped = this.jumped;
		this.jumped = false;
		if (!this.effect?.playing) {
			if (this.effect) this.lost();
			if (!this.wanted) return;
			const { scale, strength, colors, seed, density, essential } =
				this.options;
			this.effect = this.stage.play(this.effectSource, {
				position: this.at,
				rotation: this.turn,
				scale,
				strength,
				colors,
				seed,
				density,
				essential,
			});
			this.emitting = true;
			this.supplied = false;
		} else if (jumped) this.effect.warp(this.at, this.turn);
		else this.effect.place(this.at, this.turn);
		this.sync();
		const velocity = this.velocityOf(motion);
		if (velocity || this.supplied) this.effect.setVelocity(velocity);
		this.supplied = velocity !== null;
		if (!this.options.trail || !this.wanted) return;
		this.ribbon ??= this.stage.trail(this.options.trail);
		if (jumped) this.ribbon.cut();
		this.ribbon.extend(this.at);
	}

	/**
	 * Emit again after `stop`. Nothing is owed for the time in between. An effect without a looping emitter
	 * plays once more from its beginning, and what is left of its last play finishes where it is.
	 */
	start(): void {
		if (this.ended) return;
		this.wanted = true;
		if (!this.looping && this.effect) {
			this.effect.stop();
			this.effect = null;
			this.emitting = false;
		}
		this.sync();
	}
	/** Stop emitting until `start`. Living particles finish, and the effect keeps following its mount. */
	stop(): void {
		this.wanted = false;
		this.sync();
		this.ribbon?.cut();
	}
	/**
	 * Change the energy of the effect, 0–8, for example with a throttle or the slip of a wheel.
	 * Counts scale with it and speeds with its square root. At 0 nothing is emitted.
	 * @throws RangeError for a value outside 0–8.
	 */
	setStrength(strength: number): void {
		if (!(strength >= 0 && strength <= 8))
			throw RangeError("strength must be 0–8");
		if (strength === this.options.strength) return;
		this.options.strength = strength;
		if (!this.ended) this.effect?.setStrength(strength);
	}
	/**
	 * Play a one-shot effect at the mount, such as sparks when a part snaps in. It does not follow the mount.
	 * @returns The effect, or `null` while the mount does not exist.
	 */
	burst(
		effect: ParticleSource,
		options: BurstOptions = {},
	): ParticleEffect | null {
		const {
			offset = this.options.offset ?? origin,
			direction = this.options.direction ?? up,
			velocity,
			...rest
		} = options;
		const pose = this.ended ? null : this.source?.();
		const position: [number, number, number] = [0, 0, 0];
		const rotation: [number, number, number, number] = [0, 0, 0, 1];
		if (!pose || !locate(pose, offset, direction, position, rotation))
			return null;
		const played = this.stage.play(effect, { ...rest, position, rotation });
		if (velocity) played.setVelocity(velocity);
		return played;
	}
	/**
	 * Stop following. Emission pauses and the effect stays at its last pose, so world particles keep the places
	 * they had and nothing snaps or leaves a streak. `attach` continues.
	 */
	detach(): void {
		this.source = null;
		this.leave();
	}
	/** Follow another mount, or the same one again. The move to it does not count as travel. */
	attach(mount: MountSource): void {
		this.source = mount;
		this.jumped = true;
		this.ribbon?.cut();
	}
	/**
	 * Call after the mount jumped: a teleport, a respawn, a rebuild or a replay seek. The next update moves the
	 * effect without travel, so no velocity, no `perMeter` particles and no ribbon come from the jump.
	 */
	reset(): void {
		this.jumped = true;
		this.ribbon?.cut();
	}
	/**
	 * End for good, but let living particles and the ribbon finish. Their slots free themselves.
	 * Use it when a part is removed during play. The emitter cannot be used afterwards.
	 */
	release(): void {
		this.end(false);
	}
	/**
	 * Remove the effect and its particles at once and forget the mount. The ribbon fades out. Safe to call more
	 * than once, and after the stage was cleared or disposed.
	 */
	dispose(): void {
		this.end(true);
	}

	private end(now: boolean) {
		if (this.ended) return;
		this.ended = true;
		this.source = null;
		this.present = false;
		const { effect, ribbon } = this;
		this.effect = this.ribbon = null;
		try {
			if (now) effect?.kill();
			else effect?.stop();
			ribbon?.release();
		} catch {
			// The stage was disposed, and its effects with it.
		}
	}
	/** The effect is gone: a one-shot ended, or the stage was cleared. */
	private lost() {
		this.effect = null;
		this.emitting = false;
		// A cleared stage has no ribbons either.
		this.ribbon?.release();
		this.ribbon = null;
		if (!this.looping) this.wanted = false;
	}
	/** The mount is gone: pause where the effect is. */
	private leave() {
		this.present = false;
		if (!this.jumped) this.ribbon?.cut();
		this.jumped = true;
		this.sync();
	}
	/** Make the stage effect emit exactly while the emitter runs on an existing mount. */
	private sync() {
		const emit = this.wanted && this.present;
		if (!this.effect || emit === this.emitting) return;
		if (emit) this.effect.resume();
		else this.effect.pause();
		this.emitting = emit;
	}
	private velocityOf(motion?: Triple | BodyMotion): Triple | null {
		if (!motion) return null;
		const { inherit = 1 } = this.options;
		const [x, y, z] =
			"linear" in motion
				? pointVelocity(motion.linear, motion.angular, [
						this.at[0] - motion.center[0],
						this.at[1] - motion.center[1],
						this.at[2] - motion.center[2],
					])
				: motion;
		return [x * inherit, y * inherit, z * inherit];
	}
}
