// Every effect once, as a skill that a creature uses. A cast starts at age 0 and is told its age every frame.
import type {
	AuraKind,
	BurstKind,
	ConeKind,
	FieldKind,
	RingKind,
	SkillEffects,
	SkillPoint,
	TelegraphShape,
} from "@genavfx/three/skills";
import { bodyRadius } from "./scene";

/** Who uses a skill. The values may change every frame. */
export interface Caster {
	/** Foot of the creature. */
	x: number;
	z: number;
	dir: number;
	/** Where the prey stands. */
	tx: number;
	tz: number;
	strength: number;
}
/** Draws the skill at an age. */
export type Follow = (age: number) => void;
export interface Cast {
	id: string;
	/** Seconds until everything has faded. */
	length: number;
	/** Ages that a contact sheet shows. */
	moments: readonly [number, number, number];
	/** Distance of the camera for a sheet, and its shift along +Z of the skill. */
	view?: { away?: number; ahead?: number };
	begin(effects: SkillEffects, who: Caster): Follow;
}

const nothing: Follow = () => {};
const ahead = (who: Caster, far: number, y: number): SkillPoint => [
	who.x + Math.sin(who.dir) * far,
	y,
	who.z + Math.cos(who.dir) * far,
];
const foot = (who: Caster): SkillPoint => [who.x, 0, who.z];
const prey = (who: Caster, y: number): SkillPoint => [who.tx, y, who.tz];

const ringLooks: Record<RingKind, [string, number, number]> = {
	dust: ["#d8c08a", 2.6, 0.8],
	shock: ["#ff9f2e", 3, 0.6],
	energy: ["#ffd23f", 2.8, 0.65],
	frost: ["#5cc8ff", 3, 1.1],
};
const burstLooks: Record<BurstKind, [string, number, number]> = {
	goo: ["#4be06a", 1.5, 0.75],
	ice: ["#5cc8ff", 1.5, 0.8],
	spark: ["#ffb52e", 1.4, 0.45],
	shell: ["#d29a52", 1.6, 0.8],
	star: ["#ffd23f", 1.4, 0.5],
};
const auraLooks: Record<AuraKind, string> = {
	overload: "#ffb21a",
	frozen: "#5cc8ff",
	stun: "#ffd23f",
	charge: "#ff6fd0",
};
const fields: Record<FieldKind, number> = {
	fire: 1.7,
	stink: 2.5,
	web: 2,
	dust: 2.2,
	goo: 2,
};

const rings = (Object.keys(ringLooks) as RingKind[]).map((kind): Cast => {
	const [color, radius, time] = ringLooks[kind];
	return {
		id: `ring-${kind}`,
		length: time + 0.3,
		moments: [time * 0.12, time * 0.38, time * 0.72],
		begin(effects, who) {
			effects.ring({
				kind,
				at: foot(who),
				radius,
				color,
				time,
				strength: who.strength,
			});
			return nothing;
		},
	};
});
const bursts = (Object.keys(burstLooks) as BurstKind[]).map((kind): Cast => {
	const [color, size, time] = burstLooks[kind];
	return {
		id: `burst-${kind}`,
		length: time + 0.3,
		moments: [time * 0.1, time * 0.36, time * 0.7],
		begin(effects, who) {
			effects.burst({
				kind,
				at: prey(who, 0.8),
				size,
				color,
				time,
				strength: who.strength,
			});
			return nothing;
		},
	};
});
const cones = (["fire", "frost"] as ConeKind[]).map(
	(kind): Cast => ({
		id: `cone-${kind}`,
		length: 1.6,
		moments: [0.18, 0.7, 1.22],
		view: { ahead: 1.6 },
		begin(effects, who) {
			const cone = effects.cone({
				kind,
				length: 3.5,
				arc: 0.95,
				strength: who.strength,
			});
			return (age) => {
				cone.set({ at: ahead(who, bodyRadius, 0.75), dir: who.dir });
				if (age > 1.05) cone.end();
			};
		},
	}),
);
const beams = (["frost", "leech"] as const).map(
	(kind): Cast => ({
		id: `beam-${kind}`,
		length: 1.7,
		moments: [0.05, 0.7, 1.48],
		begin(effects, who) {
			const beam = effects.beam({
				kind,
				color: kind === "frost" ? "#4fc3ff" : "#f0486e",
				width: kind === "frost" ? 0.36 : 0.3,
				strength: who.strength,
			});
			return (age) => {
				beam.set({ from: ahead(who, bodyRadius, 0.95), to: prey(who, 0.85) });
				if (age > 1.35) beam.end();
			};
		},
	}),
);
const flights = (
	[
		["blade", 1.5, "#2fa9f5", 15, 8],
		["spit", 0.5, "#4be06a", 9, 6],
		["shard", 0.42, "#ffb14a", 13, 6],
	] as const
).map(
	([kind, size, color, speed, range]): Cast => ({
		id: `bolt-${kind}`,
		length: range / speed + 0.4,
		moments: [
			(range / speed) * 0.12,
			(range / speed) * 0.45,
			(range / speed) * 0.8,
		],
		view: { ahead: 3.8 },
		begin(effects, who) {
			const bolt = effects.bolt({ kind, size, color, strength: who.strength });
			const { x, z, dir } = who;
			return (age) => {
				const far = Math.min(range, age * speed) + bodyRadius;
				bolt.set({
					at: [
						x + Math.sin(dir) * far,
						kind === "blade" ? 0.5 : 0.8,
						z + Math.cos(dir) * far,
					],
					dir,
				});
				if (age * speed > range) bolt.end();
			};
		},
	}),
);
const saw: Cast = {
	id: "bolt-saw",
	length: 1.5,
	moments: [0.12, 0.42, 0.95],
	view: { ahead: 3.8 },
	begin(effects, who) {
		const bolt = effects.bolt({
			kind: "saw",
			size: 1.15,
			color: "#ff7d3a",
			strength: who.strength,
		});
		const { x, z, dir } = who;
		return (age) => {
			// Out for six meters and back.
			const way = Math.sin(Math.min(1, age / 1.2) * Math.PI);
			const far = way * 5.4 + bodyRadius;
			const side = Math.sin(Math.min(1, age / 1.2) * Math.PI * 2) * 0.9;
			bolt.set({
				at: [
					x + Math.sin(dir) * far + Math.cos(dir) * side,
					0.45,
					z + Math.cos(dir) * far - Math.sin(dir) * side,
				],
				dir: age < 0.6 ? dir : dir + Math.PI,
			});
			if (age > 1.2) bolt.end();
		};
	},
};
const areas = (Object.keys(fields) as FieldKind[]).map(
	(kind): Cast => ({
		id: `field-${kind}`,
		length: 4.4,
		moments: [0.14, 1.6, 3.7],
		begin(effects, who) {
			const field = effects.field({
				kind,
				radius: fields[kind],
				life: 4,
				strength: who.strength,
			});
			const at = prey(who, 0);
			return (age) => field.set({ at, left: 4 - age });
		},
	}),
);
const warnings = (
	[
		["circle", false],
		["circle", true],
		["lane", false],
		["lane", true],
		["cone", false],
		["cone", true],
	] as [TelegraphShape, boolean][]
).map(
	([shape, danger]): Cast => ({
		id: `telegraph-${shape}${danger ? "-danger" : ""}`,
		length: 1.5,
		moments: [0.2, 0.75, 1.13],
		view: { ahead: shape === "circle" ? 0 : 2 },
		begin(effects, who) {
			const warning = effects.telegraph({
				shape,
				radius: shape === "circle" ? 2.2 : shape === "lane" ? 0.8 : 3.6,
				length: 5.5,
				arc: 1.2,
				danger,
			});
			return (age) => {
				warning.set({
					at: shape === "circle" ? prey(who, 0) : foot(who),
					dir: who.dir,
					progress: age / 1.2,
					fixed: age > 0.4,
				});
				if (age > 1.2) warning.end();
			};
		},
	}),
);
const auras = (Object.keys(auraLooks) as AuraKind[]).map(
	(kind): Cast => ({
		id: `aura-${kind}`,
		length: 2.4,
		moments: [0.12, 0.8, 1.7],
		view: { away: 12 },
		begin(effects, who) {
			const aura = effects.aura({
				kind,
				radius: bodyRadius,
				color: auraLooks[kind],
				strength: who.strength,
			});
			return (age) => {
				aura.set({
					at: foot(who),
					power: kind === "charge" ? Math.min(1, age / 1.8) : 1,
				});
				if (age > 2) aura.end();
			};
		},
	}),
);

