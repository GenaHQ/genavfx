import { Particles } from "./generated/genavfx_wasm.js";
import { type ParticlePresetName, particlePresets } from "./particle-catalog";

export { type ParticlePresetName, particlePresets } from "./particle-catalog";

type Range = [number, number];
type Key = [age: number, value: number];

/** Particle sprites in stream order. The array index is the sprite ID in the packets. */
export const particleSprites = [
	"puff",
	"disc",
	"sparkle",
	"star",
	"ring",
	"square",
	"streak",
	"arc",
	"glow",
	"chunk",
	"heart",
	"paw",
	"cloud",
] as const;

/** Where particles start, in the emitter frame whose surface normal is +Y. */
export type ParticleVolume =
	| { kind: "point" }
	| { kind: "sphere" | "hemisphere" | "disc"; radius: number; inner: number }
	| { kind: "cone"; radius: number; angle: number }
	| { kind: "box"; size: [number, number, number] };

/** One emitter of a `ParticleDocument`. Rust validates the ranges, see `particles.schema.json`. */
export interface ParticleEmitter {
	/** What each particle looks like. `chunk` is a solid that the host scene lights. */
	sprite: (typeof particleSprites)[number];
	/** Orientation: toward the camera, along the velocity, flat on the surface or tumbling. */
	facing: "camera" | "velocity" | "surface" | "tumble";
	/** `world` particles leave the emitter, `local` ones move and turn with it. */
	space: "world" | "local";
	/** Emission volume. */
	volume: ParticleVolume;
	/**
	 * Middle of the volume in the emitter frame, in meters. Like the distance that a particle covers, it grows with the
	 * square root of the strength, so that a burst stays where a rising particle of the same effect ends.
	 */
	offset?: [number, number, number];
	/**
	 * Surface normal particles are born with: the emitter's, or straight out of a sphere, hemisphere or cone.
	 * `lift` and the `surface` facing follow it. Defaults to `emitter`.
	 */
	align?: "emitter" | "volume";
	/**
	 * Keep the height above the gravity center, so that particles glide over a round surface.
	 * Without a gravity center they keep their distance from the emitter origin.
	 */
	cling?: boolean;
	/** On reaching the ground of the stage: pass through, stay there or disappear. Defaults to `none`. */
	contact?: "none" | "rest" | "end";
	/** Particles emitted at once. */
	burst?: number;
	/** Particles per second while running. */
	rate?: number;
	/** Particles per meter travelled while running. */
	perMeter?: number;
	/** Seconds before the emitter starts. */
	delay?: number;
	/** Seconds the emitter runs. Omit it for a burst. */
	duration?: number;
	/** Run until stopped. */
	loop?: boolean;
	/** Seconds a particle lives. */
	lifetime: Range;
	/** Speed along the volume direction. Negative values move inward. */
	speed?: Range;
	/** Speed along the surface normal. */
	lift?: Range;
	/** Speed around the surface normal. */
	swirl?: Range;
	/** Fraction of the emitter velocity added at birth, 0–1. */
	inheritVelocity?: number;
	/** Diameter in meters, or the long side when `aspect` is not 1. */
	size: Range;
	/** Long side divided by the short side. */
	aspect?: number;
	/** Initial roll in radians. */
	angle?: Range;
	/** Angular speed in rad/s. */
	spin?: Range;
	/** Multiplier of the stage gravity. */
	gravity?: number;
	/** Linear drag per second. */
	drag?: number;
	/** Rotation about the emitter normal in rad/s. */
	orbit?: number;
	/** Acceleration toward the emitter origin. */
	attract?: number;
	/** Response to the stage wind. */
	wind?: number;
	/** Smooth noise acceleration. */
	turbulence?: { strength: number; frequency: number };
	/** One to eight `#RRGGBB` colors picked at random. */
	colors: string[];
	/** Color reached at the end of life. */
	endColor?: string;
	/**
	 * Tint over life as up to eight `[age, "#RRGGBB"]` keys, multiplied with the color of the particle. Use `#ffffff`
	 * in `colors` to see it as it is, and other colors or a palette of `play` to vary it.
	 */
	colorCurve?: [age: number, color: string][];
	/** Multiplier of the linear color. */
	intensity?: number;
	/** 0 covers what is behind it, 1 only adds light. */
	additive?: number;
	/** Size multiplier over life. */
	sizeCurve?: Key[];
	/** Opacity over life. */
	opacityCurve?: Key[];
}

