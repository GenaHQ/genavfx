import { type Camera, Color, type ColorRepresentation, Object3D } from "three";
import { seeded } from "../temporal/temporal-effect";
import { aura } from "./aura";
import { beam } from "./beam";
import { bolt } from "./bolt";
import { burst } from "./burst";
import { chain, chainPoints } from "./chain";
import { cone } from "./cone";
import { field } from "./field";
import { guard } from "./guard";
import { gust } from "./gust";
import { ring } from "./ring";
import {
	EXTRA,
	FORM,
	PLACE,
	PoolHandle,
	type PoolOptions,
	SkillPool,
	TINT,
} from "./skill-pool";
import {
	writeAura,
	writeBeam,
	writeBolt,
	writeCone,
	writeField,
	writeGuard,
	writePoint,
	writeTelegraph,
} from "./skill-poses";
import type {
	AuraOptions,
	AuraPose,
	BeamOptions,
	BeamPose,
	BoltOptions,
	BoltPose,
	BurstOptions,
	ChainOptions,
	ConeOptions,
	ConePose,
	FieldOptions,
	FieldPose,
	GuardOptions,
	GuardPose,
	GustOptions,
	RingOptions,
	SkillEffectsOptions,
	SkillHandle,
	SkillPoint,
	SkillQuality,
	SkillStatistics,
	SlashOptions,
	TelegraphOptions,
	TelegraphPose,
	TimedOptions,
} from "./skill-types";
import { slash } from "./slash";
import { telegraph } from "./telegraph";

const levels: Readonly<Record<SkillQuality, number>> = {
	off: -1,
	low: 0,
	medium: 1,
	high: 2,
};
/** Numbers that the shaders know the kinds by. */
const ringKinds = { dust: 0, shock: 1, energy: 2, frost: 3 } as const;
const burstKinds = { goo: 0, ice: 1, spark: 2, shell: 3, star: 4 } as const;
const coneKinds = { fire: 0, frost: 1 } as const;
const beamKinds = { frost: 0, leech: 1 } as const;
const boltKinds = { blade: 0, saw: 1, spit: 2, shard: 3 } as const;
const fieldKinds = { fire: 0, stink: 1, web: 2, dust: 3, goo: 4 } as const;
const shapes = { circle: 0, lane: 1, cone: 2 } as const;
const auraKinds = { overload: 0, frozen: 1, stun: 2, charge: 3 } as const;

/** Seconds that the effects last when the game does not say. */
const ringTimes = { dust: 0.8, shock: 0.6, energy: 0.65, frost: 1.1 } as const;
const burstTimes = {
	goo: 0.75,
	ice: 0.8,
	spark: 0.45,
	shell: 0.8,
	star: 0.5,
} as const;
const fieldColors = {
	fire: "#ff6a1f",
	stink: "#a4d818",
	web: "#e9f3ff",
	dust: "#c9a2ff",
	goo: "#d63fcb",
} as const;

const finite = (point: SkillPoint | undefined): point is SkillPoint =>
	!!point && Number.isFinite(point[0] + point[1] + point[2]);
const above = (value: number) => Number.isFinite(value) && value > 0;

/**
 * Combat effects for a top-down or third-person fight. Every class of effect is one draw call, whatever the number of
 * its instances, and a class without instances costs none. The picture is a function of the time that `update` gets,
 * so a late message can start an effect in the past. Effects only show what the game decides.
 */
export class SkillEffects {
	/** Add it to the scene itself, without a transform on it or its parents. */
	readonly object: Object3D = new Object3D();
	private readonly uniforms: {
		uFloor: { value: number };
		uCalm: { value: number };
	};
	private readonly pools: Record<
		| "slash"
		| "ring"
		| "chain"
		| "burst"
		| "gust"
		| "cone"
		| "beam"
		| "bolt"
		| "field"
		| "guard"
		| "telegraph"
		| "aura",
		SkillPool
	>;
	private readonly all: readonly SkillPool[];
	private readonly color = new Color();
	private readonly seed: number;
	private random: () => number;
	private time = 0;

	constructor(options: SkillEffectsOptions = {}) {
		this.uniforms = {
			uFloor: { value: options.floor ?? 0 },
			uCalm: { value: options.reducedFlash ? 1 : 0 },
		};
		this.seed = options.seed ?? 1;
		this.random = seeded(this.seed);
		const make = (pool: PoolOptions) => new SkillPool(pool, this.uniforms);
		this.pools = {
			field: make(field),
			ring: make(ring),
			aura: make(aura),
			gust: make(gust),
			slash: make(slash),
			beam: make(beam),
			cone: make(cone),
			bolt: make(bolt),
			chain: make(chain),
			burst: make(burst),
			guard: make(guard),
			telegraph: make(telegraph),
		};
		this.all = Object.values(this.pools);
		for (const { mesh } of this.all) this.object.add(mesh);
		this.setQuality(options.quality ?? "high");
	}

