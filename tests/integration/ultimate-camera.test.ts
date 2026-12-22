import { expect, test } from "bun:test";
import { comboCamera } from "../../examples/three-combat/src/combo-camera";
import { Combo, ultimateSkills } from "../../packages/combat/src";
import { action } from "../../packages/three/src/duel-action";
import { director } from "../../packages/three/src/duel-camera";
import { duels } from "../../packages/three/src/duel-script";

const { PerspectiveCamera, Vector3 } = await import(
	Bun.resolveSync("three", `${import.meta.dir}/../../examples/three-combat`)
);

test("Directed shots follow contact and return to shared marks in every ultimate scene", () => {
	const camera = new PerspectiveCamera(43, 1.32, 0.05, 180);
	const positions = [new Vector3(), new Vector3()],
		target = new Vector3(),
		tip = new Vector3();
	for (let index = 2; index < duels.length; index++) {
		const move = director(camera, index);
		const { acts, duration } = duels[index];
		function draw(t: number) {
			const frame = action(index, t);
			for (const [i, pos] of positions.entries()) frame.place(i, pos);
			const victim = 1 - frame.attacker;
			action(index, frame.impact).place(victim, target);
			target.y += index === 3 && victim === 1 ? 1.55 : 1.18;
			move(frame, positions, tip, target, t, 1);
			camera.updateMatrixWorld();
			return camera.position.clone();
		}
		for (const aspect of [0.5, 16 / 9, 1.32]) {
			camera.aspect = aspect;
			camera.zoom = Math.min(1, aspect / 1.32);
			camera.updateProjectionMatrix();
			let maxEdge = 0;
			for (let n = 0; n <= duration * 12; n++) {
				draw(n / 12);
				for (const pos of positions) {
					const chest = pos.clone();
					chest.y += 1.23;
					chest.project(camera);
					maxEdge = Math.max(maxEdge, Math.abs(chest.x), Math.abs(chest.y));
				}
			}
			expect(maxEdge).toBeLessThan(0.94);
		}
		for (let i = 0; i < acts.length; i++) {
			const impact = ((i + 0.68) * duration) / acts.length;
			const at = draw(impact);
			const point = target.clone().project(camera);
			expect(Math.max(Math.abs(point.x), Math.abs(point.y))).toBeLessThan(0.84);
			expect(point.z).toBeLessThan(1);
			const boundary = (i * duration) / acts.length;
			expect(
				draw(boundary || duration).distanceTo(draw(boundary + 0.00001)),
			).toBeLessThan(0.001);
			expect(at.distanceTo(draw(impact))).toBeLessThan(1e-8);
		}
	}
});

test("Automatic ultimate shots mirror both sides and keep custom lenses independent", () => {
	const camera = new PerspectiveCamera(30, 1.5, 0.1, 80),
		center = new Vector3(0, 1.12, 0);
	camera.position.set(-2.8, 3.45, 9);
	camera.lookAt(center);
	const direct = comboCamera(camera, center);
	for (const attack of ultimateSkills) {
		const sides = [0, 1].map((i) => {
			const beat = new Combo([
				{ attacker: i === 0 ? 0 : 1, attack, outcome: "hit", dash: true },
			]).beats[0];
			const a = new Vector3(beat.to[i], 0, 0),
				b = new Vector3(beat.to[1 - i], 0, 0);
			const target = new Vector3(...beat.target);
			const frame = direct(beat, 0.68, a, b, a, target, true, false);
			const pos = frame.position.clone();
			const projected = target.clone().project(frame);
			expect(Math.abs(projected.x)).toBeLessThan(0.85);
			expect(Math.abs(projected.y)).toBeLessThan(0.85);
			expect(
				pos.distanceTo(
					direct(
						{ ...beat, camera: "aerial" },
						0.68,
						a,
						b,
						a,
						target,
						true,
						false,
					).position,
				),
			).toBeGreaterThan(0.5);
			expect(
				direct(beat, 0.42, a, b, a, target, false, false).position.equals(
					camera.position,
				),
			).toBe(true);
			return pos;
		});
		expect(sides[0].x).toBeCloseTo(-sides[1].x, 5);
		expect(sides[0].z).toBeCloseTo(sides[1].z, 5);
	}
});
