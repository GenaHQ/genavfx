import { expect, test } from "bun:test";
import { comboStage } from "../../examples/three-combat/src/combo-stage";
import { samplePlans } from "../../examples/three-combat/src/sample-plans";
import {
	baseAttack,
	Combo,
	isFightStep,
	ultimateSkills,
} from "../../packages/combat/src";

test("Every ultimate pairing shares one centered blocked event and both recoil", () => {
	const stage = comboStage();
	try {
		for (const attacker of [0, 1] as const)
			for (const attack of ultimateSkills)
				for (const opposingUltimate of ultimateSkills) {
					const plan = new Combo([
						{
							attacker,
							attack,
							opposingUltimate,
							outcome: "clash",
							dash: true,
						},
					]);
					const beat = plan.beats[0];
					expect(beat.weapons[1 - attacker]).toBe(baseAttack(opposingUltimate));
					expect(plan.events(0, plan.duration)).toEqual([
						{
							point: beat.target,
							time: beat.contact,
							blocked: true,
							target: 1 - attacker,
						},
					]);
					expect(beat.target[0]).toBeCloseTo((beat.to[0] + beat.to[1]) / 2);
					stage.prepare(plan);
					const sample = (p: number) => {
						const { actor, defender, target } = stage.draw(
							beat,
							p,
							p * beat.duration,
						);
						return [actor.distanceTo(target), defender.distanceTo(target)];
					};
					const lock = sample(0.61),
						recoil = sample(0.76);
					expect(recoil[0]).toBeGreaterThan(lock[0]);
					expect(recoil[1]).toBeGreaterThan(lock[1]);
					expect(sample(0.61)).toEqual(lock);
				}
	} finally {
		stage.dispose();
	}
});
test("Pairing rejects ordinary techniques and incompatible responses, preserving weapon clash", () => {
	const step = {
		attacker: 0,
		attack: "Time Fracture",
		outcome: "clash",
		dash: true,
	};
	expect(isFightStep(step)).toBe(true);
	const match = { ...step, opposingUltimate: "Solar Nova" };
	for (const change of [
		{ opposingUltimate: "Whirlwind" },
		{ attack: "Storm Lance" },
		{ outcome: "hit" },
		{ opposingUltimate: null },
		{ opposingUltimate: "constructor" },
	])
		expect(isFightStep({ ...match, ...change })).toBe(false);
	const samples = Object.values(samplePlans).filter((steps) =>
		steps.some((s) => "opposingUltimate" in s && s.opposingUltimate),
	);
	expect(samples.length).toBe(6);
	for (const steps of samples)
		expect(
			new Combo(steps).beats.filter((b) => b.opposingUltimate),
		).toHaveLength(2);
});
