/* tslint:disable */
/* eslint-disable */

/**
 * Validated multi-layer composition.
 */
export class Composition {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Parses and validates a JSON composition of up to 64 KiB. Fails when it is invalid.
     */
    constructor(json: string);
    /**
     * Samples all active layers at `seconds` into a new array of 17 floats per instance.
     *
     * Values are geometry ID, primitive ID, XYZ position, XYZW quaternion, XYZ scale, linear RGB,
     * opacity and quality tier. Fails when `seconds` is negative or not finite.
     */
    seek(seconds: number): Float32Array;
    /**
     * Returns the composition as compact JSON.
     */
    serialize(): string;
}

/**
 * A flock with a borrowed output stream of 8 floats per member.
 */
export class Flock {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Sets the goals from XYZ triples.
     */
    goals(values: Float32Array | number[]): void;
    /**
     * Creates members around XYZ.
     */
    constructor(count: number, x: number, y: number, z: number, radius: number, seed: number);
    /**
     * Throws members within `reach` of XYZ away.
     */
    scatter(x: number, y: number, z: number, reach: number, speed: number): void;
    /**
     * Length of the stream in floats.
     */
    streamLength(): number;
    /**
     * Byte offset of the stream.
     */
    streamPointer(): number;
    /**
     * Sets speed, agility, sight, separation, alignment, cohesion, attraction, reach, orbit,
     * wander and the XYZ drift, in this order.
     */
    style(values: Float32Array | number[]): void;
    /**
     * Advances by up to one second.
     */
    update(seconds: number): void;
}

/**
 * Pool of particle effects and trails with borrowed output streams.
 *
 * The streams are read through pointers into WebAssembly memory. Read them before the next call
 * into WebAssembly, which may move them or grow the memory.
 */
export class Particles {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Sets the emitted share, 0–1, and the largest number of living particles.
     */
    budget(density: number, limit: number): void;
    /**
     * Removes every effect, particle and trail.
     */
    clear(): void;
    /**
     * Breaks a trail, for example after a teleport.
     */
    cutTrail(id: number): void;
    /**
     * Validates and stores a particle document and returns its definition handle.
     */
    define(json: string): number;
    /**
     * Changes the share of the authored particles that an effect emits, 0–1. Returns false when it
     * has finished.
     */
    density(id: number, density: number): boolean;
    /**
     * Lets an effect ignore the budget of the stage. Returns false when it has finished.
     */
    essential(id: number, essential: boolean): boolean;
    /**
     * Adds the current position of the followed object to a trail.
     */
    extendTrail(id: number, x: number, y: number, z: number): boolean;
    /**
     * Handles of effects that ended since the last call.
     */
    finished(): Uint32Array;
    /**
     * Pulls particles toward XYZ with one acceleration in m/s² instead of along a direction.
     */
    gravityCenter(x: number, y: number, z: number, acceleration: number): void;
    /**
     * Sets gravity in m/s².
     */
    gravity(x: number, y: number, z: number): void;
    /**
     * Sets the ball that particles with a `contact` land on. A radius of zero removes it.
     */
    ground(x: number, y: number, z: number, radius: number): void;
    /**
     * Removes an effect and its particles at once.
     */
    kill(id: number): void;
    /**
     * Creates an empty stage with gravity (0, −9.81, 0).
     */
    constructor();
    /**
     * Length of the particle stream in floats.
     */
    packetLength(): number;
    /**
     * Byte offset of the particle stream, 16 floats per particle.
     */
    packetPointer(): number;
    /**
     * Suspends emission and keeps the slot. Returns false when the effect has finished.
     */
    pause(id: number): boolean;
    /**
     * Moves an effect to XYZ and an XYZW quaternion. Returns false when it has finished.
     */
    place(id: number, pose: Float32Array | number[]): boolean;
    /**
     * Starts an effect from XYZ and an XYZW quaternion and returns its handle.
     */
    play(definition: number, pose: Float32Array | number[], scale: number, strength: number, seed: number): number;
    /**
     * Whether an effect is still playing.
     */
    playing(id: number): boolean;
    /**
     * Lets a trail fade out and frees it afterwards.
     */
    releaseTrail(id: number): void;
    /**
     * Continues emission after `pause`. Returns false when the effect has finished.
     */
    resume(id: number): boolean;
    /**
     * Length of the trail vertices in floats.
     */
    ribbonLength(): number;
    /**
     * Byte offset of the trail vertices, 13 floats each.
     */
    ribbonPointer(): number;
    /**
     * Playing effects, living particles, trails and particles dropped so far.
     */
    statistics(): Uint32Array;
    /**
     * Stops emitting and lets living particles finish.
     */
    stop(id: number): boolean;
    /**
     * Changes the energy of a playing effect, 0–8. Returns false when it has finished.
     */
    strength(id: number, strength: number): boolean;
    /**
     * Vertex count of each trail strip.
     */
    strips(): Uint32Array;
    /**
     * Replaces the palette of one effect with packed `0xRRGGBB` colors.
     */
    tint(id: number, colors: Uint32Array | number[]): boolean;
    /**
     * Creates a trail from width, lifetime, spacing, opacity, additivity, point limit and two
     * packed `0xRRGGBB` colors.
     */
    trail(width: number, lifetime: number, spacing: number, opacity: number, additive: number, points: number, head: number, tail: number): number;
    /**
     * Removes a definition. Playing effects continue.
     */
    undefine(id: number): void;
    /**
     * Advances by 0–10 seconds and rebuilds the streams.
     */
    update(seconds: number): void;
    /**
     * Validates a particle document and returns it as normalized JSON without storing it.
     */
    validate(json: string): string;
    /**
     * Sets the world velocity that new particles inherit from XYZ in m/s. An empty slice derives
     * it again from the distance per update. Returns false when the effect has finished.
     */
    velocity(id: number, velocity: Float32Array | number[]): boolean;
    /**
     * Moves an effect to XYZ and an XYZW quaternion without travel: no velocity and no `perMeter`
     * particles come from the jump. Returns false when it has finished.
     */
    warp(id: number, pose: Float32Array | number[]): boolean;
    /**
     * Sets wind in m/s².
     */
    wind(x: number, y: number, z: number): void;
}

