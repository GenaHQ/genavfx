// Fight plans the user saved in this browser.
import { type FightStep, isFightStep } from "@genavfx/combat";
import { heroes } from "../hero-roster";

/** Roster numbers of the blue and the red fighter. */
export type Cast = readonly [number, number];
export const defaultHeroes: Cast = [0, 2];
export interface SavedPlan {
	steps: FightStep[];
	cast: Cast;
}

const storage = "genavfx.combat.plans.v1";
function validCast(value: unknown): value is Cast {
	return (
		Array.isArray(value) &&
		value.length === 2 &&
		value.every((id) => Number.isInteger(id) && id >= 0 && id < heroes.length)
	);
}

export function readPlans(): Map<string, SavedPlan> {
	const plans = new Map<string, SavedPlan>();
	try {
		const entries = JSON.parse(localStorage.getItem(storage) ?? "[]");
		if (Array.isArray(entries))
			for (const entry of entries) {
				if (!Array.isArray(entry)) continue;
				const [name, steps, cast] = entry;
				if (
					typeof name === "string" &&
					name.trim() &&
					Array.isArray(steps) &&
					steps.length &&
					steps.every(isFightStep)
				)
					plans.set(name, {
						steps,
						cast: validCast(cast) ? cast : defaultHeroes,
					});
			}
	} catch {
		/* File URLs may disable storage. Editing still works in memory. */
	}
	return plans;
}

/** Whether the browser kept the plans. */
export function writePlans(plans: Map<string, SavedPlan>): boolean {
	try {
		localStorage.setItem(
			storage,
			JSON.stringify(
				[...plans].map(([name, { steps, cast }]) => [name, steps, cast]),
			),
		);
		return true;
	} catch {
		return false;
	}
}