/** Particle effect document. Separate from the Studio `Effect` and the Lab `DocumentVFX`. */
export interface ParticleDocument {
	/** Format version. */
	schemaVersion: "1.0";
	/** Identifier of 1–64 lowercase letters, digits or hyphens. */
	id: string;
	/** Display name. */
	name: string;
	/** Catalog category. */
	category: string;
	/** One to sixteen emitters that play together. Use `delay` for sequences. */
	emitters: ParticleEmitter[];
}

/** XYZ values, such as an array or the result of `Vector3.toArray()`. */
export type Triple = readonly [number, number, number];
/** XYZW quaternion. */
export type Quadruple = readonly [number, number, number, number];

/** Options of `ParticleStage.play`. */
export interface PlayOptions {
	/** World position in meters. Defaults to the origin. */
	position?: Triple;
	/** World direction the effect stands on, such as a contact normal. Defaults to +Y. Need not be unit length. */
	normal?: Triple;
	/** World rotation, used instead of `normal`. */
	rotation?: Quadruple;
	/** Uniform size multiplier. */
	scale?: number;
	/** Energy, 0–8. Multiplies counts and, by its square root, speeds. */
	strength?: number;
	/** Palette of `#RRGGBB` colors that replaces the authored one in every emitter. */
	colors?: readonly string[];
	/** Unsigned 32-bit seed. By default every call gets the next seed of the stage. */
	seed?: number;
	/**
	 * Share of the authored particles, 0–1. Unlike `strength` it leaves the speeds alone, so it suits an effect that is
	 * far away. Defaults to 1.
	 */
	density?: number;
	/** Ignore the density and the limit of `ParticleStage.setBudget`. For the few effects that must be seen. */
	essential?: boolean;
}

/** Options of `ParticleStage.trail`. */
export interface TrailOptions {
	/** Width at the newest point in meters. Defaults to 0.3. */
	width?: number;
	/** Seconds a point stays visible. Defaults to 0.4. */
	lifetime?: number;
	/** Smallest distance between stored points in meters. Defaults to 0.08. */
	spacing?: number;
	/** Largest number of stored points, 2–256. Defaults to 48. */
	points?: number;
	/** `#RRGGBB` at the newest point. Defaults to white. */
	color?: string;
	/** `#RRGGBB` at the oldest point. Defaults to `color`. */
	endColor?: string;
	/** Opacity at the newest point. Defaults to 0.8. */
	opacity?: number;
	/** 0 covers, 1 only adds light. Defaults to 0. */
	additive?: number;
}