/**
 * A single local survival run.
 */
export class SurvivalRun {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Apply movement and one-shot requests.
     */
    advance(dt: number, x: number, z: number, dash: boolean, cast: boolean): void;
    /**
     * Select an upgrade.
     */
    choose(slot: number): void;
    /**
     * Read the current render state as JSON.
     */
    frame(): string;
    /**
     * Choose a hero, basic attack and ultimate by their catalog indices.
     */
    constructor(hero: number, normal: number, ultimate: number);
}

/**
 * Playback world with up to 256 compiled definitions and 256 live instances.
 *
 * Handles are positive integers that are never reused within a world. An instance keeps its handle
 * after it stops or finishes, until it is destroyed.
 */
export class World {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Number of instances rendered by the last update.
     */
    active(): number;
    /**
     * Validates and stores an effect document and returns its definition handle.
     *
     * Fails when the document is invalid or 256 definitions are already stored.
     */
    compile(json: string): number;
    /**
     * Number of live instances, including stopped and finished ones.
     */
    count(): number;
    /**
     * Number of instances outside the view frustum in the last update.
     */
    culled(): number;
    /**
     * Destroys an instance and returns its slot to the pool. Unknown handles are ignored.
     */
    destroy(id: number): void;
    /**
     * Length of the packet buffer in 32-bit floats, a multiple of 10.
     */
    length(): number;
    /**
     * Creates an empty world with full quality limits and no view.
     */
    constructor();
    /**
     * Number of particles generated by the last update, excluding strip vertices.
     */
    particles(): number;
    /**
     * Byte offset of the packet buffer in WebAssembly linear memory.
     *
     * The buffer belongs to the world and holds 32-bit floats, 10 per packet. Read it before the next
     * call into WebAssembly, which may rewrite or move it, or grow memory and detach existing views.
     */
    pointer(): number;
    /**
     * Sets the global limits used from the next `update`.
     *
     * `tier` is the highest detail tier, 0 low to 3 ultra. `max_particles` is 0–512000 and `max_active`,
     * the number of instances rendered per update, is 1–256. Fails outside these ranges or when more
     * than `max_active` live instances have priority 1–3.
     */
    policy(tier: number, max_particles: number, max_active: number): void;
    /**
     * Number of free instance slots kept for reuse.
     */
    pooled(): number;
    /**
     * Sets the priority of an instance, from 1 (most important) to 7.
     *
     * Lower values are processed first, then older instances. Priorities 1–3 ignore view-based detail
     * reduction but not culling. Fails for an unknown instance, a value outside 1–7, or when priorities
     * 1–3 would exceed the instance limit.
     */
    priority(id: number, value: number): void;
    /**
     * Number of instances rendered below full detail in the last update.
     */
    reduced(): number;
    /**
     * Removes a definition. Live instances keep playing. Unknown handles are ignored.
     */
    release(id: number): void;
    /**
     * Resets an instance to time 0 and resumes it if stopped.
     *
     * Fails when the instance is unknown.
     */
    restart(id: number): void;
    /**
     * Number of times a pooled slot has been reused since the world was created.
     */
    reused(): number;
    /**
     * Changes one parameter of an instance without affecting its definition or other instances.
     *
     * `key` is `color` (`#RRGGBB`), `intensity` (0–3) or `emission` (integer 1–2000). Packets change
     * after the next `update`. Fails for an unknown instance, key or invalid value.
     */
    set(id: number, key: string, value: string): void;
    /**
     * Number of instances left out of the last update by the instance limit.
     */
    skipped(): number;
    /**
     * Creates an instance of definition `def` at a world position in meters and returns its handle.
     *
     * The instance starts at time 0 with priority 4. Without `seed` it uses the seed of the document.
     * Packets appear after the next `update`. Fails when 256 instances are live, the position is not
     * finite or the definition is unknown.
     */
    spawn(def: number, x: number, y: number, z: number, seed?: number | null): number;
    /**
     * Hides an instance from later updates and freezes its clock. The instance stays live.
     *
     * Fails when the instance is unknown.
     */
    stop(id: number): void;
    /**
     * Advances the clocks and rebuilds the packet buffer and per-update counters.
     *
     * Adds `seconds` to each clock, or sets every clock to `seconds` when `absolute` is true. Looping
     * effects wrap and others finish at their duration. Stopped instances are skipped. Culled and
     * skipped instances still advance. Fails unless `seconds` is within 0–86400 inclusive.
     */
    update(seconds: number, absolute: boolean): void;
    /**
     * Validates an effect document and returns it as normalized JSON without storing it.
     *
     * Fails when the document is invalid.
     */
    validate(json: string): string;
    /**
     * Sets the camera used for culling and detail reduction from the next `update`.
     *
     * `matrix` is the 16-element column-major WebGL projection times view matrix, `x`, `y`, `z` the camera
     * position in meters and `height` the viewport height in physical pixels. An empty matrix removes
     * the view. Fails for another matrix length, non-finite values or a height that is not positive.
     */
    view(matrix: Float32Array | number[], x: number, y: number, z: number, height: number): void;
}

