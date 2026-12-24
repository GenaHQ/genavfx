import { type Attack, attacks, type Impact, type Point } from "./index";

const ultimates = {
	"Heaven's Judgment": "Static Fang",
	"Black Hole": "Static Fang",
	"Thunder Dragon": "Static Fang",
	"Time Fracture": "Crescent Cleave",
	"Crimson Moon": "Crescent Cleave",
	"Ice Prison": "Static Fang",
	"Dimensional Rift": "Static Fang",
	"Phoenix Rebirth": "Static Fang",
	"Solar Nova": "Static Fang",
	"Tidal Serpent": "Static Fang",
	"Gravity Lance": "Static Fang",
	"Jade Cyclone": "Static Fang",
	Starfall: "Static Fang",
	"Aurora Prism": "Static Fang",
	"Imperial Dragon": "Static Fang",
	"Vermilion Phoenix": "Static Fang",
	"White Tiger": "Static Fang",
	"Black Tortoise": "Static Fang",
	"Dharma Colossus": "Static Fang",
	"Myriad Swords": "Static Fang",
	"Buddha Palm": "Static Fang",
	"Kun Peng": "Static Fang",
	"Thunder Suanni": "Static Fang",
	"Six Realms Wheel": "Static Fang",
	"Bell of Ages": "Static Fang",
	"Nine-Leaf Sword": "Static Fang",
	"Mirrored Selves": "Static Fang",
	"Divine Willow": "Static Fang",
	"Heavenly Tribulation": "Static Fang",
	"Repentant Dragon Palm": "Static Fang",
	"Soaring Dragon Palm": "Static Fang",
	"Field Dragon Palm": "Static Fang",
	"Wild Goose Palm": "Static Fang",
	"Hidden Dragon Palm": "Static Fang",
	"River Dragon Palm": "Static Fang",
	"Coiling Dragon Palm": "Static Fang",
	"Abyss Dragon Palm": "Static Fang",
	"Twin Dragon Palm": "Static Fang",
	"Tail Sweep Palm": "Static Fang",
	"Sudden Dragon Palm": "Static Fang",
	"Six Dragon Palm": "Static Fang",
	"Cloud Dragon Palm": "Static Fang",
	"Waning Dragon Palm": "Static Fang",
	"Warring Dragon Palm": "Static Fang",
	"Frost Dragon Palm": "Static Fang",
	"Ram Horn Palm": "Static Fang",
	"Quaking Dragon Palm": "Static Fang",
} as const satisfies Record<string, Attack>;
export const ultimateSkills = Object.keys(
	ultimates,
) as (keyof typeof ultimates)[];
export function ultimateId(name: Technique) {
	return ultimateSkills.indexOf(name as keyof typeof ultimates);
}
const variants = {
	"Rising Slash": "Crescent Cleave",
	Whirlwind: "Crescent Cleave",
	"Vault Breaker": "Meteor Hammer",
	"Low Sweep": "Piercing Thrust",
	"Ember Volley": "Frost Needle",
	"Storm Lance": "Static Fang",
	...ultimates,
} as const satisfies Record<string, Attack>;
export type Technique = Attack | keyof typeof variants;
export function techniques(): Technique[] {
	return [...attacks, ...(Object.keys(variants) as (keyof typeof variants)[])];
}
export function baseAttack(name: Technique): Attack {
	return Object.hasOwn(variants, name)
		? variants[name as keyof typeof variants]
		: (name as Attack);
}

export const actions = [
	"launch",
	"air",
	"slam",
	"teleport",
	"finisher",
] as const;
export const shots = [
	"dynamic",
	"shoulder",
	"projectile",
	"impact",
	"bullet",
	"ground",
	"aerial",
] as const;
export const elements = [
	"fire",
	"ice",
	"water",
	"lightning",
	"wind",
	"earth",
	"dark",
	"light",
] as const;
export type Element = (typeof elements)[number];