	/**
	 * Show a moment. Call it once per frame after the handles were set and before rendering.
	 * @param time Seconds on the clock of the effects. A jump backward needs `clear` first.
	 */
	update(time: number, _camera?: Camera): void {
		this.time = time;
		for (const pool of this.all) pool.update(time);
	}
	/**
	 * A change compiles nothing.
	 * @throws RangeError for an unknown name.
	 */
	setQuality(quality: SkillQuality): void {
		const level = levels[quality];
		if (level === undefined) throw RangeError(`Unknown quality ${quality}`);
		for (const pool of this.all) pool.setLevel(level);
	}
	setReducedFlash(on: boolean): void {
		this.uniforms.uCalm.value = on ? 1 : 0;
	}
	/** Height of the floor in meters, where standing effects fade. */
	setFloor(height: number): void {
		this.uniforms.uFloor.value = height;
	}
	/** Remove everything at once. All handles are gone, and the seeds begin anew. */
	clear(): void {
		for (const pool of this.all) pool.clear();
		this.random = seeded(this.seed);
	}
	/** Leave the scene and free every GPU resource. Safe to call more than once. */
	dispose(): void {
		for (const pool of this.all) pool.dispose();
		this.object.removeFromParent();
	}
	/** What the effects draw in the next frame. */
	getStatistics(): SkillStatistics {
		const sum = { instances: 0, drawCalls: 0, triangles: 0 };
		for (const pool of this.all) pool.measure(sum);
		return sum;
	}

	/** Draw a stroke along an arc: a claw, a tail, a blade. */
	slash(o: SlashOptions): void {
		const { at, dir, radius, arc, width = radius * 0.36, tilt = 0 } = o;
		if (!(finite(at) && above(radius) && above(arc) && above(width))) return;
		const pool = this.pools.slash;
		const i = this.start(pool, o, 0.3);
		if (i < 0) return;
		const { data } = pool;
		writePoint(data, i + PLACE, at, dir);
		this.paint(data, i + TINT, o.color);
		data[i + FORM] = radius;
		data[i + FORM + 1] = o.reverse ? -arc : arc;
		data[i + FORM + 2] = width;
		data[i + FORM + 3] = tilt;
		this.paint(data, i + EXTRA, o.edge ?? "#fff8e4");
	}
	/** Send a wave over the floor. */
	ring(o: RingOptions): void {
		if (!(finite(o.at) && above(o.radius))) return;
		const pool = this.pools.ring;
		const i = this.start(pool, o, ringTimes[o.kind]);
		if (i < 0) return;
		writePoint(pool.data, i + PLACE, o.at, 0);
		this.paint(pool.data, i + TINT, o.color);
		pool.data[i + FORM] = ringKinds[o.kind];
		pool.data[i + FORM + 1] = o.radius;
	}
	/** Strike through a row of points with lightning. */
	chain(o: ChainOptions): void {
		const count = Math.min(o.points.length, chainPoints);
		if (count < 2) return;
		for (let k = 0; k < count; k++) if (!finite(o.points[k])) return;
		const pool = this.pools.chain;
		const i = this.start(pool, o, 0.42, o.seed);
		if (i < 0) return;
		const { data } = pool;
		writePoint(data, i + PLACE, o.points[0], 0);
		this.paint(data, i + TINT, o.color);
		data[i + FORM] = count;
		data[i + FORM + 1] = o.width ?? 0.22;
		for (let k = 0; k < chainPoints; k++)
			writePoint(data, i + EXTRA + k * 4, o.points[Math.min(k, count - 1)], 0);
	}
	/** Show an impact made of pieces. */
	burst(o: BurstOptions): void {
		if (!(finite(o.at) && above(o.size))) return;
		const pool = this.pools.burst;
		const i = this.start(pool, o, burstTimes[o.kind]);
		if (i < 0) return;
		writePoint(pool.data, i + PLACE, o.at, o.dir ?? 0);
		this.paint(pool.data, i + TINT, o.color);
		pool.data[i + FORM] = burstKinds[o.kind];
		pool.data[i + FORM + 1] = o.size;
		pool.data[i + FORM + 2] = o.dir === undefined ? 0 : 1;
	}
	/** Send strokes of wind outward. */
	gust(o: GustOptions): void {
		if (!(finite(o.at) && above(o.length) && o.arc >= 0)) return;
		const pool = this.pools.gust;
		const i = this.start(pool, o, 0.7);
		if (i < 0) return;
		writePoint(pool.data, i + PLACE, o.at, o.dir);
		this.paint(pool.data, i + TINT, o.color);
		pool.data[i + FORM] = o.length;
		pool.data[i + FORM + 1] = o.arc / 2;
	}