export const casts: readonly Cast[] = [
	{
		id: "slash-claw",
		length: 0.8,
		moments: [0.05, 0.12, 0.26],
		begin(effects, who) {
			const snip = (reverse: boolean) =>
				effects.slash({
					at: [who.x, 0.75, who.z],
					dir: who.dir,
					radius: 2.2,
					arc: 1.7,
					color: "#ff7a1f",
					tilt: reverse ? 0.3 : -0.3,
					reverse,
					time: 0.32,
					strength: who.strength,
				});
			snip(false);
			let again = true;
			return (age) => {
				if (again && age >= 0.16) {
					again = false;
					snip(true);
				}
			};
		},
	},
	{
		id: "slash-whip",
		length: 0.8,
		moments: [0.07, 0.18, 0.34],
		begin(effects, who) {
			effects.slash({
				at: [who.x, 0.5, who.z],
				dir: who.dir,
				radius: 2.5,
				arc: 3.5,
				width: 0.8,
				color: "#e44bd0",
				time: 0.48,
				strength: who.strength,
			});
			return nothing;
		},
	},
	...rings,
	{
		id: "chain",
		length: 0.8,
		moments: [0.05, 0.14, 0.32],
		begin(effects, who) {
			const side = Math.cos(who.dir);
			effects.chain({
				points: [
					[who.x, 1.7, who.z],
					prey(who, 0.9),
					[who.tx + side * 2.2, 0.9, who.tz - 1.6],
					[who.tx + side * 3.6, 0.9, who.tz + 0.9],
				],
				color: "#ffc928",
				strength: who.strength,
			});
			return nothing;
		},
	},
	...bursts,
	{
		id: "gust",
		length: 1,
		moments: [0.12, 0.32, 0.52],
		view: { ahead: 1.6 },
		begin(effects, who) {
			effects.gust({
				at: ahead(who, 0.3, 0.6),
				dir: who.dir,
				length: 3.8,
				arc: 1.5,
				color: "#9fe8f5",
				time: 0.75,
				strength: who.strength,
			});
			return nothing;
		},
	},
	...cones,
	...beams,
	flights[0],
	saw,
	flights[1],
	flights[2],
	...areas,
	{
		id: "guard",
		length: 3,
		moments: [0.5, 1.04, 2.3],
		view: { away: 12 },
		begin(effects, who) {
			const guard = effects.guard({
				color: "#f0a03c",
				radius: bodyRadius * 1.75,
				arc: 2.1,
				height: 1.45,
				strength: who.strength,
			});
			return (age) => {
				const hits = Math.floor(age);
				guard.set({
					at: foot(who),
					dir: who.dir,
					whole: 1 - Math.min(2, hits) * 0.42,
					hit: hits > 0 ? Math.max(0, 1 - (age - hits) / 0.35) : 0,
				});
				if (age > 2.7) guard.end();
			};
		},
	},
	...warnings,
	...auras,
];