export interface FightStep {
	/** Two simultaneous casts share one blocked clash at the midpoint. */
	opposingUltimate?: keyof typeof ultimates;
	element?: Element;
	action?: (typeof actions)[number];
	camera?: (typeof shots)[number];
	afterimage?: boolean;
	speed?: number;
	shake?: number;
	depth?: number;
	attacker: 0 | 1;
	attack: Technique;
	outcome: "hit" | "guard" | "dodge" | "parry" | "clash" | "break";
	dash: boolean;
}

export interface Beat extends FightStep {
	automatic: boolean;
	startHeight: number;
	endHeight: number;
	height: number;
	cracks: number;
	baseAttack: Attack;
	weapons: [Attack, Attack];
	last: boolean;
	index: number;
	strike: number;
	counter: boolean;
	start: number;
	duration: number;
	contact: number;
	reach: number;
	target: Point;
	from: [number, number];
	to: [number, number];
}

export const releasePhase = 0.42;
export const contactPhase = 0.68;

export function isFightStep(step: unknown): step is FightStep {
	if (!step || typeof step !== "object") return false;
	const candidate = step as Partial<FightStep>;
	const valid = (v: unknown, min: number, max: number) =>
		v === undefined || (typeof v === "number" && v >= min && v <= max);
	return (
		(candidate.attacker === 0 || candidate.attacker === 1) &&
		typeof candidate.dash === "boolean" &&
		(candidate.element === undefined || elements.includes(candidate.element)) &&
		(candidate.action === undefined || actions.includes(candidate.action)) &&
		(candidate.camera === undefined || shots.includes(candidate.camera)) &&
		(candidate.afterimage === undefined ||
			typeof candidate.afterimage === "boolean") &&
		valid(candidate.speed, 0.25, 2) &&
		valid(candidate.shake, 0, 2) &&
		valid(candidate.depth, 0, 1) &&
		(candidate.opposingUltimate === undefined ||
			(candidate.outcome === "clash" &&
				typeof candidate.attack === "string" &&
				Object.hasOwn(ultimates, candidate.attack) &&
				typeof candidate.opposingUltimate === "string" &&
				Object.hasOwn(ultimates, candidate.opposingUltimate))) &&
		candidate.attack !== undefined &&
		(attacks.includes(candidate.attack as Attack) ||
			(typeof candidate.attack === "string" &&
				Object.hasOwn(variants, candidate.attack))) &&
		(candidate.outcome === "dodge" ||
			candidate.outcome === "guard" ||
			candidate.outcome === "hit" ||
			candidate.outcome === "clash" ||
			candidate.outcome === "parry" ||
			candidate.outcome === "break")
	);
}

function automatic(attack: Technique, length: number) {
	if (!Number.isInteger(length) || length < 2 || length > 6)
		throw RangeError("Expected 2–6 attacks");
	const steps: FightStep[] = [];
	for (let n = 1; n <= length; n++) {
		if (n === Math.floor(length / 2) + 1)
			steps.push({
				attack: "Crescent Cleave",
				attacker: 1,
				outcome: "dodge",
				dash: true,
			});
		if (n === length)
			steps.push({
				attack: "Crescent Cleave",
				attacker: 1,
				outcome: "guard",
				dash: true,
			});
		steps.push({ attack, attacker: 0, outcome: "hit", dash: true });
	}
	return steps;
}

