import { Color, type ColorRepresentation, Object3D, Vector3 } from "three";
import {
	MechanicalHandle,
	type MechanicalHandleOptions,
} from "./mechanical-handle";
import {
	above,
	finitePoint,
	type MechanicalContext,
	type MechanicalPoint,
	share,
} from "./mechanical-stage";

const at = new Vector3();
const along = new Vector3();
const from = new Vector3();
const axis = new Vector3();
const u = new Vector3();
const v = new Vector3();
const out = new Vector3();
const turn = Math.PI * 2;

/** Two unit directions across an axis. */
function across(direction: Vector3) {
	u.set(0, 0, 1);
	// The first one lies in the picture plane of a side view when it can.
	if (Math.abs(direction.z) > 0.9) u.set(0, 1, 0);
	u.cross(direction).normalize();
	v.crossVectors(direction, u);
}
/** Fixed value in 0–1 for whole numbers. */
function noise(a: number, b: number): number {
	let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 1, 0x85ebca6b);
	h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
	h ^= h >>> 13;
	return (h >>> 0) / 2 ** 32;
}

/** Shape and motion of an `Airflow`. Every field can be changed with `set`. */
export interface AirflowField {
	/** Middle of the opening. */
	origin: MechanicalPoint;
	/** Direction of the stream. */
	direction: MechanicalPoint;
	/** Reach of the field in meters. No ribbon leaves it. */
	length: number;
	/** Width at the opening in meters. */
	width: number;
	/** Angle in radians between the axis and the side of a widening field, 0 to below π/2. */
	angle: number;
	/** Speed of the ribbons in m/s. */
	speed: number;
	/** Opacity, 0–1. */
	strength: number;
}
/** Options of `MechanicalEffects.airflow`. */
export interface AirflowOptions
	extends MechanicalHandleOptions,
		Partial<AirflowField> {
	/** Defaults to white. */
	color?: ColorRepresentation;
	/** Ribbons at high quality, 1–64. Defaults to 14. */
	ribbons?: number;
	/** Width of a ribbon in meters. Defaults to 0.07. */
	ribbonWidth?: number;
	/** Whole number that varies the lanes. Defaults to 1. */
	seed?: number;
}

/** Ribbons of air inside a field of fixed length. */
export class Airflow extends MechanicalHandle {
	private readonly field: AirflowField;
	private readonly color: Color;
	private readonly ribbons: number;
	private readonly thick: number;
	private readonly seed: number;
	private travel = 0;

	/** Use `MechanicalEffects.airflow`. */
	constructor(context: MechanicalContext, options: AirflowOptions) {
		super(context, options, 0.35);
		this.field = {
			origin: [0, 0, 0],
			direction: [1, 0, 0],
			length: 3,
			width: 1,
			angle: 0,
			speed: 3,
			strength: 1,
		};
		this.set(options);
		this.color = new Color(options.color ?? "#ffffff");
		this.ribbons = options.ribbons ?? 14;
		if (
			!(
				Number.isInteger(this.ribbons) &&
				this.ribbons >= 1 &&
				this.ribbons <= 64
			)
		)
			throw RangeError("ribbons must be 1–64");
		this.thick = above(options.ribbonWidth ?? 0.07, "ribbonWidth");
		this.seed = options.seed ?? 1;
	}
	/** Change the field. Fields that are left out keep their value. A length or width of 0 shows nothing. */
	set(field: Partial<AirflowField>): void {
		const next = { ...this.field };
		for (const name of ["length", "width", "angle", "speed"] as const) {
			const value = field[name];
			if (value === undefined) continue;
			if (!(value >= 0 && Number.isFinite(value)))
				throw RangeError(`${name} must be 0 or above`);
			next[name] = value;
		}
		if (next.angle >= Math.PI / 2) throw RangeError("angle must be below π/2");
		if (field.strength !== undefined) next.strength = share(field.strength);
		if (field.origin) next.origin = field.origin;
		if (field.direction) next.direction = field.direction;
		Object.assign(this.field, next);
	}
	/** The ribbons depend on the time alone and need nothing here. */
	reset(): void {}