/**
 * Resolve ordered time, X, Z and element groups into reaction and expiry pairs.
 */
export function floorContacts(contacts: Float64Array | number[]): Float64Array;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_composition_free: (a: number, b: number) => void;
    readonly __wbg_flock_free: (a: number, b: number) => void;
    readonly __wbg_particles_free: (a: number, b: number) => void;
    readonly __wbg_survivalrun_free: (a: number, b: number) => void;
    readonly __wbg_world_free: (a: number, b: number) => void;
    readonly composition_new: (a: number, b: number) => [number, number, number];
    readonly composition_seek: (a: number, b: number) => [number, number, number, number];
    readonly composition_serialize: (a: number) => [number, number, number, number];
    readonly flock_goals: (a: number, b: number, c: number) => [number, number];
    readonly flock_new: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number];
    readonly flock_scatter: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly flock_streamLength: (a: number) => number;
    readonly flock_streamPointer: (a: number) => number;
    readonly flock_style: (a: number, b: number, c: number) => [number, number];
    readonly flock_update: (a: number, b: number) => void;
    readonly floorContacts: (a: number, b: number) => [number, number];
    readonly particles_budget: (a: number, b: number, c: number) => [number, number];
    readonly particles_clear: (a: number) => void;
    readonly particles_cutTrail: (a: number, b: number) => void;
    readonly particles_define: (a: number, b: number, c: number) => [number, number, number];
    readonly particles_density: (a: number, b: number, c: number) => [number, number, number];
    readonly particles_essential: (a: number, b: number, c: number) => number;
    readonly particles_extendTrail: (a: number, b: number, c: number, d: number, e: number) => [number, number, number];
    readonly particles_finished: (a: number) => [number, number];
    readonly particles_gravity: (a: number, b: number, c: number, d: number) => [number, number];
    readonly particles_gravityCenter: (a: number, b: number, c: number, d: number, e: number) => [number, number];
    readonly particles_ground: (a: number, b: number, c: number, d: number, e: number) => [number, number];
    readonly particles_kill: (a: number, b: number) => void;
    readonly particles_new: () => number;
    readonly particles_packetLength: (a: number) => number;
    readonly particles_packetPointer: (a: number) => number;
    readonly particles_pause: (a: number, b: number) => number;
    readonly particles_place: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly particles_play: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number, number];
    readonly particles_playing: (a: number, b: number) => number;
    readonly particles_releaseTrail: (a: number, b: number) => void;
    readonly particles_resume: (a: number, b: number) => number;
    readonly particles_ribbonLength: (a: number) => number;
    readonly particles_ribbonPointer: (a: number) => number;
    readonly particles_statistics: (a: number) => [number, number];
    readonly particles_stop: (a: number, b: number) => number;
    readonly particles_strength: (a: number, b: number, c: number) => [number, number, number];
    readonly particles_strips: (a: number) => [number, number];
    readonly particles_tint: (a: number, b: number, c: number, d: number) => number;
    readonly particles_trail: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => [number, number, number];
    readonly particles_undefine: (a: number, b: number) => void;
    readonly particles_update: (a: number, b: number) => [number, number];
    readonly particles_validate: (a: number, b: number, c: number) => [number, number, number, number];
    readonly particles_velocity: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly particles_warp: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly particles_wind: (a: number, b: number, c: number, d: number) => [number, number];
    readonly survivalrun_advance: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly survivalrun_choose: (a: number, b: number) => void;
    readonly survivalrun_frame: (a: number) => [number, number];
    readonly survivalrun_new: (a: number, b: number, c: number) => number;
    readonly world_active: (a: number) => number;
    readonly world_compile: (a: number, b: number, c: number) => [number, number, number];
    readonly world_count: (a: number) => number;
    readonly world_culled: (a: number) => number;
    readonly world_destroy: (a: number, b: number) => void;
    readonly world_length: (a: number) => number;
    readonly world_new: () => number;
    readonly world_particles: (a: number) => number;
    readonly world_pointer: (a: number) => number;
    readonly world_policy: (a: number, b: number, c: number, d: number) => [number, number];
    readonly world_pooled: (a: number) => number;
    readonly world_priority: (a: number, b: number, c: number) => [number, number];
    readonly world_reduced: (a: number) => number;
    readonly world_release: (a: number, b: number) => void;
    readonly world_restart: (a: number, b: number) => [number, number];
    readonly world_reused: (a: number) => number;
    readonly world_set: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly world_skipped: (a: number) => number;
    readonly world_spawn: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number];
    readonly world_stop: (a: number, b: number) => [number, number];
    readonly world_update: (a: number, b: number, c: number) => [number, number];
    readonly world_validate: (a: number, b: number, c: number) => [number, number, number, number];
    readonly world_view: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number];
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
