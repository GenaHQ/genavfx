// Name-based detection of the body points an effect can follow. No engine imports,
// so the same table can be reused for any skeleton that exposes bone names.

/** Attachment points in the order they are offered. */
export const anchors = [
	"Right hand",
	"Left hand",
	"Head",
	"Chest",
	"Hips",
	"Right foot",
	"Left foot",
] as const;
export type Anchor = (typeof anchors)[number];

const digits = [
	"thumb",
	"index",
	"middle",
	"ring",
	"pinky",
	"little",
	"finger",
];
// Helper bones that carry a body-part word without being the joint itself.
const helpers = ["ik", "twist", "roll", "end", "top", "nub", "pole", "target"];

/** "mixamorigRightHand", "J_Bip_R_Hand", "hand.R" and "hand_r" all yield hand and a side. */
export function tokens(name: string): string[] {
	return name
		.replace(/^mixamorig\d*/i, "")
		.replace(/([a-z])([A-Z])/g, "$1 $2")
		.replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
		.replace(/([A-Za-z])(\d)/g, "$1 $2")
		.toLowerCase()
		.split(/[^a-z0-9]+/)
		.filter(Boolean);
}

/**
 * Match bone names against common humanoid conventions. Pass names parent first.
 * The outermost match wins. The chest is an explicit chest bone or, failing that,
 * the highest-numbered spine bone. Anchors without a match are omitted.
 */
export function detectAnchors(
	names: readonly string[],
): Partial<Record<Anchor, string>> {
	const found: Partial<Record<Anchor, string>> = {};
	let chest = 0;
	for (const name of names) {
		const words = tokens(name);
		if (words.some((word) => helpers.includes(word))) continue;
		const has = (word: string) => words.includes(word);
		const side =
			has("right") || has("r")
				? "Right"
				: has("left") || has("l")
					? "Left"
					: undefined;
		const digit = words.some((word) => digits.includes(word));
		let anchor: Anchor | undefined;
		if (side && !digit && has("hand")) anchor = `${side} hand`;
		else if (side && !digit && has("foot")) anchor = `${side} foot`;
		else if (!side && has("head")) anchor = "Head";
		else if (!side && (has("hips") || has("hip") || has("pelvis")))
			anchor = "Hips";
		if (anchor) {
			found[anchor] ??= name;
			continue;
		}
		if (side) continue;
		const number = Number(words.find((word) => /^\d+$/.test(word)) ?? 0);
		const rank = has("chest")
			? has("upper")
				? 300
				: 200
			: has("spine")
				? 100 + number
				: 0;
		if (rank > chest) {
			chest = rank;
			found.Chest = name;
		}
	}
	return found;
}
