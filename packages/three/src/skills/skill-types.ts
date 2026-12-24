import type { ColorRepresentation } from "three";

/** XYZ values in meters, Y up. */
export type SkillPoint = readonly [number, number, number];
/** Detail of the effects. `off` hides them and costs no draw call. Telegraphs are complete from `low` on. */
export type SkillQuality = "off" | "low" | "medium" | "high";

/** Options of `SkillEffects`. */
export interface SkillEffectsOptions {
	/** Defaults to `high`. */
	quality?: SkillQuality;
	/** Softer starts and no light above the color itself. Defaults to false. */
	reducedFlash?: boolean;
	/** Unsigned 32-bit seed. The same seed, times and calls give the same picture. Defaults to 1. */
	seed?: number;
	/** Height of the floor in meters. Standing effects fade where they meet it. Defaults to 0. */
	floor?: number;
}
/** What the effects draw in the next frame. */
export interface SkillStatistics {
	instances: number;
	drawCalls: number;
	triangles: number;
}
/** A lasting effect. The game moves it every frame and ends it. */
export interface SkillHandle<P> {
	/** Move it. Nothing shows before the first call. The values are copied. */
	set(p: P): void;
	/** Let it fade out by itself. */
	end(): void;
	/** False once it is gone, or when its pool had no room for it. */
	readonly alive: boolean;
}

/** Fields that all effects without a handle share. */
export interface TimedOptions {
	/** Seconds that it lasts. */
	time?: number;
	/** Fades the effect as a whole, 0–1. Defaults to 1. */
	strength?: number;
	/** Time of the start on the clock of `update`. Defaults to the last update. */
	start?: number;
}
/** A stroke along an arc around a body. */
export interface SlashOptions extends TimedOptions {
	/** Middle of the circle that the stroke runs on. */
	at: SkillPoint;
	/** Yaw of the middle of the stroke in radians. 0 looks to +Z and grows toward +X. */
	dir: number;
	/** Distance of the outer edge in meters. */
	radius: number;
	/** Opening of the whole stroke in radians. */
	arc: number;
	/** Widest place in meters. Defaults to 0.36 of the radius. */
	width?: number;
	color: ColorRepresentation;
	/** Color of the cutting edge. Defaults to a warm white. */
	edge?: ColorRepresentation;
	/** Turn around the direction in radians. 0 lies flat. Defaults to 0. */
	tilt?: number;
	/** Run toward a falling yaw instead of a growing one. */
	reverse?: boolean;
}
/** Look of a wave on the floor. */
export type RingKind = "dust" | "shock" | "energy" | "frost";
/** A wave that runs over the floor. */
export interface RingOptions extends TimedOptions {
	kind: RingKind;
	/** Middle on the floor. */
	at: SkillPoint;
	/** Reach at the end in meters. */
	radius: number;
	color: ColorRepresentation;
}
/** Lightning through a row of points. */
export interface ChainOptions extends TimedOptions {
	/** From 2 to 6 points. Further ones are left out. */
	points: readonly SkillPoint[];
	color: ColorRepresentation;
	/** Thickness of the bolt in meters. Defaults to 0.22. */
	width?: number;
	/** Shape of the bolt. By default every call has its own. */
	seed?: number;
}
/** What bursts. */
export type BurstKind = "goo" | "ice" | "spark" | "shell" | "star";
/** Something hits or breaks. */
export interface BurstOptions extends TimedOptions {
	kind: BurstKind;
	at: SkillPoint;
	/** Yaw that the pieces fly to. By default they fly to all sides. */
	dir?: number;
	/** Reach of the pieces in meters, about the radius of the picture. */
	size: number;
	color: ColorRepresentation;
}
/** Strokes of wind. */
export interface GustOptions extends TimedOptions {
	at: SkillPoint;
	dir: number;
	/** Reach in meters. */
	length: number;
	/** Whole opening in radians. */
	arc: number;
	color: ColorRepresentation;
}

