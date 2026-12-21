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
];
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
