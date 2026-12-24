import type * as T from "three";
import type { Palette } from "../ultimate-palette";
import { blackTortoise } from "./black-tortoise";
import { buddhaPalm } from "./buddha-palm";
import { dharmaColossus } from "./dharma-colossus";
import { firstSummon } from "./first-summon";
import { imperialDragon } from "./imperial-dragon";
import { myriadSwords } from "./myriad-swords";
import { type Cast, type Summon, summonStage } from "./stage";
import { vermilionPhoenix } from "./vermilion-phoenix";
import { whiteTiger } from "./white-tiger";

const forms = [
	imperialDragon,
	vermilionPhoenix,
	whiteTiger,
	blackTortoise,
	dharmaColossus,
	myriadSwords,
	buddhaPalm,
];

/** Sculpted ultimates. Each form is built when a player first casts it, or prepares it. */
export function summonUltimates(root: T.Group, fx: Palette) {
	let stage: ReturnType<typeof summonStage> | undefined;
	const ready: (Summon | undefined)[] = [];
	function build(id: number) {
		const form = id - firstSummon;
		stage ??= summonStage(root, fx);
		ready[form] ??= forms[form](stage);
		return { stage, summon: ready[form] };
	}
	return {
		/** Build a form ahead of its first cast. False when it exists already, or never will. */
		prepare(id: number) {
			if (!forms[id - firstSummon] || ready[id - firstSummon]) return false;
			build(id);
			return true;
		},
		draw(id: number, cast: Cast) {
			const { stage, summon } = build(id);
			stage.begin(cast);
			summon(cast);
		},
	};
}