	/** Open a nozzle that breathes fire or frost. */
	cone(o: ConeOptions): SkillHandle<ConePose> {
		const pool = this.pools.cone;
		const handle = new PoolHandle(pool, writeCone);
		const i = this.last(pool, handle, o.strength);
		if (i < 0) return handle;
		pool.data[i + FORM] = coneKinds[o.kind];
		pool.data[i + FORM + 1] = o.length;
		pool.data[i + FORM + 2] = o.arc / 2;
		return handle;
	}
	/** Join two points with a ray of ice or a string that sucks. */
	beam(o: BeamOptions): SkillHandle<BeamPose> {
		const pool = this.pools.beam;
		const handle = new PoolHandle(pool, writeBeam);
		const i = this.last(pool, handle, o.strength);
		if (i < 0) return handle;
		this.paint(pool.data, i + TINT, o.color);
		pool.data[i + FORM] = beamKinds[o.kind];
		pool.data[i + FORM + 1] = o.width ?? 0.3;
		return handle;
	}
	/** Show a projectile. */
	bolt(o: BoltOptions): SkillHandle<BoltPose> {
		const pool = this.pools.bolt;
		const handle = new PoolHandle(pool, writeBolt);
		const i = this.last(pool, handle, o.strength);
		if (i < 0) return handle;
		this.paint(pool.data, i + TINT, o.color);
		pool.data[i + FORM] = boltKinds[o.kind];
		pool.data[i + FORM + 1] = o.size;
		return handle;
	}
	/** Cover a part of the floor. */
	field(o: FieldOptions): SkillHandle<FieldPose> {
		const pool = this.pools.field;
		const handle = new PoolHandle(pool, writeField);
		const i = this.last(pool, handle, o.strength, o.seed);
		if (i < 0) return handle;
		this.paint(pool.data, i + TINT, o.color ?? fieldColors[o.kind]);
		pool.data[i + FORM] = fieldKinds[o.kind];
		pool.data[i + FORM + 1] = o.radius;
		pool.data[i + FORM + 2] = o.life;
		return handle;
	}
	/** Raise a curved shield. */
	guard(o: GuardOptions): SkillHandle<GuardPose> {
		const pool = this.pools.guard;
		const handle = new PoolHandle(pool, writeGuard);
		const i = this.last(pool, handle, o.strength);
		if (i < 0) return handle;
		this.paint(pool.data, i + TINT, o.color);
		pool.data[i + FORM] = o.arc / 2;
		pool.data[i + FORM + 1] = o.radius;
		pool.data[i + FORM + 2] = o.height ?? o.radius * 1.3;
		return handle;
	}
	/** Warn of a blow. It is drawn over every other effect and has no strength, because nobody may miss it. */
	telegraph(o: TelegraphOptions): SkillHandle<TelegraphPose> {
		const pool = this.pools.telegraph;
		const handle = new PoolHandle(pool, writeTelegraph);
		const i = this.last(pool, handle, 1);
		if (i < 0) return handle;
		pool.data[i + FORM] = shapes[o.shape];
		pool.data[i + FORM + 1] = o.radius;
		pool.data[i + FORM + 2] = o.length ?? o.radius * 4;
		pool.data[i + FORM + 3] = (o.arc ?? 1.2) / 2;
		pool.data[i + EXTRA + 2] = o.danger ? 1 : 0;
		return handle;
	}
	/** Show the state of a creature around it. */
	aura(o: AuraOptions): SkillHandle<AuraPose> {
		const pool = this.pools.aura;
		const handle = new PoolHandle(pool, writeAura);
		const i = this.last(pool, handle, o.strength);
		if (i < 0) return handle;
		this.paint(pool.data, i + TINT, o.color);
		pool.data[i + FORM] = auraKinds[o.kind];
		pool.data[i + FORM + 1] = o.radius;
		return handle;
	}

	/** Take an instance that ends by itself. */
	private start(
		pool: SkillPool,
		{ time, strength = 1, start = this.time }: TimedOptions,
		usual: number,
		seed?: number,
	): number {
		const life = time ?? usual;
		const number = this.number(seed);
		if (!(life > 0 && strength > 0 && Number.isFinite(start))) return -1;
		return pool.add(start, life, Math.min(1, strength), number);
	}
	/** Take an instance that a handle ends. */
	private last<P>(
		pool: SkillPool,
		handle: PoolHandle<P>,
		strength = 1,
		seed?: number,
	): number {
		const i = pool.add(
			this.time,
			Number.POSITIVE_INFINITY,
			Math.min(1, Math.max(0, strength)),
			this.number(seed),
		);
		if (i >= 0) pool.hold(handle as PoolHandle<never>);
		return i;
	}
	/** Number for the shader. Every call takes one, so that a seed of one's own does not change the others. */
	private number(seed?: number): number {
		const next = this.random();
		return Math.floor((seed === undefined ? next : seeded(seed)()) * 4096);
	}
	private paint(
		data: Float32Array,
		offset: number,
		color: ColorRepresentation,
	) {
		const { r, g, b } = this.color.set(color);
		data[offset] = r;
		data[offset + 1] = g;
		data[offset + 2] = b;
	}
}
