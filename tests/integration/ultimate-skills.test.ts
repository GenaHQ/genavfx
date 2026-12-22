import { expect, test } from "bun:test";
import { playbackRate } from "../../examples/three-combat/src/cinema-director";
import { comboStage } from "../../examples/three-combat/src/combo-stage";
import { samplePlans } from "../../examples/three-combat/src/sample-plans";
import { Combo, isFightStep, ultimateSkills } from "../../packages/combat/src";
import { duels, sceneSkill } from "../../packages/three/src/duel-script";

test("All ultimate samples cover both sides and the original eight remain in directed scenes", () => {
	const steps = Object.values(samplePlans).flat();
	const ids = duels.flatMap((film, i) =>
		film.acts.map((title, act) => {
			const id = sceneSkill(i, act);
			if (id >= 0) expect(ultimateSkills[id]).toBe(title);
			return id;
		}),
	);
	for (const [id, attack] of ultimateSkills.entries()) {
		if (id < 8) expect(ids).toContain(id);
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
			stage.prepare(plan);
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
