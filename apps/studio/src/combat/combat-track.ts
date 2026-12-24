// The strip over the timeline: the phases of one attack, the hits of an element
// pair, or the beats of a combo or fight plan.
import { type Beat, type Combo, phaseAt } from "@genavfx/combat";
import { moves, responseLabel, techniqueLabel } from "./cinema-director";
import type { Pair } from "./element-pairs";
import { elementLabel } from "./element-types";

export interface Segment {
	key: string;
	label: string;
	/** Follows the label where there is room for it. */
	detail?: string;
	title?: string;
	/** Width relative to the other segments. */
	weight: number;
	/** Fighter whose colour the segment carries. */
	side?: number;
}

/** Phases of a single attack that lands at `hit` seconds. */
export function phaseTrack(hit: number): Segment[] {
	return [0, 0.45, 1.05, 1.25, hit, hit + 0.15, 3].map((start, i, starts) => {
		const label = phaseAt(start, hit);
		return {
			key: String(start),
			label,
			title: label,
			weight: (starts[i + 1] ?? 4) - start,
		};
	});
}

export function pairTrack(pair: Pair): Segment[] {
	return pair.map((element) => {
		const label = element ? elementLabel(element) : "Hammer";
		return { key: label, label, weight: 1 };
	});
}

function beatName(beat: Beat) {
	if (beat.outcome !== "hit") return responseLabel(beat);
	if (beat.action) return moves[beat.action];
	return beat.counter ? "Counter" : String(beat.strike);
}

/** Beats of a combo. A custom plan numbers them and names both sides' moves. */
export function beatTrack({ beats }: Combo, custom: boolean): Segment[] {
	return beats.map((beat) => {
		const shared = { key: String(beat.index), weight: beat.duration };
		if (custom)
			return {
				...shared,
				label: String(beat.index + 1),
				detail: ` · ${techniqueLabel(beat)}`,
				title: techniqueLabel(beat),
				side: beat.attacker,
			};
		const label = beatName(beat);
		return {
			...shared,
			label,
			title: beat.outcome === "hit" ? `${beat.attack} ${beat.strike}` : label,
		};
	});
}

/** What a beat is doing at `p`, from 0 to 1. */
export function beatPhase(beat: Beat, p: number, custom: boolean) {
	if (beat.opposingUltimate && p >= 0.55) return beatName(beat);
	if (p >= 0.68)
		return beat.outcome !== "hit" || beat.counter || beat.action
			? beatName(beat)
			: `Hit ${beat.strike}`;
	if (!custom && (beat.outcome !== "hit" || beat.counter))
		return beatName(beat);
	if (beat.action && (!beat.counter || p < 0.42)) return moves[beat.action];
	if (p < 0.42) return beat.dash ? "Dash" : "Step";
	if (beat.counter) return "Counter";
	return custom ? "Attack" : `Attack ${beat.strike}`;
}