/** What leaves the nozzle. */
export type ConeKind = "fire" | "frost";
/** Options of `SkillEffects.cone`. */
export interface ConeOptions {
	kind: ConeKind;
	/** Reach in meters. */
	length: number;
	/** Whole opening in radians. */
	arc: number;
	strength?: number;
}
/** Where a cone is. */
export interface ConePose {
	/** The nozzle. */
	at: SkillPoint;
	dir: number;
	/** Pressure from 0 to 1. Defaults to 1. */
	power?: number;
}
/** Look of a beam. */
export type BeamKind = "frost" | "leech";
/** Options of `SkillEffects.beam`. */
export interface BeamOptions {
	kind: BeamKind;
	color: ColorRepresentation;
	/** Thickness in meters. Defaults to 0.3. */
	width?: number;
	strength?: number;
}
/** Both ends of a beam. */
export interface BeamPose {
	from: SkillPoint;
	to: SkillPoint;
	/** Pressure from 0 to 1. Defaults to 1. */
	power?: number;
}
/** Look of a projectile. */
export type BoltKind = "blade" | "saw" | "spit" | "shard";
/** Options of `SkillEffects.bolt`. */
export interface BoltOptions {
	kind: BoltKind;
	/** Width across the flight in meters. */
	size: number;
	color: ColorRepresentation;
	strength?: number;
}
/** Where a projectile is. */
export interface BoltPose {
	/** Middle of the body. A `blade` stands on the floor below it. */
	at: SkillPoint;
	/** Yaw of the flight. */
	dir: number;
	/** Turn of a saw or a shard in radians. By default it turns with the time. */
	spin?: number;
}
/** What covers the floor. */
export type FieldKind = "fire" | "stink" | "web" | "dust" | "goo";
/** Options of `SkillEffects.field`. */
export interface FieldOptions {
	kind: FieldKind;
	/** Meters. */
	radius: number;
	/** Seconds that it lasts in all. */
	life: number;
	/** Shape of the field. By default every call has its own. */
	seed?: number;
	/** Every kind has a color of its own by default. */
	color?: ColorRepresentation;
	strength?: number;
}
/** Where a field is. */
export interface FieldPose {
	/** Middle on the floor. */
	at: SkillPoint;
	/** Seconds that are left. The field dries up over the last ones and ends at 0. */
	left: number;
}
/** Options of `SkillEffects.guard`. */
export interface GuardOptions {
	color: ColorRepresentation;
	/** Distance of the plate from the middle of the body in meters. */
	radius: number;
	/** Whole opening in radians. */
	arc: number;
	/** Height of the plate in meters. Defaults to 1.3 of the radius. */
	height?: number;
	strength?: number;
}
/** Where a guard is and how it holds. */
export interface GuardPose {
	/** The foot of the body. */
	at: SkillPoint;
	dir: number;
	/** What is left of the plate, from 1 to 0. Cracks grow as it falls. */
	whole: number;
	/** 1 at a hit, then down to 0. */
	hit: number;
}
/** Outline of a warning. */
export type TelegraphShape = "circle" | "lane" | "cone";
/** Options of `SkillEffects.telegraph`. */
export interface TelegraphOptions {
	shape: TelegraphShape;
	/** Radius of a circle, reach of a cone, half the width of a lane. */
	radius: number;
	/** Length of a lane in meters. Defaults to four times the radius. */
	length?: number;
	/** Whole opening of a cone in radians. Defaults to 1.2. */
	arc?: number;
	/** The blow threatens the player: red, with a double line and denser marks. */
	danger?: boolean;
}
/** State of a warning. */
export interface TelegraphPose {
	/** Middle of a circle, tip of a cone, start of a lane, on the floor. */
	at: SkillPoint;
	dir: number;
	/** 0 when the warning begins, 1 when the blow lands. */
	progress: number;
	/** Whether the place is final. The outline is dashed until then. */
	fixed: boolean;
}
/** State of a creature that shows around it. */
export type AuraKind = "overload" | "frozen" | "stun" | "charge";
/** Options of `SkillEffects.aura`. */
export interface AuraOptions {
	kind: AuraKind;
	/** Radius of the body in meters. */
	radius: number;
	color: ColorRepresentation;
	strength?: number;
}
/** Where an aura is. */
export interface AuraPose {
	/** The foot of the body. */
	at: SkillPoint;
	/** How strong it is, 0–1. `charge` gathers toward 1. Defaults to 1. */
	power?: number;
}
