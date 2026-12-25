// Cuts subdivide a continuous action. Sampling absolute time also supports reverse seeks.
const hall = [
	"Opening ward",
	"Ember return",
	"Vault ascent",
	"Aerial riposte",
	"Crossfire",
	"Pursuit",
	"Descending strike",
	"Crystal guard",
	"Counterspell",
	"High volley",
	"Twin currents",
	"Beam clash",
	"Final pulse",
];
const meadow = [
	"Ambush",
	"First volley",
	"Rising guard",
	"Midair parry",
	"Return volley",
	"Dive",
	"Close encounter",
	"Counterstrike",
	"Separation",
	"Skyward volley",
	"Convergence",
	"Last light",
];
// The scenes use the first eight ultimates, the first fifteen sculpted ones and four of the palms.
const skillNames: Record<number, string> = {
	0: "Heaven's Judgment",
	1: "Black Hole",
	2: "Thunder Dragon",
	3: "Time Fracture",
	4: "Crimson Moon",
	5: "Ice Prison",
	6: "Dimensional Rift",
	7: "Phoenix Rebirth",
	14: "Imperial Dragon",
	15: "Vermilion Phoenix",
	16: "White Tiger",
	17: "Black Tortoise",
	18: "Dharma Colossus",
	19: "Myriad Swords",
	20: "Buddha Palm",
	21: "Kun Peng",
	22: "Thunder Suanni",
	23: "Six Realms Wheel",
	24: "Bell of Ages",
	25: "Nine-Leaf Sword",
	26: "Mirrored Selves",
	27: "Divine Willow",
	28: "Heavenly Tribulation",
	29: "Repentant Dragon Palm",
	30: "Soaring Dragon Palm",
	37: "Twin Dragon Palm",
	40: "Six Dragon Palm",
};
function scene(
	name: string,
	setting: string,
	themes: string[],
	skills: number[],
) {
	return {
		name,
		setting,
		themes,
		skills,
		acts: skills.map((id) => skillNames[id]),
		duration: skills.length * 6,
		shots: skills.length * 3,
	};
}
const showcases = [
	scene(
		"Samurai Duel",
		"Cherry orchard",
		["Sword duels", "Moonlight"],
		[4, 3, 6, 0],
	),
	scene("Dragon Boss", "Volcanic ruins", ["Boss battle", "Fire"], [7, 5, 4, 2]),
	scene(
		"Floating Islands",
		"Sky gardens",
		["Spell duels", "Aerial"],
		[2, 1, 6, 7],
	),
	scene(
		"Cyber Arena",
		"Neon city",
		["Sword duels", "Time Fracture"],
		[3, 6, 1, 2],
	),
	scene(
		"Frozen Lake",
		"Ice fields",
		["Sword duels", "Ice Prison"],
		[3, 7, 2, 5],
	),
	scene("Army Battle", "Banner field", ["Siege", "Fire"], [0, 4, 1, 7]),
	scene(
		"Celestial Court",
		"Cloud temple",
		["Spell duels", "Divine beasts"],
		[14, 15, 16, 17, 19, 20, 18],
	),
	scene(
		"Astral Altar",
		"Starlit ruins",
		["Divine beasts", "Dragon palms"],
		[21, 30, 22, 25, 26, 37, 27, 23, 40, 24, 28, 29],
	),
];

/** Skill ID for an act, or -1 for a classic duel. */
export function sceneSkill(index: number, act: number): number {
	return index < 2 ? -1 : showcases[index - 2].skills[act];
}

/**
 * Showcase duels exported from `@genavfx/three/scenes`. The array index selects the duel in `cue`
 * and `createDuelStage`. `duration` is in seconds, `acts` lists act titles and `shots` is the camera shot count.
 */
export const duels = [
	{
		name: "Vault of Embers",
		setting: "Moonlit hall",
		themes: ["Spell duels", "Gothic night", "Beam clash"],
		acts: hall,
		duration: 44,
		shots: 32,
	},
	{
		name: "Afterglow",
		setting: "Sunset aqueduct",
		themes: ["Spell duels", "Sunset meadow", "Ambush"],
		acts: meadow,
		duration: 62.4,
		shots: 34,
	},
	...showcases,
];
/**
 * Locate the act and camera shot at an absolute time. Acts have equal length.
 * @param index Index into `duels`.
 * @param time Seconds, clamped to the duel.
 * @returns Zero-based `act`, `cut` within the act and `shot` within the duel, the `cuts` in this act and progress
 * from 0 to 1 through the act (`phase`) and shot (`local`).
 */
export function cue(index: number, time: number) {
	const { acts, duration, shots } = duels[index];
	const progress = Math.max(0, Math.min(1, time / duration)) * acts.length;
	const act = Math.min(acts.length - 1, Math.floor(progress));
	const phase = progress - act;
	const first = Math.round((act * shots) / acts.length);
	const cuts = Math.round(((act + 1) * shots) / acts.length) - first;
	const cut = Math.min(cuts - 1, Math.floor(phase * cuts));
	return {
		act,
		phase,
		cut,
		cuts,
		shot: first + cut,
		local: phase * cuts - cut,
	};
}