	protected override available(): boolean {
		return finitePoint(this.field.origin);
	}
	protected advance(seconds: number, time?: number): void {
		this.travel =
			time === undefined
				? this.travel + this.field.speed * seconds
				: this.field.speed * time;
	}
	protected override draw(): void {
		const { origin, direction, length, width, angle, strength } = this.field;
		const { ribbons, detail } = this.context;
		if (!(length > 0 && width > 0 && strength > 0)) return;
		this.world(origin, from);
		this.direction(direction, axis);
		across(axis);
		const count = Math.max(
			1,
			Math.round(this.ribbons * [0.45, 0.7, 1][detail]),
		);
		const steps = [6, 8, 12][detail];
		const reach = length * 0.42;
		for (let i = 0; i < count; i++) {
			const pace = 0.8 + 0.4 * noise(i, this.seed);
			const run =
				(this.travel * pace) / (length + reach) + noise(i, this.seed + 7);
			const cycle = Math.floor(run);
			const head = (run - cycle) * (length + reach);
			const start = Math.max(0, head - reach);
			const end = Math.min(length, head);
			if (!(end - start > 1e-6)) continue;
			// A new lane for every pass. The outer edge leaves room for the sway and the ribbon.
			const around = turn * noise(i + 31, cycle + this.seed);
			const lane = Math.sqrt(noise(i + 67, cycle + this.seed)) * 0.84;
			out
				.copy(u)
				.multiplyScalar(Math.cos(around))
				.addScaledVector(v, Math.sin(around));
			ribbons.open(0.25);
			for (let k = 0; k <= steps; k++) {
				const d = start + ((end - start) * k) / steps;
				const radius = width / 2 + d * Math.tan(angle);
				const room = Math.max(0, radius - this.thick / 2);
				const sway = 0.12 * Math.sin((d / length) * 5 + i * 2.4);
				const side = room * (lane + sway);
				at.copy(from).addScaledVector(axis, d).addScaledVector(out, side);
				along.copy(axis).addScaledVector(out, lane * Math.tan(angle));
				along.normalize();
				// Pointed at both ends of the ribbon and faint where the field ends.
				const body = Math.sin(Math.PI * share((d - (head - reach)) / reach));
				const edge = share((length - d) / (length * 0.3));
				ribbons.add(
					at,
					along,
					this.thick * (0.3 + 0.7 * body),
					this.color,
					body * edge ** 0.7 * 0.85 * strength * this.level,
				);
			}
		}
	}
}

/** End of a `MagneticField`: a world position, or an object whose origin is followed while it is in the scene. */
export type MechanicalAnchor = MechanicalPoint | Object3D | null;

/** Options of `MechanicalEffects.magnet`. */
export interface MagneticFieldOptions {
	/** Start of the arcs. Can be set later. */
	from?: MechanicalAnchor;
	/** End of the arcs. Can be set later. */
	to?: MechanicalAnchor;
	/** Seconds to fade. Defaults to 0.25. */
	fade?: number;
	/** Defaults to a pale blue. */
	color?: ColorRepresentation;
	/** Arcs at high quality, 1–16. Defaults to 5. */
	arcs?: number;
	/** Height of an arc as a share of the distance, 0–2. Defaults to 0.28. */
	bulge?: number;
	/** Width of an arc in meters. Defaults to 0.06. */
	width?: number;
	/** Opacity, 0–1. Defaults to 1. */
	strength?: number;
	/** Pace of the running light and of the turning arcs. Defaults to 1. 0 holds them still. */
	speed?: number;
}

