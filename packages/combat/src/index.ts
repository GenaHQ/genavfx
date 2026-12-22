import { baseAttack, type Technique } from "./combo";
export type Point = [number, number, number];

export const attacks = [
	"Crescent Cleave",
	"Piercing Thrust",
	"Meteor Hammer",
	"Frost Needle",
	"Static Fang",
	"Solar Furnace",
] as const;
export type Attack = (typeof attacks)[number];

const launchTime = 1.25;
const arrival = 2;
const shieldX = 1.32;

/** Seconds within a four-second showcase clip. */
export function phaseAt(t: number, impactTime = arrival): string {
	if (t < 0.45) return "anticipation";
	if (t < 1.05) return "charge";
	if (t < launchTime) return "release";
	if (t < impactTime) return "travel";
	if (t < impactTime + 0.15) return "impact";
	if (t < 3) return "aftermath";
	return "recovery";
}

export interface Impact {
	time: number;
	point: Point;
	blocked: boolean;
	target: number;
}

/** Seekable authored clip. No frame stepping or gameplay damage decisions. */
export class Combat {
	readonly impacts: Impact[];
	private readonly start: Point;
	private readonly end: Point;
	private readonly ranged: boolean;
	private readonly ground: boolean;

	constructor(
		technique: Technique,
		launch: Point,
		shield: boolean,
		count: number,
	) {
		if (!Number.isInteger(count) || count < 1 || count > 3)
			throw new RangeError("Expected one to three targets");
		if (!launch.every(Number.isFinite)) throw new RangeError("Invalid launch");
		const attack = baseAttack(technique);
		this.start = [...launch];
		this.ground = attack === "Solar Furnace";
		this.ranged =
			this.ground || attack === "Static Fang" || attack === "Frost Needle";
		this.end = this.ground
			? [2.2, 0, 0]
			: [1.9, technique === "Low Sweep" && !shield ? 0.54 : 1.2, 0];

		// X is linear even for the arc. Clip the entire path against the shield
		// before sampling, so a skipped frame cannot tunnel through it.
		const blocked = shield && (!this.ranged || launch[0] <= shieldX);
		let time = arrival;
		const point: Point = [...this.end];
		if (blocked) {
			if (this.ranged) {
				const u = (shieldX - launch[0]) / (this.end[0] - launch[0]);
				time = launchTime + u * (arrival - launchTime);
				[, point[1], point[2]] = this.sample(u);
			}
			point[0] = shieldX;
		}
		this.impacts = [{ time, point, blocked, target: 0 }];
		if (this.ground && !blocked) {
			for (let target = 1; target < count; target++)
				this.impacts.push({
					time,
					point: [2.2, 0, target === 1 ? 1.6 : -1.6],
					target,
					blocked,
				});
		}
	}

	private sample(u: number): Point {
		const [x, y, z] = this.start;
		const lift = this.ground ? 4 * 1.2 * u * (1 - u) : 0;
		return [
			x + (this.end[0] - x) * u,
			y + (this.end[1] - y) * u + lift,
			z * (1 - u),
		];
	}

	projectile(time: number): Point | null {
		const hit = this.impacts[0];
		if (!this.ranged || time < launchTime || time > hit.time) return null;
		if (time === hit.time) return [...hit.point];
		return this.sample((time - launchTime) / (arrival - launchTime));
	}

	/** Forward crossings in (from, to]. Rewinding the clip emits nothing. */
	events(from: number, to: number): Impact[] {
		return this.impacts.filter(({ time }) => from < time && time <= to);
	}
}

export class Attachments {
	private readonly bindings = new Map<string, () => Point>();

	/** Rebind a name to edit its local offset or host bone. Matrices are column-major. */
	bind(
		name: string,
		getWorldMatrix: () => ArrayLike<number>,
		offset: Point = [0, 0, 0],
	): void {
		const [x, y, z] = offset;
		this.bindings.set(name, () => {
			const m = getWorldMatrix();
			if (m.length !== 16) throw new RangeError("Expected a 4x4 world matrix");
			const coordinate = (i: number) =>
				x * m[i] + y * m[i + 4] + z * m[i + 8] + m[i + 12];
			const point: Point = [coordinate(0), coordinate(1), coordinate(2)];
			if (!point.every(Number.isFinite))
				throw new RangeError("Invalid attachment transform");
			return point;
		});
	}

	resolve(name: string): Point {
		const sample = this.bindings.get(name);
		if (!sample) throw new Error(`Unknown attachment: ${name}`);
		return sample();
	}
}

/** Encode oldest-to-newest world-space pairs in the shared ribbon format. */
export function trail(
	samples: readonly { base: Point; tip: Point }[],
	color: Point,
	opacity: number,
): Float32Array {
	if (samples.length < 2) return new Float32Array();
	const packets = new Float32Array(samples.length * 20);
	let offset = 0;
	for (const [i, { base, tip }] of samples.entries()) {
		const u = i / (samples.length - 1);
		for (const point of [base, tip]) {
			packets.set(point, offset);
			packets.set(color, offset + 4);
			packets[offset + 7] = opacity * u;
			packets[offset + 8] = 1;
			packets[offset + 9] = u;
			offset += 10;
		}
	}
	return packets;
}

export {
	actions,
	type Beat,
	baseAttack,
	Combo,
	contactPhase,
	type Element,
	elements,
	type FightStep,
	isFightStep,
	releasePhase,
	shots,
	type Technique,
	techniques,
	ultimateId,
	ultimateSkills,
} from "./combo";
