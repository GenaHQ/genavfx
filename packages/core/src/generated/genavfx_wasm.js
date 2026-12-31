/* @ts-self-types="./genavfx_wasm.d.ts" */

/**
 * Validated multi-layer composition.
 */
export class Composition {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        CompositionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_composition_free(ptr, 0);
    }
    /**
     * Parses and validates a JSON composition of up to 64 KiB. Fails when it is invalid.
     * @param {string} json
     */
    constructor(json) {
        const ptr0 = passStringToWasm0(json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.composition_new(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        this.__wbg_ptr = ret[0];
        CompositionFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * Samples all active layers at `seconds` into a new array of 17 floats per instance.
     *
     * Values are geometry ID, primitive ID, XYZ position, XYZW quaternion, XYZ scale, linear RGB,
     * opacity and quality tier. Fails when `seconds` is negative or not finite.
     * @param {number} seconds
     * @returns {Float32Array}
     */
    seek(seconds) {
        const ret = wasm.composition_seek(this.__wbg_ptr, seconds);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Returns the composition as compact JSON.
     * @returns {string}
     */
    serialize() {
        let deferred2_0;
        let deferred2_1;
        try {
            const ret = wasm.composition_serialize(this.__wbg_ptr);
            var ptr1 = ret[0];
            var len1 = ret[1];
            if (ret[3]) {
                ptr1 = 0; len1 = 0;
                throw takeFromExternrefTable0(ret[2]);
            }
            deferred2_0 = ptr1;
            deferred2_1 = len1;
            return getStringFromWasm0(ptr1, len1);
        } finally {
            wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
        }
    }
}
if (Symbol.dispose) Composition.prototype[Symbol.dispose] = Composition.prototype.free;

/**
 * A flock with a borrowed output stream of 8 floats per member.
 */
export class Flock {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        FlockFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_flock_free(ptr, 0);
    }
    /**
     * Sets the goals from XYZ triples.
     * @param {Float32Array | number[]} values
     */
    goals(values) {
        const ptr0 = passArrayF32ToWasm0(values, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.flock_goals(this.__wbg_ptr, ptr0, len0);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Creates members around XYZ.
     * @param {number} count
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @param {number} radius
     * @param {number} seed
     */
    constructor(count, x, y, z, radius, seed) {
        const ret = wasm.flock_new(count, x, y, z, radius, seed);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        this.__wbg_ptr = ret[0];
        FlockFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * Throws members within `reach` of XYZ away.
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @param {number} reach
     * @param {number} speed
     */
    scatter(x, y, z, reach, speed) {
        wasm.flock_scatter(this.__wbg_ptr, x, y, z, reach, speed);
    }
    /**
     * Length of the stream in floats.
     * @returns {number}
     */
    streamLength() {
        const ret = wasm.flock_streamLength(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Byte offset of the stream.
     * @returns {number}
     */
    streamPointer() {
        const ret = wasm.flock_streamPointer(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Sets speed, agility, sight, separation, alignment, cohesion, attraction, reach, orbit,
     * wander and the XYZ drift, in this order.
     * @param {Float32Array | number[]} values
     */
    style(values) {
        const ptr0 = passArrayF32ToWasm0(values, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.flock_style(this.__wbg_ptr, ptr0, len0);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Advances by up to one second.
     * @param {number} seconds
     */
    update(seconds) {
        wasm.flock_update(this.__wbg_ptr, seconds);
    }
}
if (Symbol.dispose) Flock.prototype[Symbol.dispose] = Flock.prototype.free;

/**
 * Pool of particle effects and trails with borrowed output streams.
 *
 * The streams are read through pointers into WebAssembly memory. Read them before the next call
 * into WebAssembly, which may move them or grow the memory.
 */
export class Particles {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ParticlesFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_particles_free(ptr, 0);
    }
    /**
     * Sets the emitted share, 0–1, and the largest number of living particles.
     * @param {number} density
     * @param {number} limit
     */
    budget(density, limit) {
        const ret = wasm.particles_budget(this.__wbg_ptr, density, limit);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Removes every effect, particle and trail.
     */
    clear() {
        wasm.particles_clear(this.__wbg_ptr);
    }
    /**
     * Breaks a trail, for example after a teleport.
     * @param {number} id
     */
    cutTrail(id) {
        wasm.particles_cutTrail(this.__wbg_ptr, id);
    }
    /**
     * Validates and stores a particle document and returns its definition handle.
     * @param {string} json
     * @returns {number}
     */
    define(json) {
        const ptr0 = passStringToWasm0(json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.particles_define(this.__wbg_ptr, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * Changes the share of the authored particles that an effect emits, 0–1. Returns false when it
     * has finished.
     * @param {number} id
     * @param {number} density
     * @returns {boolean}
     */
    density(id, density) {
        const ret = wasm.particles_density(this.__wbg_ptr, id, density);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] !== 0;
    }
    /**
     * Lets an effect ignore the budget of the stage. Returns false when it has finished.
     * @param {number} id
     * @param {boolean} essential
     * @returns {boolean}
     */
    essential(id, essential) {
        const ret = wasm.particles_essential(this.__wbg_ptr, id, essential);
        return ret !== 0;
    }
    /**
     * Adds the current position of the followed object to a trail.
     * @param {number} id
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {boolean}
     */
    extendTrail(id, x, y, z) {
        const ret = wasm.particles_extendTrail(this.__wbg_ptr, id, x, y, z);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] !== 0;
    }
    /**
     * Handles of effects that ended since the last call.
     * @returns {Uint32Array}
     */
    finished() {
        const ret = wasm.particles_finished(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Pulls particles toward XYZ with one acceleration in m/s² instead of along a direction.
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @param {number} acceleration
     */
    gravityCenter(x, y, z, acceleration) {
        const ret = wasm.particles_gravityCenter(this.__wbg_ptr, x, y, z, acceleration);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Sets gravity in m/s².
     * @param {number} x
     * @param {number} y
     * @param {number} z
     */
    gravity(x, y, z) {
        const ret = wasm.particles_gravity(this.__wbg_ptr, x, y, z);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Sets the ball that particles with a `contact` land on. A radius of zero removes it.
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @param {number} radius
     */
    ground(x, y, z, radius) {
        const ret = wasm.particles_ground(this.__wbg_ptr, x, y, z, radius);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Removes an effect and its particles at once.
     * @param {number} id
     */
    kill(id) {
        wasm.particles_kill(this.__wbg_ptr, id);
    }
    /**
     * Creates an empty stage with gravity (0, −9.81, 0).
     */
    constructor() {
        const ret = wasm.particles_new();
        this.__wbg_ptr = ret;
        ParticlesFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * Length of the particle stream in floats.
     * @returns {number}
     */
    packetLength() {
        const ret = wasm.particles_packetLength(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Byte offset of the particle stream, 16 floats per particle.
     * @returns {number}
     */
    packetPointer() {
        const ret = wasm.particles_packetPointer(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Suspends emission and keeps the slot. Returns false when the effect has finished.
     * @param {number} id
     * @returns {boolean}
     */
    pause(id) {
        const ret = wasm.particles_pause(this.__wbg_ptr, id);
        return ret !== 0;
    }
    /**
     * Moves an effect to XYZ and an XYZW quaternion. Returns false when it has finished.
     * @param {number} id
     * @param {Float32Array | number[]} pose
     * @returns {boolean}
     */
    place(id, pose) {
        const val2 = +id;
        const ptr0 = passArrayF32ToWasm0(pose, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.particles_place(this.__wbg_ptr, val2, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] !== 0;
    }
    /**
     * Starts an effect from XYZ and an XYZW quaternion and returns its handle.
     * @param {number} definition
     * @param {Float32Array | number[]} pose
     * @param {number} scale
     * @param {number} strength
     * @param {number} seed
     * @returns {number}
     */
    play(definition, pose, scale, strength, seed) {
        const val2 = +definition;
        const val3 = +scale;
        const val4 = +strength;
        const val5 = +seed;
        const ptr0 = passArrayF32ToWasm0(pose, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.particles_play(this.__wbg_ptr, val2, ptr0, len0, val3, val4, val5);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * Whether an effect is still playing.
     * @param {number} id
     * @returns {boolean}
     */
    playing(id) {
        const ret = wasm.particles_playing(this.__wbg_ptr, id);
        return ret !== 0;
    }
    /**
     * Lets a trail fade out and frees it afterwards.
     * @param {number} id
     */
    releaseTrail(id) {
        wasm.particles_releaseTrail(this.__wbg_ptr, id);
    }
    /**
     * Continues emission after `pause`. Returns false when the effect has finished.
     * @param {number} id
     * @returns {boolean}
     */
    resume(id) {
        const ret = wasm.particles_resume(this.__wbg_ptr, id);
        return ret !== 0;
    }
    /**
     * Length of the trail vertices in floats.
     * @returns {number}
     */
    ribbonLength() {
        const ret = wasm.particles_ribbonLength(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Byte offset of the trail vertices, 13 floats each.
     * @returns {number}
     */
    ribbonPointer() {
        const ret = wasm.particles_ribbonPointer(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Playing effects, living particles, trails and particles dropped so far.
     * @returns {Uint32Array}
     */
    statistics() {
        const ret = wasm.particles_statistics(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Stops emitting and lets living particles finish.
     * @param {number} id
     * @returns {boolean}
     */
    stop(id) {
        const ret = wasm.particles_stop(this.__wbg_ptr, id);
        return ret !== 0;
    }
    /**
     * Changes the energy of a playing effect, 0–8. Returns false when it has finished.
     * @param {number} id
     * @param {number} strength
     * @returns {boolean}
     */
    strength(id, strength) {
        const ret = wasm.particles_strength(this.__wbg_ptr, id, strength);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] !== 0;
    }
    /**
     * Vertex count of each trail strip.
     * @returns {Uint32Array}
     */
    strips() {
        const ret = wasm.particles_strips(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Replaces the palette of one effect with packed `0xRRGGBB` colors.
     * @param {number} id
     * @param {Uint32Array | number[]} colors
     * @returns {boolean}
     */
    tint(id, colors) {
        const val2 = +id;
        const ptr0 = passArray32ToWasm0(colors, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.particles_tint(this.__wbg_ptr, val2, ptr0, len0);
        return ret !== 0;
    }
    /**
     * Creates a trail from width, lifetime, spacing, opacity, additivity, point limit and two
     * packed `0xRRGGBB` colors.
     * @param {number} width
     * @param {number} lifetime
     * @param {number} spacing
     * @param {number} opacity
     * @param {number} additive
     * @param {number} points
     * @param {number} head
     * @param {number} tail
     * @returns {number}
     */
    trail(width, lifetime, spacing, opacity, additive, points, head, tail) {
        const ret = wasm.particles_trail(this.__wbg_ptr, width, lifetime, spacing, opacity, additive, points, head, tail);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * Removes a definition. Playing effects continue.
     * @param {number} id
     */
    undefine(id) {
        wasm.particles_undefine(this.__wbg_ptr, id);
    }
    /**
     * Advances by 0–10 seconds and rebuilds the streams.
     * @param {number} seconds
     */
    update(seconds) {
        const ret = wasm.particles_update(this.__wbg_ptr, seconds);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Validates a particle document and returns it as normalized JSON without storing it.
     * @param {string} json
     * @returns {string}
     */
    validate(json) {
        let deferred3_0;
        let deferred3_1;
        try {
            const ptr0 = passStringToWasm0(json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.particles_validate(this.__wbg_ptr, ptr0, len0);
            var ptr2 = ret[0];
            var len2 = ret[1];
            if (ret[3]) {
                ptr2 = 0; len2 = 0;
                throw takeFromExternrefTable0(ret[2]);
            }
            deferred3_0 = ptr2;
            deferred3_1 = len2;
            return getStringFromWasm0(ptr2, len2);
        } finally {
            wasm.__wbindgen_free(deferred3_0, deferred3_1, 1);
        }
    }
    /**
     * Sets the world velocity that new particles inherit from XYZ in m/s. An empty slice derives
     * it again from the distance per update. Returns false when the effect has finished.
     * @param {number} id
     * @param {Float32Array | number[]} velocity
     * @returns {boolean}
     */
    velocity(id, velocity) {
        const val2 = +id;
        const ptr0 = passArrayF32ToWasm0(velocity, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.particles_velocity(this.__wbg_ptr, val2, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] !== 0;
    }
    /**
     * Moves an effect to XYZ and an XYZW quaternion without travel: no velocity and no `perMeter`
     * particles come from the jump. Returns false when it has finished.
     * @param {number} id
     * @param {Float32Array | number[]} pose
     * @returns {boolean}
     */
    warp(id, pose) {
        const val2 = +id;
        const ptr0 = passArrayF32ToWasm0(pose, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.particles_warp(this.__wbg_ptr, val2, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] !== 0;
    }
    /**
     * Sets wind in m/s².
     * @param {number} x
     * @param {number} y
     * @param {number} z
     */
    wind(x, y, z) {
        const ret = wasm.particles_wind(this.__wbg_ptr, x, y, z);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
}
if (Symbol.dispose) Particles.prototype[Symbol.dispose] = Particles.prototype.free;

/**
 * A single local survival run.
 */
export class SurvivalRun {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SurvivalRunFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_survivalrun_free(ptr, 0);
    }
    /**
     * Apply movement and one-shot requests.
     * @param {number} dt
     * @param {number} x
     * @param {number} z
     * @param {boolean} dash
     * @param {boolean} cast
     */
    advance(dt, x, z, dash, cast) {
        wasm.survivalrun_advance(this.__wbg_ptr, dt, x, z, dash, cast);
    }
    /**
     * Select an upgrade.
     * @param {number} slot
     */
    choose(slot) {
        wasm.survivalrun_choose(this.__wbg_ptr, slot);
    }
    /**
     * Read the current render state as JSON.
     * @returns {string}
     */
    frame() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.survivalrun_frame(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Choose a hero, basic attack and ultimate by their catalog indices.
     * @param {number} hero
     * @param {number} normal
     * @param {number} ultimate
     */
    constructor(hero, normal, ultimate) {
        const ret = wasm.survivalrun_new(hero, normal, ultimate);
        this.__wbg_ptr = ret;
        SurvivalRunFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
}
if (Symbol.dispose) SurvivalRun.prototype[Symbol.dispose] = SurvivalRun.prototype.free;

/**
 * Playback world with up to 256 compiled definitions and 256 live instances.
 *
 * Handles are positive integers that are never reused within a world. An instance keeps its handle
 * after it stops or finishes, until it is destroyed.
 */
export class World {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        WorldFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_world_free(ptr, 0);
    }
    /**
     * Number of instances rendered by the last update.
     * @returns {number}
     */
    active() {
        const ret = wasm.world_active(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Validates and stores an effect document and returns its definition handle.
     *
     * Fails when the document is invalid or 256 definitions are already stored.
     * @param {string} json
     * @returns {number}
     */
    compile(json) {
        const ptr0 = passStringToWasm0(json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.world_compile(this.__wbg_ptr, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * Number of live instances, including stopped and finished ones.
     * @returns {number}
     */
    count() {
        const ret = wasm.world_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Number of instances outside the view frustum in the last update.
     * @returns {number}
     */
    culled() {
        const ret = wasm.world_culled(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Destroys an instance and returns its slot to the pool. Unknown handles are ignored.
     * @param {number} id
     */
    destroy(id) {
        wasm.world_destroy(this.__wbg_ptr, id);
    }
    /**
     * Length of the packet buffer in 32-bit floats, a multiple of 10.
     * @returns {number}
     */
    length() {
        const ret = wasm.world_length(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Creates an empty world with full quality limits and no view.
     */
    constructor() {
        const ret = wasm.world_new();
        this.__wbg_ptr = ret;
        WorldFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * Number of particles generated by the last update, excluding strip vertices.
     * @returns {number}
     */
    particles() {
        const ret = wasm.world_particles(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Byte offset of the packet buffer in WebAssembly linear memory.
     *
     * The buffer belongs to the world and holds 32-bit floats, 10 per packet. Read it before the next
     * call into WebAssembly, which may rewrite or move it, or grow memory and detach existing views.
     * @returns {number}
     */
    pointer() {
        const ret = wasm.world_pointer(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Sets the global limits used from the next `update`.
     *
     * `tier` is the highest detail tier, 0 low to 3 ultra. `max_particles` is 0–512000 and `max_active`,
     * the number of instances rendered per update, is 1–256. Fails outside these ranges or when more
     * than `max_active` live instances have priority 1–3.
     * @param {number} tier
     * @param {number} max_particles
     * @param {number} max_active
     */
    policy(tier, max_particles, max_active) {
        const ret = wasm.world_policy(this.__wbg_ptr, tier, max_particles, max_active);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Number of free instance slots kept for reuse.
     * @returns {number}
     */
    pooled() {
        const ret = wasm.world_pooled(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Sets the priority of an instance, from 1 (most important) to 7.
     *
     * Lower values are processed first, then older instances. Priorities 1–3 ignore view-based detail
     * reduction but not culling. Fails for an unknown instance, a value outside 1–7, or when priorities
     * 1–3 would exceed the instance limit.
     * @param {number} id
     * @param {number} value
     */
    priority(id, value) {
        const ret = wasm.world_priority(this.__wbg_ptr, id, value);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Number of instances rendered below full detail in the last update.
     * @returns {number}
     */
    reduced() {
        const ret = wasm.world_reduced(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Removes a definition. Live instances keep playing. Unknown handles are ignored.
     * @param {number} id
     */
    release(id) {
        wasm.world_release(this.__wbg_ptr, id);
    }
    /**
     * Resets an instance to time 0 and resumes it if stopped.
     *
     * Fails when the instance is unknown.
     * @param {number} id
     */
    restart(id) {
        const ret = wasm.world_restart(this.__wbg_ptr, id);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Number of times a pooled slot has been reused since the world was created.
     * @returns {number}
     */
    reused() {
        const ret = wasm.world_reused(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Changes one parameter of an instance without affecting its definition or other instances.
     *
     * `key` is `color` (`#RRGGBB`), `intensity` (0–3) or `emission` (integer 1–2000). Packets change
     * after the next `update`. Fails for an unknown instance, key or invalid value.
     * @param {number} id
     * @param {string} key
     * @param {string} value
     */
    set(id, key, value) {
        const val3 = +id;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passStringToWasm0(key, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passStringToWasm0(value, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.world_set(this.__wbg_ptr, val3, ptr0, len0, ptr1, len1);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Number of instances left out of the last update by the instance limit.
     * @returns {number}
     */
    skipped() {
        const ret = wasm.world_skipped(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Creates an instance of definition `def` at a world position in meters and returns its handle.
     *
     * The instance starts at time 0 with priority 4. Without `seed` it uses the seed of the document.
     * Packets appear after the next `update`. Fails when 256 instances are live, the position is not
     * finite or the definition is unknown.
     * @param {number} def
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @param {number | null} [seed]
     * @returns {number}
     */
    spawn(def, x, y, z, seed) {
        const ret = wasm.world_spawn(this.__wbg_ptr, def, x, y, z, isLikeNone(seed) ? Number.MAX_SAFE_INTEGER : (seed) >>> 0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * Hides an instance from later updates and freezes its clock. The instance stays live.
     *
     * Fails when the instance is unknown.
     * @param {number} id
     */
    stop(id) {
        const ret = wasm.world_stop(this.__wbg_ptr, id);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Advances the clocks and rebuilds the packet buffer and per-update counters.
     *
     * Adds `seconds` to each clock, or sets every clock to `seconds` when `absolute` is true. Looping
     * effects wrap and others finish at their duration. Stopped instances are skipped. Culled and
     * skipped instances still advance. Fails unless `seconds` is within 0–86400 inclusive.
     * @param {number} seconds
     * @param {boolean} absolute
     */
    update(seconds, absolute) {
        const ret = wasm.world_update(this.__wbg_ptr, seconds, absolute);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Validates an effect document and returns it as normalized JSON without storing it.
     *
     * Fails when the document is invalid.
     * @param {string} json
     * @returns {string}
     */
    validate(json) {
        let deferred3_0;
        let deferred3_1;
        try {
            const ptr0 = passStringToWasm0(json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.world_validate(this.__wbg_ptr, ptr0, len0);
            var ptr2 = ret[0];
            var len2 = ret[1];
            if (ret[3]) {
                ptr2 = 0; len2 = 0;
                throw takeFromExternrefTable0(ret[2]);
            }
            deferred3_0 = ptr2;
            deferred3_1 = len2;
            return getStringFromWasm0(ptr2, len2);
        } finally {
            wasm.__wbindgen_free(deferred3_0, deferred3_1, 1);
        }
    }
    /**
     * Sets the camera used for culling and detail reduction from the next `update`.
     *
     * `matrix` is the 16-element column-major WebGL projection times view matrix, `x`, `y`, `z` the camera
     * position in meters and `height` the viewport height in physical pixels. An empty matrix removes
     * the view. Fails for another matrix length, non-finite values or a height that is not positive.
     * @param {Float32Array | number[]} matrix
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @param {number} height
     */
    view(matrix, x, y, z, height) {
        const val2 = +x;
        const val3 = +y;
        const val4 = +z;
        const val5 = +height;
        const ptr0 = passArrayF32ToWasm0(matrix, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.world_view(this.__wbg_ptr, ptr0, len0, val2, val3, val4, val5);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
}
if (Symbol.dispose) World.prototype[Symbol.dispose] = World.prototype.free;

/**
 * Resolve ordered time, X, Z and element groups into reaction and expiry pairs.
 * @param {Float64Array | number[]} contacts
 * @returns {Float64Array}
 */
export function floorContacts(contacts) {
    const ptr0 = passArrayF64ToWasm0(contacts, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.floorContacts(ptr0, len0);
    var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
    return v2;
}
function __wbg_get_imports() {
    const import0 = {
        __proto__: null,
        __wbg___wbindgen_throw_4c88d8bf264fd984: function(arg0, arg1) {
            throw new Error(getStringFromWasm0(arg0, arg1));
        },
        __wbindgen_generic_0000000000000001: function(arg0, arg1) {
            // Cast intrinsic for `Ref(String) -> Externref`.
            const ret = getStringFromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_init_externref_table: function() {
            const table = wasm.__wbindgen_externrefs;
            table.set(0, undefined);
            table.set(1024, undefined);
            table.set(1025, null);
            table.set(1026, true);
            table.set(1027, false);
        },
    };
    return {
        __proto__: null,
        "./genavfx_wasm_bg.js": import0,
    };
}

const CompositionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_composition_free(ptr, 1));
const FlockFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_flock_free(ptr, 1));
const ParticlesFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_particles_free(ptr, 1));
const SurvivalRunFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_survivalrun_free(ptr, 1));
const WorldFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_world_free(ptr, 1));

function getArrayF32FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getFloat32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

function getArrayF64FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getFloat64ArrayMemory0().subarray(ptr / 8, ptr / 8 + len);
}

function getArrayU32FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

let cachedFloat32ArrayMemory0 = null;
function getFloat32ArrayMemory0() {
    if (cachedFloat32ArrayMemory0 === null || cachedFloat32ArrayMemory0.byteLength === 0) {
        cachedFloat32ArrayMemory0 = new Float32Array(wasm.memory.buffer);
    }
    return cachedFloat32ArrayMemory0;
}

let cachedFloat64ArrayMemory0 = null;
function getFloat64ArrayMemory0() {
    if (cachedFloat64ArrayMemory0 === null || cachedFloat64ArrayMemory0.byteLength === 0) {
        cachedFloat64ArrayMemory0 = new Float64Array(wasm.memory.buffer);
    }
    return cachedFloat64ArrayMemory0;
}

function getStringFromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return decodeText(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}

let cachedUint32ArrayMemory0 = null;
function getUint32ArrayMemory0() {
    if (cachedUint32ArrayMemory0 === null || cachedUint32ArrayMemory0.byteLength === 0) {
        cachedUint32ArrayMemory0 = new Uint32Array(wasm.memory.buffer);
    }
    return cachedUint32ArrayMemory0;
}

let cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
        cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
}

function isLikeNone(x) {
    return x === undefined || x === null;
}

function passArray32ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 4, 4) >>> 0;
    getUint32ArrayMemory0().set(arg, ptr / 4);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArrayF32ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 4, 4) >>> 0;
    getFloat32ArrayMemory0().set(arg, ptr / 4);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArrayF64ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 8, 8) >>> 0;
    getFloat64ArrayMemory0().set(arg, ptr / 8);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passStringToWasm0(arg, malloc, realloc) {
    if (realloc === undefined) {
        const buf = cachedTextEncoder.encode(arg);
        const ptr = malloc(buf.length, 1) >>> 0;
        getUint8ArrayMemory0().subarray(ptr, ptr + buf.length).set(buf);
        WASM_VECTOR_LEN = buf.length;
        return ptr;
    }

    let len = arg.length;
    let ptr = malloc(len, 1) >>> 0;

    const mem = getUint8ArrayMemory0();

    let offset = 0;

    for (; offset < len; offset++) {
        const code = arg.charCodeAt(offset);
        if (code > 0x7F) break;
        mem[ptr + offset] = code;
    }
    if (offset !== len) {
        if (offset !== 0) {
            arg = arg.slice(offset);
        }
        ptr = realloc(ptr, len, len = offset + arg.length * 3, 1) >>> 0;
        const view = getUint8ArrayMemory0().subarray(ptr + offset, ptr + len);
        const ret = cachedTextEncoder.encodeInto(arg, view);

        offset += ret.written;
        ptr = realloc(ptr, len, offset, 1) >>> 0;
    }

    WASM_VECTOR_LEN = offset;
    return ptr;
}

function takeFromExternrefTable0(idx) {
    const value = wasm.__wbindgen_externrefs.get(idx);
    wasm.__externref_table_dealloc(idx);
    return value;
}

let cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
cachedTextDecoder.decode();
const MAX_SAFARI_DECODE_BYTES = 2146435072;
let numBytesDecoded = 0;
function decodeText(bytes) {
    numBytesDecoded += bytes.length;
    if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
        cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
        cachedTextDecoder.decode();
        numBytesDecoded = bytes.length;
    }
    return cachedTextDecoder.decode(bytes);
}

const cachedTextEncoder = new TextEncoder();

if (!('encodeInto' in cachedTextEncoder)) {
    cachedTextEncoder.encodeInto = function (arg, view) {
        const buf = cachedTextEncoder.encode(arg);
        view.set(buf);
        return {
            read: arg.length,
            written: buf.length
        };
    };
}

let WASM_VECTOR_LEN = 0;

let wasmModule, wasmInstance, wasm;
function __wbg_finalize_init(instance, module) {
    wasmInstance = instance;
    wasm = instance.exports;
    wasmModule = module;
    cachedFloat32ArrayMemory0 = null;
    cachedFloat64ArrayMemory0 = null;
    cachedUint32ArrayMemory0 = null;
    cachedUint8ArrayMemory0 = null;
    wasm.__wbindgen_start();
    return wasm;
}

async function __wbg_load(module, imports) {
    if (typeof Response === 'function' && module instanceof Response) {
        if (!module.ok) {
            throw new Error(`failed to fetch Wasm: ${module.status} ${module.statusText} fetching '${module.url}'`);
        }

        if (typeof WebAssembly.instantiateStreaming === 'function') {
            try {
                return await WebAssembly.instantiateStreaming(module, imports);
            } catch (e) {
                const validResponse = expectedResponseType(module.type);

                if (validResponse && module.headers.get('Content-Type') !== 'application/wasm') {
                    console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);

                } else { throw e; }
            }
        }

        const bytes = await module.arrayBuffer();
        return await WebAssembly.instantiate(bytes, imports);
    } else {
        const instance = await WebAssembly.instantiate(module, imports);

        if (instance instanceof WebAssembly.Instance) {
            return { instance, module };
        } else {
            return instance;
        }
    }

    function expectedResponseType(type) {
        switch (type) {
            case 'basic': case 'cors': case 'default': return true;
        }
        return false;
    }
}

function initSync(module) {
    if (wasm !== undefined) return wasm;


    if (module !== undefined) {
        if (Object.getPrototypeOf(module) === Object.prototype) {
            ({module} = module)
        } else {
            console.warn('using deprecated parameters for `initSync()`; pass a single object instead')
        }
    }

    const imports = __wbg_get_imports();
    if (!(module instanceof WebAssembly.Module)) {
        module = new WebAssembly.Module(module);
    }
    const instance = new WebAssembly.Instance(module, imports);
    return __wbg_finalize_init(instance, module);
}

let __wbg_init_promise;
async function __wbg_init(module_or_path) {
    if (wasm !== undefined) return wasm;
    if (__wbg_init_promise === undefined) {
        __wbg_init_promise = __wbg_init_once(module_or_path);
        __wbg_init_promise.catch(() => { __wbg_init_promise = undefined; });
    }
    return __wbg_init_promise;
}

async function __wbg_init_once(module_or_path) {

    if (module_or_path !== undefined) {
        if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
            ({module_or_path} = module_or_path)
        } else {
            console.warn('using deprecated parameters for the initialization function; pass a single object instead')
        }
    }

    if (module_or_path === undefined) {
        module_or_path = new URL('genavfx_wasm_bg.wasm', import.meta.url);
    }
    const imports = __wbg_get_imports();

    if (typeof module_or_path === 'string' || (typeof Request === 'function' && module_or_path instanceof Request) || (typeof URL === 'function' && module_or_path instanceof URL)) {
        module_or_path = fetch(module_or_path);
    }

    const { instance, module } = await __wbg_load(await module_or_path, imports);

    return __wbg_finalize_init(instance, module);
}

export { initSync, __wbg_init as default };
