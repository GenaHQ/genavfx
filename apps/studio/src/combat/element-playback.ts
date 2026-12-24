import {
	type Beat,
	type Element,
	elements,
	type Impact,
} from "@genavfx/combat";
import { floorContacts } from "@genavfx/core";
import * as T from "three";
import { elementBursts } from "./element-bursts";
import { elementTerrain } from "./element-terrain";
import { type ElementHit, type Reaction, reactionNames } from "./element-types";
import { release } from "./release";

const reactions: Reaction[] = [
	"steam",
	"chain",
	"tornado",
	"shatter",
	"eclipse",
	"magma",
];
export function duelHits(beats: readonly Beat[]) {
	const hits: ElementHit[] = [];
	for (const b of beats) {
		if (b.outcome !== "hit") continue;
		const element =
			b.element ??
			(b.baseAttack === "Meteor Hammer" && hits.length ? "hammer" : undefined);
		if (element)
			hits.push({
				element,
				point: b.target,
				time: b.contact,
				target: 1 - b.attacker,
				direction: Math.sign(b.to[1 - b.attacker] - b.to[b.attacker]),
			});
	}
	return hits;
}
export function trainingHits(
	impacts: Impact[],
	pair: readonly (Element | undefined)[],
) {
	const hits: ElementHit[] = [];
	for (const [i, element] of pair.entries())
		for (const hit of impacts) {
			if (!hit.blocked)
				hits.push({
					...hit,
					time: hit.time + 4 * i,
					direction: 1,
					element: element ?? "hammer",
				});
		}
	return hits;
}

export function elementPlayback(scene: T.Scene) {
	const group = new T.Scene();
	let drawFloor: ReturnType<typeof elementTerrain> | undefined;
	let drawBursts: ReturnType<typeof elementBursts> | undefined;
	const active: ElementHit[] = [];
	let timeline: ElementHit[] = [];
	let results: Float64Array = new Float64Array();
	function prepare(hits: ElementHit[]) {
		timeline = hits;
		if (!hits.length) {
			group.visible = false;
			return;
		}
		if (!drawFloor) {
			scene.add(group);
			drawFloor = elementTerrain(group);
			drawBursts = elementBursts(group);
		}
		const packed = hits.flatMap((h) => [
			Math.round(h.time * 1000),
			h.point[0],
			h.point[2],
			h.element === "hammer" ? 9 : elements.indexOf(h.element) + 1,
		]);
		results = floorContacts(packed);
		hits.forEach((hit, i) => {
			hit.reaction = reactions[results[i * 2] - 1];
		});
	}
	function draw(t: number, targets: readonly T.Vector3[], feet = targets) {
		if (!timeline.length) return;
		active.length = 0;
		let start = timeline.length;
		while (start > 0 && timeline[start - 1].time > t) start--;
		for (let i = start - 1; i >= 0; i--) {
			const hit = timeline[i];
			if (t - hit.time >= 4.5) break;
			if (hit.reaction || results[2 * i + 1] > t * 1000 + 0.000001)
				active.push(hit);
		}
		active.reverse();
		group.visible = active.length > 0;
		if (!group.visible) return;
		drawFloor?.(active, t, feet);
		drawBursts?.(active, t, targets);
	}
	function label(time: number, target: number) {
		const hit = timeline.find((h) => h.time === time && h.target === target);
		return hit?.reaction ? reactionNames[hit.reaction] : undefined;
	}
	return { prepare, draw, label, dispose: () => release(group) };
}
