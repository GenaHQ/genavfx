import type { Element, Point } from "@genavfx/combat";

export const reactionNames = {
	steam: "Steam",
	chain: "Chain Lightning",
	tornado: "Fire Tornado",
	shatter: "Ice Shatter",
	eclipse: "Eclipse",
	magma: "Magma",
} as const;
export type Reaction = keyof typeof reactionNames;
export type ElementHit = {
	time: number;
	point: Point;
	target: number;
	element: Element | "hammer";
	reaction?: Reaction;
	direction: number;
};
export const elementColors = {
	fire: "#ff6029",
	ice: "#81eaff",
	water: "#378aff",
	lightning: "#bc91ff",
	wind: "#58ffd3",
	earth: "#e39951",
	dark: "#a05aff",
	light: "#ffe78b",
} satisfies Record<Element, string>;
export function elementLabel(element: Element) {
	return element.charAt(0).toUpperCase() + element.slice(1);
}
