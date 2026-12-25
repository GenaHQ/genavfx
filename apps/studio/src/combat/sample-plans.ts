import type { FightStep, Technique } from "@genavfx/combat";

function move(
	attacker: 0 | 1,
	attack: Technique,
	outcome: FightStep["outcome"],
	dash = true,
): FightStep {
	return { attacker, attack, outcome, dash };
}

function shot(
	attacker: 0 | 1,
	attack: Technique,
	outcome: FightStep["outcome"],
	camera: FightStep["camera"],
	action?: FightStep["action"],
): FightStep {
	return {
		...move(attacker, attack, outcome),
		camera,
		action,
		depth: camera === "impact" ? 0.45 : 0,
		shake: action === "slam" ? 1.5 : 1,
	};
}
function cast(
	attacker: 0 | 1,
	attack: Technique,
	element: FightStep["element"],
	camera: FightStep["camera"] = "dynamic",
	action?: FightStep["action"],
): FightStep {
	return { ...shot(attacker, attack, "hit", camera, action), element };
}

type Skill = NonNullable<FightStep["opposingUltimate"]>;
function duel(
	attacker: 0 | 1,
	attack: Skill,
	opposingUltimate: Skill,
): FightStep {
	return {
		...move(attacker, attack, "clash"),
		opposingUltimate,
		camera: "dynamic",
	};
}
/** A palm meets another form, follows an exchange, then answers a second palm. */
function palm(
	attacker: 0 | 1,
	attack: Skill,
	rival: Skill,
	exchange: FightStep,
	next: Skill,
): FightStep[] {
	return [
		duel(attacker, attack, rival),
		exchange,
		move(attacker, next, "hit"),
		duel(attacker ? 0 : 1, attack, next),
	];
}
// Each sequence can be loaded as a new editable draft.
export const samplePlans = {
	"Solar Nova": [
		duel(0, "Solar Nova", "Black Hole"),
		move(1, "Rising Slash", "parry"),
		move(0, "Phoenix Rebirth", "hit"),
		duel(1, "Solar Nova", "Crimson Moon"),
	],
	"Tidal Serpent": [
		duel(1, "Tidal Serpent", "Thunder Dragon"),
		move(0, "Frost Needle", "dodge"),
		move(1, "Ice Prison", "hit"),
		duel(0, "Tidal Serpent", "Phoenix Rebirth"),
	],
	"Gravity Lance": [
		duel(0, "Gravity Lance", "Dimensional Rift"),
		move(1, "Whirlwind", "guard"),
		move(0, "Time Fracture", "hit"),
		duel(1, "Gravity Lance", "Jade Cyclone"),
	],
	"Jade Cyclone": [
		duel(1, "Jade Cyclone", "Ice Prison"),
		move(0, "Low Sweep", "parry"),
		move(1, "Thunder Dragon", "hit"),
		duel(0, "Jade Cyclone", "Starfall"),
	],
	Starfall: [
		duel(0, "Starfall", "Heaven's Judgment"),
		move(1, "Vault Breaker", "dodge"),
		move(0, "Black Hole", "hit"),
		duel(1, "Starfall", "Aurora Prism"),
	],
	"Aurora Prism": [
		duel(1, "Aurora Prism", "Time Fracture"),
		move(0, "Piercing Thrust", "guard"),
		move(1, "Crimson Moon", "hit"),
		duel(0, "Aurora Prism", "Solar Nova"),
	],
	"Heaven's Judgment": [
		shot(0, "Rising Slash", "guard", "ground"),
		shot(1, "Time Fracture", "hit", "dynamic"),
		shot(0, "Dimensional Rift", "hit", "dynamic"),
		shot(1, "Heaven's Judgment", "hit", "dynamic", "finisher"),
	],
	"Thunder Dragon": [
		cast(1, "Piercing Thrust", "water", "ground"),
		cast(0, "Thunder Dragon", "lightning", "dynamic", "teleport"),
		shot(1, "Ice Prison", "hit", "dynamic"),
		shot(0, "Phoenix Rebirth", "hit", "dynamic", "finisher"),
	],
	"Crimson Moon": [
		shot(1, "Whirlwind", "parry", "impact"),
		shot(0, "Time Fracture", "hit", "dynamic"),
		shot(1, "Black Hole", "hit", "dynamic"),
		shot(0, "Crimson Moon", "hit", "dynamic", "finisher"),
	],
	"Phoenix Rebirth": [
		cast(0, "Ice Prison", "ice"),
		cast(1, "Phoenix Rebirth", "fire", "dynamic", "teleport"),
		shot(0, "Heaven's Judgment", "guard", "dynamic"),
		shot(1, "Thunder Dragon", "hit", "dynamic", "finisher"),
	],
	"Black Hole": [
		cast(1, "Dimensional Rift", "dark"),
		cast(0, "Black Hole", "light", "dynamic", "teleport"),
		shot(1, "Crimson Moon", "clash", "dynamic"),
		shot(0, "Ice Prison", "hit", "dynamic", "finisher"),
	],
	"Imperial Dragon": [
		duel(0, "Imperial Dragon", "Vermilion Phoenix"),
		move(1, "Rising Slash", "parry"),
		move(0, "Buddha Palm", "hit"),
		duel(1, "Imperial Dragon", "White Tiger"),
	],
	"Vermilion Phoenix": [
		duel(1, "Vermilion Phoenix", "Tidal Serpent"),
		move(0, "Low Sweep", "guard"),
		move(1, "Imperial Dragon", "hit"),
		duel(0, "Vermilion Phoenix", "Dharma Colossus"),
	],
	"White Tiger": [
		duel(0, "White Tiger", "Black Tortoise"),
		move(1, "Whirlwind", "dodge"),
		move(0, "Vermilion Phoenix", "hit"),
		duel(1, "White Tiger", "Thunder Dragon"),
	],
	"Black Tortoise": [
		duel(1, "Black Tortoise", "Imperial Dragon"),
		move(0, "Piercing Thrust", "guard"),
		move(1, "White Tiger", "hit"),
		duel(0, "Black Tortoise", "Gravity Lance"),
	],
	"Dharma Colossus": [
		duel(0, "Dharma Colossus", "Myriad Swords"),
		move(1, "Vault Breaker", "dodge"),
		move(0, "Black Tortoise", "hit"),
		duel(1, "Dharma Colossus", "Heaven's Judgment"),
	],
	"Myriad Swords": [
		duel(1, "Myriad Swords", "White Tiger"),
		move(0, "Crescent Cleave", "parry"),
		move(1, "Dharma Colossus", "hit"),
		duel(0, "Myriad Swords", "Buddha Palm"),
	],
	"Buddha Palm": [
		duel(0, "Buddha Palm", "Dharma Colossus"),
		move(1, "Frost Needle", "dodge"),
		move(0, "Myriad Swords", "hit"),
		duel(1, "Buddha Palm", "Phoenix Rebirth"),
	],
	"Kun Peng": [
		duel(0, "Kun Peng", "Tidal Serpent"),
		move(1, "Rising Slash", "parry"),
		move(0, "Thunder Suanni", "hit"),
		duel(1, "Kun Peng", "Imperial Dragon"),
	],
	"Thunder Suanni": [
		duel(1, "Thunder Suanni", "White Tiger"),
		move(0, "Low Sweep", "guard"),
		move(1, "Heavenly Tribulation", "hit"),
		duel(0, "Thunder Suanni", "Kun Peng"),
	],
	"Six Realms Wheel": [
		duel(0, "Six Realms Wheel", "Bell of Ages"),
		move(1, "Whirlwind", "dodge"),
		move(0, "Mirrored Selves", "hit"),
		duel(1, "Six Realms Wheel", "Black Hole"),
	],
	"Bell of Ages": [
		duel(1, "Bell of Ages", "Buddha Palm"),
		move(0, "Piercing Thrust", "guard"),
		move(1, "Divine Willow", "hit"),
		duel(0, "Bell of Ages", "Time Fracture"),
	],
	"Nine-Leaf Sword": [
		duel(0, "Nine-Leaf Sword", "Myriad Swords"),
		move(1, "Vault Breaker", "dodge"),
		move(0, "Kun Peng", "hit"),
		duel(1, "Nine-Leaf Sword", "Divine Willow"),
	],
	"Mirrored Selves": [
		duel(1, "Mirrored Selves", "Dharma Colossus"),
		move(0, "Crescent Cleave", "parry"),
		move(1, "Six Realms Wheel", "hit"),
		duel(0, "Mirrored Selves", "Nine-Leaf Sword"),
	],
	"Divine Willow": [
		duel(0, "Divine Willow", "Vermilion Phoenix"),
		move(1, "Frost Needle", "dodge"),
		move(0, "Bell of Ages", "hit"),
		duel(1, "Divine Willow", "Heavenly Tribulation"),
	],
	"Heavenly Tribulation": [
		duel(1, "Heavenly Tribulation", "Thunder Suanni"),
		move(0, "Rising Slash", "guard"),
		move(1, "Nine-Leaf Sword", "hit"),
		duel(0, "Heavenly Tribulation", "Thunder Dragon"),
	],
	"Repentant Dragon Palm": palm(
		0,
		"Repentant Dragon Palm",
		"Dharma Colossus",
		move(1, "Whirlwind", "dodge"),
		"Soaring Dragon Palm",
	),
	"Soaring Dragon Palm": palm(
		1,
		"Soaring Dragon Palm",
		"Vermilion Phoenix",
		move(0, "Low Sweep", "guard"),
		"Field Dragon Palm",
	),
	"Field Dragon Palm": palm(
		0,
		"Field Dragon Palm",
		"Divine Willow",
		move(1, "Rising Slash", "parry"),
		"Wild Goose Palm",
	),
	"Wild Goose Palm": palm(
		1,
		"Wild Goose Palm",
		"Kun Peng",
		move(0, "Frost Needle", "dodge"),
		"Hidden Dragon Palm",
	),
	"Hidden Dragon Palm": palm(
		0,
		"Hidden Dragon Palm",
		"Dimensional Rift",
		move(1, "Vault Breaker", "guard"),
		"River Dragon Palm",
	),
	"River Dragon Palm": palm(
		1,
		"River Dragon Palm",
		"Tidal Serpent",
		move(0, "Piercing Thrust", "parry"),
		"Coiling Dragon Palm",
	),
	"Coiling Dragon Palm": palm(
		0,
		"Coiling Dragon Palm",
		"Jade Cyclone",
		move(1, "Whirlwind", "dodge"),
		"Abyss Dragon Palm",
	),
	"Abyss Dragon Palm": palm(
		1,
		"Abyss Dragon Palm",
		"Black Hole",
		move(0, "Low Sweep", "guard"),
		"Twin Dragon Palm",
	),
	"Twin Dragon Palm": palm(
		0,
		"Twin Dragon Palm",
		"Mirrored Selves",
		move(1, "Rising Slash", "parry"),
		"Tail Sweep Palm",
	),
	"Tail Sweep Palm": palm(
		1,
		"Tail Sweep Palm",
		"White Tiger",
		move(0, "Frost Needle", "dodge"),
		"Sudden Dragon Palm",
	),
	"Sudden Dragon Palm": palm(
		0,
		"Sudden Dragon Palm",
		"Time Fracture",
		move(1, "Vault Breaker", "guard"),
		"Six Dragon Palm",
	),
	"Six Dragon Palm": palm(
		1,
		"Six Dragon Palm",
		"Six Realms Wheel",
		move(0, "Piercing Thrust", "parry"),
		"Cloud Dragon Palm",
	),
	"Cloud Dragon Palm": palm(
		0,
		"Cloud Dragon Palm",
		"Heavenly Tribulation",
		move(1, "Whirlwind", "dodge"),
		"Waning Dragon Palm",
	),
	"Waning Dragon Palm": palm(
		1,
		"Waning Dragon Palm",
		"Myriad Swords",
		move(0, "Low Sweep", "guard"),
		"Warring Dragon Palm",
	),
	"Warring Dragon Palm": palm(
		0,
		"Warring Dragon Palm",
		"Imperial Dragon",
		move(1, "Rising Slash", "parry"),
		"Frost Dragon Palm",
	),
	"Frost Dragon Palm": palm(
		1,
		"Frost Dragon Palm",
		"Ice Prison",
		move(0, "Frost Needle", "dodge"),
		"Ram Horn Palm",
	),
	"Ram Horn Palm": palm(
		0,
		"Ram Horn Palm",
		"Thunder Suanni",
		move(1, "Vault Breaker", "guard"),
		"Quaking Dragon Palm",
	),
	"Quaking Dragon Palm": palm(
		1,
		"Quaking Dragon Palm",
		"Black Tortoise",
		move(0, "Piercing Thrust", "parry"),
		"Repentant Dragon Palm",
	),
	Steam: [
		cast(0, "Frost Needle", "ice", "projectile"),
		cast(0, "Ember Volley", "fire", "bullet"),
		cast(1, "Whirlwind", "wind", "ground"),
		cast(1, "Solar Furnace", "fire", "dynamic", "finisher"),
	],
	"Chain Lightning": [
		cast(0, "Piercing Thrust", "water", "ground"),
		cast(1, "Static Fang", "lightning", "shoulder", "teleport"),
		cast(1, "Rising Slash", "dark"),
		cast(0, "Crescent Cleave", "light", "bullet", "teleport"),
	],
	"Fire Tornado": [
		cast(1, "Whirlwind", "wind", "aerial"),
		cast(1, "Crescent Cleave", "fire", "ground"),
		cast(0, "Low Sweep", "earth"),
		cast(0, "Meteor Hammer", "fire", "bullet", "finisher"),
	],
	"Ice Shatter": [
		cast(0, "Frost Needle", "ice", "projectile"),
		cast(0, "Rising Slash", undefined, "ground", "launch"),
		cast(0, "Whirlwind", undefined, "shoulder", "air"),
		cast(0, "Vault Breaker", undefined, "bullet", "slam"),
		cast(1, "Static Fang", "water"),
		cast(1, "Storm Lance", "lightning", "dynamic", "finisher"),
	],
	Eclipse: [
		cast(1, "Static Fang", "dark", "projectile"),
		cast(0, "Rising Slash", "light", "bullet", "teleport"),
		cast(0, "Ember Volley", "fire"),
		cast(1, "Frost Needle", "ice", "dynamic", "teleport"),
	],
	Magma: [
		cast(1, "Low Sweep", "earth", "ground"),
		cast(1, "Vault Breaker", "fire", "aerial"),
		cast(0, "Piercing Thrust", "water", "shoulder"),
		cast(0, "Storm Lance", "lightning", "projectile"),
		cast(1, "Rising Slash", "wind", "ground"),
		cast(1, "Whirlwind", "fire", "bullet", "finisher"),
	],
	"Perfect Parry": [
		shot(0, "Piercing Thrust", "parry", "impact"),
		shot(1, "Crescent Cleave", "dodge", "ground"),
		shot(0, "Whirlwind", "parry", "bullet"),
		shot(1, "Rising Slash", "hit", "dynamic", "finisher"),
	],
	"Weapon Clash": [
		shot(1, "Crescent Cleave", "clash", "ground"),
		shot(0, "Rising Slash", "clash", "bullet"),
		shot(1, "Meteor Hammer", "parry", "shoulder"),
		shot(0, "Piercing Thrust", "hit", "impact", "finisher"),
	],
	"Shield Break": [
		shot(1, "Frost Needle", "guard", "projectile"),
		shot(1, "Ember Volley", "guard", "shoulder"),
		shot(1, "Storm Lance", "guard", "impact"),
		shot(1, "Vault Breaker", "break", "bullet"),
		shot(1, "Whirlwind", "hit", "dynamic", "finisher"),
	],
	"Air Combo": [
		shot(0, "Rising Slash", "hit", "ground", "launch"),
		shot(0, "Piercing Thrust", "hit", "shoulder", "air"),
		shot(0, "Whirlwind", "hit", "bullet", "air"),
		shot(0, "Vault Breaker", "hit", "aerial", "slam"),
	],
	"Teleport Strike": [
		shot(1, "Static Fang", "dodge", "projectile"),
		shot(0, "Crescent Cleave", "parry", "shoulder", "teleport"),
		shot(1, "Low Sweep", "hit", "ground", "teleport"),
		shot(1, "Rising Slash", "hit", "impact", "launch"),
		shot(1, "Whirlwind", "hit", "bullet", "air"),
		shot(1, "Meteor Hammer", "hit", "aerial", "slam"),
	],
	Finisher: [
		shot(0, "Crescent Cleave", "clash", "impact"),
		shot(1, "Piercing Thrust", "dodge", "ground"),
		shot(0, "Rising Slash", "hit", "shoulder", "teleport"),
		shot(0, "Whirlwind", "guard", "dynamic"),
		shot(0, "Vault Breaker", "break", "impact"),
		shot(0, "Rising Slash", "hit", "ground", "launch"),
		shot(0, "Whirlwind", "hit", "bullet", "air"),
		shot(0, "Meteor Hammer", "hit", "aerial", "slam"),
		shot(0, "Crescent Cleave", "hit", "dynamic", "finisher"),
	],
	"Rising Slash": [
		move(0, "Crescent Cleave", "hit"),
		move(0, "Rising Slash", "guard", false),
		move(1, "Piercing Thrust", "dodge"),
		move(0, "Whirlwind", "hit"),
	],
	"Low Sweep": [
		move(1, "Piercing Thrust", "guard"),
		move(0, "Low Sweep", "dodge", false),
		move(1, "Low Sweep", "hit"),
		move(1, "Piercing Thrust", "hit", false),
	],
	Whirlwind: [
		move(0, "Whirlwind", "dodge"),
		move(1, "Rising Slash", "guard"),
		move(0, "Crescent Cleave", "guard", false),
		move(1, "Whirlwind", "hit"),
		move(1, "Rising Slash", "hit", false),
	],
	"Ember Volley": [
		move(1, "Ember Volley", "dodge", false),
		move(0, "Frost Needle", "guard"),
		move(1, "Ember Volley", "hit", false),
		move(0, "Storm Lance", "dodge"),
		move(1, "Solar Furnace", "hit"),
	],
	"Storm Lance": [
		move(0, "Static Fang", "guard", false),
		move(1, "Storm Lance", "dodge"),
		move(0, "Ember Volley", "guard"),
		move(1, "Solar Furnace", "guard", false),
		move(0, "Storm Lance", "hit"),
	],
	"Vault Breaker": [
		move(0, "Ember Volley", "dodge", false),
		move(1, "Low Sweep", "guard"),
		move(0, "Rising Slash", "hit"),
		move(0, "Whirlwind", "guard", false),
		move(1, "Storm Lance", "dodge"),
		move(0, "Vault Breaker", "hit"),
	],
} satisfies Record<string, FightStep[]>;
