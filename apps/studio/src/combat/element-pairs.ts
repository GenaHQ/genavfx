import { baseAttack, type Element, type Technique } from "@genavfx/combat";

export type Pair = readonly [Element, Element | undefined];
/** Two hits in a row that react with each other. A blank element is the hammer. */
export const pairs: Record<string, Pair> = {
	"Fire + Ice": ["fire", "ice"],
	"Water + Lightning": ["water", "lightning"],
	"Wind + Fire": ["wind", "fire"],
	"Ice + Hammer": ["ice", undefined],
	"Dark + Light": ["dark", "light"],
	"Earth + Fire": ["earth", "fire"],
};
/** Whether an attack can deliver a pair. The hammer needs a hammer attack. */
export const pairFits = (name: string, attack: Technique) =>
	name !== "Ice + Hammer" || baseAttack(attack) === "Meteor Hammer";