function packed(color: string): number {
	if (!/^#[0-9a-f]{6}$/i.test(color))
		throw RangeError(`Invalid color ${color}`);
	return Number.parseInt(color.slice(1), 16);
}

/** Shortest rotation from +Y to a direction. */
function rotationFrom([x, y, z]: Triple): Quadruple {
	const length = Math.hypot(x, y, z);
	if (!(length > 1e-9)) throw RangeError("normal must not be zero");
	const w = 1 + y / length;
	if (w < 1e-6) return [1, 0, 0, 0];
	const q = [z / length, 0, -x / length, w];
	const size = Math.hypot(...q);
	return [q[0] / size, 0, q[2] / size, w / size];
}

/** One playing effect. Methods do nothing once it has finished. */
export class ParticleEffect {
	/** Use `ParticleStage.play`. */
	constructor(
		private readonly world: () => Particles,
		/** Handle reported by `ParticleStage.update` when the effect ends. */
		readonly id: number,
	) {}
	/** Whether the effect still emits or has living particles. */
	get playing(): boolean {
		return this.world().playing(this.id);
	}
	/** Follow a moving object. World-space particles that already left stay where they are. */
	place(position: Triple, rotation: Quadruple = [0, 0, 0, 1]): void {
		this.world().place(this.id, new Float32Array([...position, ...rotation]));
	}
	/**
	 * Move without travelling, for a respawn, a rebuild or a replay seek. The jump gives no velocity, no
	 * `perMeter` particles and no particles on the way. Local particles move with the effect.
	 */
	warp(position: Triple, rotation: Quadruple = [0, 0, 0, 1]): void {
		this.world().warp(this.id, new Float32Array([...position, ...rotation]));
	}
	/**
	 * Give the world velocity of the emitter point in m/s. New particles inherit it as it is through
	 * `inheritVelocity`, instead of the distance between two updates divided by the time. For a point on a
	 * turning body it is the linear velocity plus angular velocity × arm, counted once, see `pointVelocity`.
	 * `perMeter` still follows the distance moved. `null` returns to the derived velocity.
	 */
	setVelocity(velocity: Triple | null): void {
		this.world().velocity(this.id, new Float32Array(velocity ?? []));
	}
	/**
	 * Change the energy, 0–8, for particles emitted from now on. Counts scale with it and speeds with its
	 * square root. At 0 nothing is emitted.
	 */
	setStrength(strength: number): void {
		this.world().strength(this.id, strength);
	}
	/** Change the share of the authored particles, 0–1, for particles emitted from now on. Speeds stay. */
	setDensity(density: number): void {
		this.world().density(this.id, density);
	}
	/**
	 * Suspend emission. Living particles finish, and the effect keeps its slot until `resume`, `stop` or `kill`.
	 */
	pause(): void {
		this.world().pause(this.id);
	}
	/** Continue after `pause`. Nothing is owed for the time or the distance in between. */
	resume(): void {
		this.world().resume(this.id);
	}
	/** Stop emitting. Living particles finish and the slot is freed. */
	stop(): void {
		this.world().stop(this.id);
	}
	/** Remove the effect and its particles at once. */
	kill(): void {
		this.world().kill(this.id);
	}
}

/** A fading ribbon behind a moving point. */
export class ParticleTrail {
	/** Use `ParticleStage.trail`. */
	constructor(
		private readonly world: () => Particles,
		private readonly id: number,
	) {}
	/** Add the current world position. Call once per frame before `ParticleStage.update`. */
	extend(position: Triple): void {
		this.world().extendTrail(this.id, ...position);
	}
	/** Break the ribbon, for example when the object teleports. */
	cut(): void {
		this.world().cutTrail(this.id);
	}
	/** Let the ribbon fade out and free it. */
	release(): void {
		this.world().releaseTrail(this.id);
	}
}

/**
 * Pooled particle effects and trails for gameplay. The simulation runs in Wasm and knows nothing about a renderer.
 * Load the module with `createRuntime` or `createParticleStage` first. Invalid documents and values are thrown as strings.
 */
export class ParticleStage {
	private readonly owned = new Particles();
	private readonly definitions = new Map<string, number>();
	private disposed = false;
	private seed = 1;
	/** Multiplier of the time passed to `update`. Use 0 to pause and values below 1 for slow motion. */
	timeScale = 1;
	private readonly world = (): Particles => {
		if (this.disposed) throw Error("Particle stage disposed");
		return this.owned;
	};

	/** Use `createParticleStage`, which loads the module and passes its memory. */
	constructor(private readonly memory: WebAssembly.Memory) {}

	/** Validate and store a document under its id, replacing an earlier one with the same id. */
	define(document: ParticleDocument): void {
		const id = this.world().define(JSON.stringify(document));
		const previous = this.definitions.get(document.id);
		if (previous) this.world().undefine(previous);
		this.definitions.set(document.id, id);
	}
	/**
	 * Start an effect by the id of a bundled or defined document, or from a document, which is defined on first use.
	 * One-shot effects free themselves. Keep the result to stop or move a looping one.
	 */
	play(
		effect: ParticlePresetName | (string & {}) | ParticleDocument,
		options: PlayOptions = {},
	): ParticleEffect {
		const name = typeof effect === "string" ? effect : effect.id;
		if (!this.definitions.has(name)) {
			const document =
				typeof effect === "string"
					? particlePresets[effect as ParticlePresetName]
					: effect;
			if (!document) throw RangeError(`Unknown particle effect ${name}`);
			this.define(document);
		}
		const { position = [0, 0, 0], normal, colors, scale = 1 } = options;
		const rotation = options.rotation ?? rotationFrom(normal ?? [0, 1, 0]);
		const palette = colors?.map(packed);
		const seed = options.seed ?? this.seed++;
		const world = this.world();
		const id = world.play(
			this.definitions.get(name) as number,
			new Float32Array([...position, ...rotation]),
			scale,
			options.strength ?? 1,
			seed,
		);
		if (palette) world.tint(id, new Uint32Array(palette));
		const { density = 1, essential = false } = options;
		if (density !== 1)
			try {
				world.density(id, density);
			} catch (error) {
				world.kill(id);
				throw error;
			}
		if (essential) world.essential(id, true);
		return new ParticleEffect(this.world, id);
	}
	/** Start a ribbon that follows the points given to `ParticleTrail.extend`. */
	trail(options: TrailOptions = {}): ParticleTrail {
		const color = options.color ?? "#ffffff";
		const id = this.world().trail(
			options.width ?? 0.3,
			options.lifetime ?? 0.4,
			options.spacing ?? 0.08,
			options.opacity ?? 0.8,
			options.additive ?? 0,
			options.points ?? 48,
			packed(color),
			packed(options.endColor ?? color),
		);
		return new ParticleTrail(this.world, id);
	}
	/** Set gravity in m/s². Living particles react at once. */
	setGravity([x, y, z]: Triple): void {
		this.world().gravity(x, y, z);
	}
	/**
	 * Pull particles toward a world point instead of along one direction, for example on a small planet.
	 * `setGravity` returns to a direction.
	 * @param point World position of the center.
	 * @param acceleration Pull in m/s² at any distance.
	 */
	setGravityCenter([x, y, z]: Triple, acceleration = 9.81): void {
		this.world().gravityCenter(x, y, z, acceleration);
	}
	/**
	 * Set a ball that particles with a `contact` land on, such as a planet or a hill.
	 * @param radius Radius in meters. 0 removes the ground.
	 */
	setGround([x, y, z]: Triple, radius: number): void {
		this.world().ground(x, y, z, radius);
	}
	/** Set wind in m/s², felt by emitters with a `wind` response. */
	setWind([x, y, z]: Triple): void {
		this.world().wind(x, y, z);
	}
	/**
	 * Limit the work.
	 * @param density Share of the authored particles to emit, 0–1.
	 * @param maxParticles Largest number alive. Particles above it are dropped and counted.
	 */
	setBudget(density: number, maxParticles = 10000): void {
		this.world().budget(density, maxParticles);
	}
	/**
	 * Advance by elapsed seconds and rebuild the streams.
	 * @returns Handles of the effects that ended.
	 */
	update(seconds: number): Uint32Array {
		const world = this.world();
		world.update(Math.min(10, Math.max(0, seconds * this.timeScale)));
		return world.finished();
	}
	/** Borrowed particle stream, 16 floats each. Consume it before the next call into Wasm. */
	packets(): Float32Array {
		const world = this.world();
		return new Float32Array(
			this.memory.buffer,
			world.packetPointer(),
			world.packetLength(),
		);
	}
	/** Vertex count of each trail strip. Read it before `ribbons`. */
	strips(): Uint32Array {
		return this.world().strips();
	}
	/** Borrowed trail vertices, 13 floats each. Consume them before the next call into Wasm. */
	ribbons(): Float32Array {
		const world = this.world();
		return new Float32Array(
			this.memory.buffer,
			world.ribbonPointer(),
			world.ribbonLength(),
		);
	}
	/** Playing effects, living particles, trails, and particles dropped by the limit so far. */
	getStatistics() {
		const [effects, particles, trails, dropped] = this.world().statistics();
		return { effects, particles, trails, dropped };
	}
	/** Remove every effect, particle and trail, for example between levels. Definitions stay. */
	clear(): void {
		this.world().clear();
	}
	/** Free the Wasm memory. Safe to call more than once. */
	dispose(): void {
		if (this.disposed) return;
		this.owned.free();
		this.disposed = true;
	}
}
