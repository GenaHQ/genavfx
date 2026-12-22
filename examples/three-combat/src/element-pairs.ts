import { baseAttack, type Element, type Technique } from "@genavfx/combat";

export type Pair = readonly [Element, Element | undefined];
const pairs: Record<string, Pair> = {
	"Fire + Ice": ["fire", "ice"],
	"Water + Lightning": ["water", "lightning"],
	"Wind + Fire": ["wind", "fire"],
	"Ice + Hammer": ["ice", undefined],
	"Dark + Light": ["dark", "light"],
	"Earth + Fire": ["earth", "fire"],
};
export function elementPairs(select: HTMLSelectElement) {
	for (const key of Object.keys(pairs)) select.add(new Option(key, key));
	const hammer = Array.from(select.options).find(
		(o) => o.value === "Ice + Hammer",
	);
	return (move: Technique) => {
		if (hammer) {
			hammer.disabled = baseAttack(move) !== "Meteor Hammer";
			if (hammer.disabled && hammer.selected) select.selectedIndex = 0;
		}
		return pairs[select.value] as Pair | undefined;
	};
}
