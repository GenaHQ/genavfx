import { expect, test } from "bun:test";
import { playbackRate } from "../../apps/studio/src/combat/cinema-director";
import { samplePlans } from "../../apps/studio/src/combat/sample-plans";
import { Combo, isFightStep, ultimateSkills } from "../../packages/combat/src";
import { duels, sceneSkill } from "../../packages/three/src/duel-script";
import { comboStage } from "./armored-stage";

test("All ultimate samples cover both sides, and directed scenes show the original eight, the sculpted forms and four of the palms", () => {
	const steps = Object.values(samplePlans).flat();
	const ids = duels.flatMap((film, i) =>
		film.acts.map((title, act) => {
			const id = sceneSkill(i, act);
			if (id >= 0) expect(ultimateSkills[id]).toBe(title);
			return id;
		}),
	);
	for (const [id, attack] of ultimateSkills.entries()) {
		const palm = id > 28;
		if (palm ? [29, 30, 37, 40].includes(id) : id < 8 || id >= 14)
			expect(ids).toContain(id);
		for (const attacker of [0, 1] as const) {
			expect(
				steps.some((s) => s.attacker === attacker && s.attack === attack),
			).toBe(true);
			for (const outcome of [
				"hit",
				"guard",
				"dodge",
				"clash",
				"parry",
				"break",
			] as const) {
				const step = { attack, attacker, dash: true, outcome };
				expect(isFightStep(step)).toBe(true);
				const plan = new Combo([step]);
				expect(plan.events(0, plan.duration)).toHaveLength(
					outcome === "dodge" ? 0 : 1,
				);
			}
		}
	}
});

test("Time Fracture holds either defender during slow playback even after seeking", () => {
	const stage = comboStage();
	try {
		for (const attacker of [0, 1] as const) {
			const plan = new Combo([
				{ attack: "Time Fracture", attacker, dash: true, outcome: "hit" },
			]);
			stage.prepare(plan, [0, 2]);
			const beat = plan.beats[0];
			const sample = (p: number) =>
				stage.draw(beat, p, p * beat.duration).defender.clone();
			expect(playbackRate(beat, 0.5, true)).toBeLessThan(1);
			const held = sample(0.62);
			expect(sample(0.76).distanceTo(held)).toBeGreaterThan(0.01);
			expect(sample(0.42).distanceTo(held)).toBeLessThan(1e-6);
		}
	} finally {
		stage.dispose();
	}
});
