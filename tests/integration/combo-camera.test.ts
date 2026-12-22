import { expect, test } from "bun:test";
import { comboCamera } from "../../examples/three-combat/src/combo-camera";
import { comboStage } from "../../examples/three-combat/src/combo-stage";
import { type Beat, Combo, contactPhase } from "../../packages/combat/src";

const { PerspectiveCamera, Vector3 } = await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../examples/three-combat`)
);

test("Cinema joins exchanges and loops continuously after arbitrary seeks and orbit changes", () => {
	const plan = new Combo([
		{ attacker: 1, attack: "Storm Lance", outcome: "dodge", dash: false },
		{ attacker: 0, attack: "Vault Breaker", outcome: "guard", dash: true },
		{ attacker: 1, attack: "Solar Furnace", outcome: "hit", dash: true },
		{
			attacker: 0,
			attack: "Crescent Cleave",
			outcome: "parry",
			dash: true,
			action: "teleport",
			camera: "shoulder",
		},
		{
			attacker: 1,
			attack: "Rising Slash",
			outcome: "hit",
			dash: true,
			action: "launch",
			camera: "ground",
		},
		{
			attacker: 1,
			attack: "Frost Needle",
			outcome: "hit",
			dash: false,
			action: "air",
			camera: "projectile",
		},
		{
			attacker: 1,
			attack: "Meteor Hammer",
			outcome: "hit",
			dash: true,
			action: "slam",
			camera: "aerial",
		},
		{
			attacker: 0,
			attack: "Crescent Cleave",
			outcome: "clash",
			dash: true,
			camera: "bullet",
		},
		{
			attacker: 1,
			attack: "Whirlwind",
			outcome: "break",
			dash: true,
			camera: "impact",
		},
		{ attacker: 1, attack: "Piercing Thrust", outcome: "hit", dash: false },
	]);
	const orbit = new PerspectiveCamera(30, 1, 0.1, 80);
	const center = new Vector3(0, 1.12, 0);
	orbit.position.set(-2.8, 3.45, 9);
	orbit.lookAt(center);
	const direct = comboCamera(orbit, center);
	const stage = comboStage();
	function sample(beat: Beat, p: number) {
		const { actor, defender, source, target } = stage.draw(
			beat,
			p,
			beat.start + p * beat.duration,
		);
		return direct(beat, p, actor, defender, source, target, true, true).clone();
	}
	try {
		stage.prepare(plan);
		for (const pan of [0, 0.8]) {
			center.x += pan;
			orbit.position.x += pan;
			orbit.position.z -= pan;
			orbit.lookAt(center);
			const original = orbit.position.clone();
			for (const beat of plan.beats) {
				const next = plan.beats[(beat.index + 1) % plan.beats.length];
				const contact = sample(beat, contactPhase);
				const end = sample(beat, 1);
				const start = sample(next, 0);
				expect(end.position.distanceTo(start.position)).toBeLessThan(1e-9);
				expect(end.quaternion.angleTo(start.quaternion)).toBeLessThan(1e-7);
				const before = sample(beat, 0.9999);
				const after = sample(next, 0.0001);
				expect(before.position.distanceTo(after.position)).toBeLessThan(1e-5);
				expect(before.quaternion.angleTo(after.quaternion)).toBeLessThan(1e-5);
				expect(sample(beat, contactPhase).matrixWorld.elements).toEqual(
					contact.matrixWorld.elements,
				);
				expect(contact.position.distanceTo(end.position)).toBeGreaterThan(0);
			}
			expect(orbit.position.equals(original)).toBe(true);
			expect(
				sample(plan.beats[0], 0).position.distanceTo(original),
			).toBeLessThan(1e-9);
		}
	} finally {
		stage.dispose();
	}
});

test("Director samples both landing sides, airborne boundaries and contact shake", () => {
	const orbit = new PerspectiveCamera(30, 1.5, 0.1, 80);
	const center = new Vector3(0, 1.12, 0);
	orbit.position.set(-2.8, 3.45, 9);
	orbit.lookAt(center);
	const direct = comboCamera(orbit, center);
	const base = new Combo("Frost Needle", 2).beats[1];
	const beat: Beat = {
		...base,
		index: 1,
		last: false,
		attacker: 0,
		from: [-2, 2],
		to: [2, -2],
		startHeight: 0,
		endHeight: 2,
		action: "teleport",
	};
	function sample(step: Beat, p = contactPhase, shake = false) {
		const x = step.to[step.attacker];
		const actor = new Vector3(x, 2, 0);
		const defender = new Vector3(-x, 2, 0);
		const source = new Vector3(x, 3.4, 0);
		const target = new Vector3(-x, 3.2, 0);
		return direct(
			step,
			p,
			actor,
			defender,
			source,
			target,
			true,
			shake,
		).clone();
	}
	const start = sample(
		{ ...beat, from: beat.to, startHeight: 2, camera: "aerial", action: "air" },
		0,
	);
	const end = sample({ ...beat, camera: "ground" }, 1);
	expect(start.position.distanceTo(end.position)).toBeLessThan(1e-9);
	expect(start.position.y).toBeCloseTo(2 + 1.23 + 1.58);
	expect(start.quaternion.angleTo(end.quaternion)).toBeLessThan(1e-7);
	for (const attacker of [0, 1] as const) {
		const step = { ...beat, attacker };
		const shots = new Set();
		for (const camera of [
			"dynamic",
			"shoulder",
			"projectile",
			"impact",
			"bullet",
			"ground",
			"aerial",
		] as const) {
			const shot = sample({ ...step, camera });
			expect(shot.userData.focusDistance).toBeGreaterThan(0);
			expect(shot.matrixWorld.elements.every(Number.isFinite)).toBe(true);
			shots.add(shot.position.toArray().join());
		}
		expect(shots.size).toBe(7);
		const side = Math.sign(step.to[attacker]);
		expect(
			sample({ ...step, camera: "shoulder" }).position.x * side,
		).toBeGreaterThan(0);
		const bullet = { ...step, camera: "bullet" } as const;
		expect(sample(bullet, 0.59).position.x * side).toBeGreaterThan(
			sample(bullet, 0.72).position.x * side,
		);
		expect(
			sample({ ...step, action: "finisher" }).position.distanceTo(
				sample(step).position,
			),
		).toBeGreaterThan(0.1);
	}
	const neutral = sample(beat).quaternion;
	function kick(shake: number) {
		return neutral.angleTo(
			sample({ ...beat, shake }, contactPhase, true).quaternion,
		);
	}
	expect(kick(0)).toBeLessThan(1e-7);
	expect(kick(1)).toBeGreaterThan(0);
	expect(kick(2)).toBeCloseTo(2 * kick(1), 7);
});
