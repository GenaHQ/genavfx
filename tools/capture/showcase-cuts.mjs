// Which parts of which takes make each README clip and the demo video.
//
// A cut is [take, from, seconds] in seconds of the take, optionally followed by
// [zoom, x, y]: enlarge by `zoom` around a point given as fractions of the frame.
// The scenes spend 6 s on each ultimate, so act n of a scene starts at 6 × n.

/** Animated WebP files for the README, written as docs/media/showcase-<name>.webp. */
export const clips = {
	hero: {
		width: 720,
		fps: 12,
		quality: 45,
		parts: [
			["court", 2.6, 2.2], // Imperial Dragon
			["court", 8.4, 2.2], // Vermilion Phoenix
			["altar", 2.8, 2.2], // Kun Peng
			["court", 14.8, 2.2], // White Tiger
		],
	},
	...tiles(384, 10, 45, {
		"myriad-swords": [["court", 26.2, 3.4]],
		"black-tortoise": [["court", 19.8, 3.4]],
		"thunder-suanni": [["altar", 13.8, 3.4]],
		"divine-willow": [["altar", 38.2, 3.4]],
		"six-realms-wheel": [["altar", 45.0, 3.6]],
		"heavenly-tribulation": [["altar", 63.4, 3.4]],
	}),
	...tiles(384, 10, 50, {
		studio: [["studio", 3.4, 5.5, 1.7, 0.5, 0.46]],
		combat: [["combat", 0.8, 3.8]],
		survival: [["survival", 0.6, 4]],
	}),
	...tiles(320, 12, 55, {
		skills: [["skills", 2, 3.2, 1.5, 0.52, 0.56]],
		parcel: [
			["parcel", 2, 1.6, 1.3, 0.49, 0.56],
			["parcel", 7.8, 2.4, 1.3, 0.49, 0.56],
		],
		temporal: [["temporal", 4.2, 3.4]],
		mechanical: [["mechanical", 2.4, 3.6, 1.4, 0.48, 0.45]],
		attached: [
			["attached", 0.6, 2, 2.4, 0.55, 0.52],
			["attached", 8.6, 2, 3, 0.74, 0.4],
		],
		planet: [
			["planet", 0.5, 2, 1.4, 0.565, 0.5],
			["planet", 3.6, 2, 1.4, 0.565, 0.45],
		],
		drawing: [
			["drawing", 0.4, 2.4, 1.3, 0.57, 0.5],
			["drawing", 7.6, 2, 1.5, 0.55, 0.45],
		],
		particles: [["particles", 5.4, 3.6, 1.4, 0.49, 0.45]],
	}),
};

function tiles(width, fps, quality, all) {
	return Object.fromEntries(
		Object.entries(all).map(([name, parts]) => [
			name,
			{ width, fps, quality, parts },
		]),
	);
}

/** The words of the demo video. They repeat what the README says. */
export const card = {
	tagline: "Create Once. Render Anywhere.",
	facts: "Procedural VFX in Rust and WebAssembly · Three.js · PixiJS",
	links: ["github.com/GenaHQ/genavfx", "vfx.quickplaynow.com"],
	seconds: 4.5,
};

const summon = (name) => [name, "one of 33 summoned ultimates"];
/** The demo video in order. `title` shows the opening card, `caption` a line of text. */
export const video = [
	{ cut: ["court", 1.4, 4], title: true },
	{ cut: ["court", 7.2, 3.6], caption: summon("Vermilion Phoenix") },
	{ cut: ["court", 13.4, 3.6], caption: summon("White Tiger") },
	{ cut: ["altar", 1.6, 3.6], caption: summon("Kun Peng") },
	{ cut: ["court", 25.6, 4.2], caption: summon("Myriad Swords") },
	{ cut: ["altar", 44.4, 4.4], caption: summon("Six Realms Wheel") },
	{ cut: ["altar", 63.2, 3.8], caption: summon("Heavenly Tribulation") },
	{
		cut: ["combat-editor", 0.4, 4.8],
		caption: ["Combat", "59 techniques and editable Fight Plans"],
	},
	{
		cut: ["studio", 3.3, 5.6],
		caption: ["Studio", "browse and play 143 effects"],
	},
	{
		cut: ["survival", 0.5, 5.5],
		caption: ["Survival", "six heroes, 47 ultimates, six waves"],
	},
	{
		cut: ["skills", 2, 2.8, 1.5, 0.52, 0.56],
		caption: ["Skills", "combat effects seen from above"],
	},
	{
		cut: ["temporal", 4.2, 3.2],
		caption: ["Temporal", "a ride that can be reversed and sought"],
	},
	{
		cut: ["parcel", 7.6, 2.8, 1.3, 0.49, 0.56],
		caption: ["Parcel", "parcels that turn to glass, shake and open"],
	},
	{
		cut: ["mechanical", 2.4, 2.8, 1.4, 0.48, 0.45],
		caption: ["Mechanical", "impacts, beams, springs and wakes"],
	},
	{
		cut: ["drawing", 0.4, 2.6, 1.3, 0.57, 0.5],
		caption: ["Drawing", "live ink, runes and swarms"],
	},
	{
		cut: ["planet", 0.5, 2.4, 1.4, 0.565, 0.5],
		caption: ["Planet", "ocean, waterfall, clouds and plants"],
	},
];
