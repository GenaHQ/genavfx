import {
	type ParticleDocument,
	ParticleEffect,
	type ParticlePresetName,
	type ParticleStage,
	ParticleTrail,
	type PlayOptions,
	type Quadruple,
	type TrailOptions,
	type Triple,
} from "../particles";

/** Where the stage sees the origin of the world. */
type Shift = readonly [number, number, number];

/** Floats per particle and per trail vertex. Both start with a world position. */
const particleStride = 16;
const ribbonStride = 13;

/** An effect that takes positions of the shifted world. */
class ShiftedEffect extends ParticleEffect {
	constructor(
		private readonly inner: ParticleEffect,
		private readonly shift: Shift,
	) {
		super(() => {
			throw Error("A shifted effect uses its inner effect");
		}, inner.id);
	}
	override get playing(): boolean {
		return this.inner.playing;
	}
	override place(position: Triple, rotation?: Quadruple): void {
		this.inner.place(moved(position, this.shift), rotation);
	}
	override warp(position: Triple, rotation?: Quadruple): void {
		this.inner.warp(moved(position, this.shift), rotation);
	}
	override setVelocity(velocity: Triple | null): void {
		this.inner.setVelocity(velocity);
	}
	override setStrength(strength: number): void {
		this.inner.setStrength(strength);
	}
	override pause(): void {
		this.inner.pause();
	}
	override resume(): void {
		this.inner.resume();
	}
	override stop(): void {
		this.inner.stop();
	}
	override kill(): void {
		this.inner.kill();
	}
}
/** A trail that takes positions of the shifted world. */
class ShiftedTrail extends ParticleTrail {
	constructor(
		private readonly inner: ParticleTrail,
		private readonly shift: Shift,
	) {
		super(() => {
			throw Error("A shifted trail uses its inner trail");
		}, 0);
	}
	override extend(position: Triple): void {
		this.inner.extend(moved(position, this.shift));
	}
	override cut(): void {
		this.inner.cut();
	}
	override release(): void {
		this.inner.release();
	}
}
const moved = (point: Triple, shift: Shift): Triple => [
	point[0] - shift[0],
	point[1] - shift[1],
	point[2] - shift[2],
];

/**
 * A `ParticleStage` for a world whose origin moves. `rebase` moves everything that plays, without a jump, a streak
 * or a stretched trail, because the stage never sees the shift: positions are converted on the way in and out.
 *
 * Use it in the place of the stage: for `ParticleView.update`, `AttachedEmitter`, `MechanicalEffects` and `play`.
 * Do not also play in the inner stage, whose positions differ after the first shift. The host still owns that stage.
 *
 * A world that scrolls past a fixed player is a shift in every frame.
 */
export class ShiftableStage {
	private readonly shift: [number, number, number] = [0, 0, 0];
	private gravityCenter: { at: Triple; acceleration: number } | null = null;
	private ground: { at: Triple; radius: number } | null = null;
	private particles = new Float32Array(0);
	private vertices = new Float32Array(0);

	/** @param stage Stage to wrap. It must be empty, or its effects count as being in unshifted places. */
	constructor(readonly stage: ParticleStage) {}

	/** Sum of all shifts since the stage was last empty. */
	get offset(): Triple {
		return [this.shift[0], this.shift[1], this.shift[2]];
	}
	/**
	 * The world moved: a thing at `p` is now at `p + offset`. Call it before new positions are passed in that frame.
	 * @throws RangeError for an offset that is not finite.
	 */
	rebase([x, y, z]: Triple): void {
		if (!Number.isFinite(x + y + z)) throw RangeError("offset must be finite");
		this.shift[0] += x;
		this.shift[1] += y;
		this.shift[2] += z;
	}

	/** As `ParticleStage.play`. */
	play(
		effect: ParticlePresetName | (string & {}) | ParticleDocument,
		options: PlayOptions = {},
	): ParticleEffect {
		this.settle();
		const inner = this.stage.play(effect, {
			...options,
			position: moved(options.position ?? [0, 0, 0], this.shift),
		});
		return new ShiftedEffect(inner, this.shift);
	}
	/** As `ParticleStage.trail`. */
	trail(options: TrailOptions = {}): ParticleTrail {
		this.settle();
		return new ShiftedTrail(this.stage.trail(options), this.shift);
	}
	/** As `ParticleStage.define`. */
	define(document: ParticleDocument): void {
		this.stage.define(document);
	}
	/** As `ParticleStage.setBudget`. */
	setBudget(density: number, maxParticles?: number): void {
		this.stage.setBudget(density, maxParticles);
	}
	/** As `ParticleStage.setWind`. */
	setWind(wind: Triple): void {
		this.stage.setWind(wind);
	}
	/** As `ParticleStage.setGravity`. */
	setGravity(gravity: Triple): void {
		this.gravityCenter = null;
		this.stage.setGravity(gravity);
	}
	/** As `ParticleStage.setGravityCenter`. The center moves with the world. */
	setGravityCenter(point: Triple, acceleration = 9.81): void {
		this.gravityCenter = { at: moved(point, this.shift), acceleration };
		this.stage.setGravityCenter(this.gravityCenter.at, acceleration);
	}
	/** As `ParticleStage.setGround`. The ball moves with the world. */
	setGround(point: Triple, radius: number): void {
		this.ground = { at: moved(point, this.shift), radius };
		this.stage.setGround(this.ground.at, radius);
	}
	/** As `ParticleStage.update`. */
	update(seconds: number): Uint32Array {
		return this.stage.update(seconds);
	}
	/** As `ParticleStage.getStatistics`. */
	getStatistics() {
		return this.stage.getStatistics();
	}
	/** As `ParticleStage.clear`. The precision that far shifts cost is restored. */
	clear(): void {
		this.stage.clear();
		this.settle();
	}

	/** Particle stream in the shifted world. It is overwritten by the next call. */
	packets(): Float32Array {
		const source = this.stage.packets();
		if (this.particles.length < source.length)
			this.particles = new Float32Array(roomFor(source.length));
		return this.convert(source, this.particles, particleStride);
	}
	/** As `ParticleStage.strips`. */
	strips(): Uint32Array {
		return this.stage.strips();
	}
	/** Trail vertices in the shifted world. They are overwritten by the next call. */
	ribbons(): Float32Array {
		const source = this.stage.ribbons();
		if (this.vertices.length < source.length)
			this.vertices = new Float32Array(roomFor(source.length));
		return this.convert(source, this.vertices, ribbonStride);
	}

	private convert(source: Float32Array, target: Float32Array, stride: number) {
		target.set(source);
		const [x, y, z] = this.shift;
		for (let i = 0; i < source.length; i += stride) {
			target[i] = source[i] + x;
			target[i + 1] = source[i + 1] + y;
			target[i + 2] = source[i + 2] + z;
		}
		return target.subarray(0, source.length);
	}
	/** While nothing plays, the stage can use world positions again, which keeps the numbers small. */
	private settle() {
		const { shift } = this;
		if (!(shift[0] || shift[1] || shift[2])) return;
		const { effects, particles, trails } = this.stage.getStatistics();

		if (effects || particles || trails) return;
		const back: Triple = [-shift[0], -shift[1], -shift[2]];
		shift[0] = shift[1] = shift[2] = 0;
		const { gravityCenter, ground } = this;
		if (gravityCenter)
			this.setGravityCenter(
				moved(gravityCenter.at, back),
				gravityCenter.acceleration,
			);
		if (ground) this.setGround(moved(ground.at, back), ground.radius);
	}
}
const roomFor = (length: number) =>
	2 ** Math.ceil(Math.log2(Math.max(1024, length)));