/** Curved arcs between two moving points, with light that runs from the first to the second. */
export class MagneticField extends MechanicalHandle {
	private anchors: [MechanicalAnchor, MechanicalAnchor];
	private readonly ends = [new Vector3(), new Vector3()];
	private known = false;
	private time = 0;
	private speed = 1;
	private strength = 1;
	private readonly color: Color;
	private readonly arcs: number;
	private readonly bulge: number;
	private readonly width: number;

	/** Use `MechanicalEffects.magnet`. */
	constructor(context: MechanicalContext, options: MagneticFieldOptions) {
		super(context, { fade: options.fade }, 0.25);
		this.anchors = [options.from ?? null, options.to ?? null];
		this.color = new Color(options.color ?? "#8fd0ff");
		this.arcs = options.arcs ?? 5;
		if (!(Number.isInteger(this.arcs) && this.arcs >= 1 && this.arcs <= 16))
			throw RangeError("arcs must be 1–16");
		this.bulge = options.bulge ?? 0.28;
		if (!(this.bulge >= 0 && this.bulge <= 2))
			throw RangeError("bulge must be 0–2");
		this.width = above(options.width ?? 0.06, "width");
		this.setStrength(options.strength ?? 1);
		this.setSpeed(options.speed ?? 1);
	}
	/** Move the ends. While one is missing, the arcs fade out where they were. */
	setEndpoints(start: MechanicalAnchor, end: MechanicalAnchor): void {
		this.anchors = [start, end];
	}
	/** Change the opacity, 0–1. */
	setStrength(strength: number): void {
		this.strength = share(strength);
	}
	/** Change the pace, for example to 0 for a viewer who asked for reduced motion. */
	setSpeed(speed: number): void {
		if (!(speed >= 0 && Number.isFinite(speed)))
			throw RangeError("speed must be 0 or above");
		this.speed = speed;
	}
	/** Forget where the ends were. */
	reset(): void {
		this.known = false;
	}

	protected override available(): boolean {
		return this.anchors.every((anchor) =>
			anchor instanceof Object3D
				? this.context.shows(anchor)
				: finitePoint(anchor),
		);
	}
	protected advance(seconds: number, time?: number): void {
		this.time =
			(time === undefined
				? this.time + seconds * this.speed
				: time * this.speed) % 3600;
		if (!this.available()) return;
		this.known = true;
		for (const [i, anchor] of this.anchors.entries())
			if (anchor instanceof Object3D) anchor.getWorldPosition(this.ends[i]);
			else if (anchor) this.ends[i].fromArray(anchor);
	}
	protected override draw(): void {
		const [start, end] = this.ends;
		axis.subVectors(end, start);
		const distance = axis.length();
		if (!(this.known && distance > 1e-6)) return;
		axis.divideScalar(distance);
		across(axis);
		const { ribbons, detail } = this.context;
		const count = Math.max(1, Math.round(this.arcs * [0.6, 0.8, 1][detail]));
		const steps = [8, 14, 22][detail];
		for (let i = 0; i < count; i++) {
			const around = turn * (i / count + this.time * 0.08);
			out
				.copy(u)
				.multiplyScalar(Math.cos(around))
				.addScaledVector(v, Math.sin(around));
			const height = this.bulge * distance * (0.75 + 0.25 * (i % 2));
			ribbons.open(0.45);
			for (let k = 0; k <= steps; k++) {
				const t = k / steps;
				at.copy(start)
					.addScaledVector(axis, distance * t)
					.addScaledVector(out, 4 * height * t * (1 - t));
				along
					.copy(axis)
					.multiplyScalar(distance)
					.addScaledVector(out, 4 * height * (1 - 2 * t))
					.normalize();
				const place = (((t - this.time * 0.9 - i * 0.37) % 1) + 1) % 1;
				const bead = Math.exp(-(((place - 0.5) / 0.13) ** 2));
				ribbons.add(
					at,
					along,
					this.width * (0.55 + 0.7 * bead),
					this.color,
					(0.4 + 0.6 * bead) * this.strength * this.level,
				);
			}
		}
	}
}