// Use integer milliseconds to avoid accumulating timing errors across edits.
export class Combo {
	readonly beats: Beat[] = [];
	readonly impacts: Impact[] = [];
	readonly duration: number;
	constructor(attack: Technique, length: number);
	constructor(steps: readonly FightStep[]);
	constructor(input: Technique | readonly FightStep[], length = 0) {
		const steps = typeof input === "string" ? automatic(input, length) : input;
		if (!steps.length || !steps.every(isFightStep))
			throw RangeError("Invalid fight plan");
		let elapsed = 0;
		let from: [number, number] = [-2.95, 2.2];
		const counts = [0, 0];
		const cracks = [0, 0];
		let direction = 1;
		let startHeight = 0;
		const weapons: [Attack, Attack] = [
			baseAttack(steps.find((s) => s.attacker === 0)?.attack ?? attacks[0]),
			baseAttack(steps.find((s) => s.attacker === 1)?.attack ?? attacks[0]),
		];
		for (const [
			index,
			{ attack, attacker, outcome, dash },
		] of steps.entries()) {
			const step = steps[index];
			const next = steps[index + 1];
			const previous = steps[index - 1];
			const defender = 1 - attacker;
			const height = step.action === "air" ? 1.7 : 0;
			const elevated =
				(step.action === "launch" && outcome === "hit") ||
				step.action === "air";
			const endHeight =
				elevated && (next?.action === "air" || next?.action === "slam")
					? 1.7
					: 0;
			if (step.action === "teleport") direction *= -1;
			const counter =
				typeof input === "string"
					? index === steps.length - 1
					: !!previous &&
						previous.attacker !== attacker &&
						["parry", "guard", "dodge"].includes(previous.outcome);
			const last = index === steps.length - 1;
			const strike =
				typeof input === "string" && attacker === 1
					? counts[0]
					: ++counts[attacker];
			const base = baseAttack(attack);
			weapons[attacker] = base;
			const reach = step.opposingUltimate
				? 3.25
				: base === "Crescent Cleave"
					? 2.35
					: base === "Piercing Thrust"
						? 2.5
						: base === "Meteor Hammer"
							? 2.23
							: 3.78;
			const gap = step.opposingUltimate
				? reach
				: {
						guard: 0.84,
						break: 0.84,
						clash: 2.1,
						parry: 1.7,
						hit: 0.21,
						dodge: 0.21,
					}[outcome];
			const blocked =
				outcome === "guard" || outcome === "parry" || outcome === "clash";
			if (step.opposingUltimate)
				weapons[defender] = baseAttack(step.opposingUltimate);
			else if (outcome === "clash" || outcome === "parry")
				weapons[defender] = "Crescent Cleave";
			const center = attacker === 0 ? (strike % 2 ? 0.18 : -0.15) : -0.18;
			const half = (reach + gap) / 2;
			const to: [number, number] = [
				center - direction * half,
				center + direction * half,
			];
			const target: Point = [
				to[defender] + direction * (attacker === 0 ? -gap : gap),
				base === "Solar Furnace" && outcome === "hit"
					? 0.12
					: attack === "Low Sweep" && (outcome === "hit" || outcome === "dodge")
						? 0.54
						: 1.2,
				0,
			];
			target[1] += height;
			const duration = step.opposingUltimate
				? 4600
				: ultimateId(attack) >= 0
					? last
						? 3650
						: 3150
					: step.action === "finisher"
						? 1950
						: step.action === "launch" || step.action === "slam"
							? 1500
							: last
								? 1650
								: outcome === "dodge"
									? 1150
									: outcome === "guard"
										? 1050
										: index === 0
											? 1450
											: strike % 2
												? 1100
												: 1200;
			const contact = (elapsed + duration * contactPhase) / 1000;
			this.beats.push({
				...step,
				automatic: typeof input === "string",
				height,
				startHeight,
				endHeight,
				cracks: cracks[defender],
				baseAttack: base,
				attack,
				attacker,
				outcome,
				dash,
				weapons: [...weapons],
				last,
				index,
				strike,
				counter,
				start: elapsed / 1000,
				duration: duration / 1000,
				contact,
				reach,
				target,
				from,
				to,
			});
			if (outcome !== "dodge")
				this.impacts.push({
					point: target,
					time: contact,
					blocked,
					target: defender,
				});
			if (outcome === "guard") cracks[defender]++;
			if (outcome === "break") cracks[defender] = 0;
			startHeight = endHeight;
			elapsed += duration;
			from = to;
		}
		this.duration = elapsed / 1000;
	}
	at(time: number) {
		const beat =
			this.beats.find(
				(_, i) => time < (this.beats[i + 1]?.start ?? Infinity),
			) ?? this.beats[this.beats.length - 1];
		return {
			beat,
			p:
				time === beat.contact
					? contactPhase
					: Math.min(1, Math.max(0, (time - beat.start) / beat.duration)),
		};
	}
	events(from: number, to: number) {
		return this.impacts.filter((e) => from < e.time && e.time <= to);
	}
}
