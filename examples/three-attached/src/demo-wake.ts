// Bubbles behind a swimmer. Their strength is its speed times how far it is under water.
import { AttachedEmitter } from "@genavfx/core";
import { objectMount } from "@genavfx/three/mount";
import { Group } from "three";
import type { Demo } from "./demo";
import { Fixtures } from "./fixtures";

/** Height of the water surface in meters. */
const surface = 1.8;

export const wake: Demo = {
	id: "wake",
	name: "Underwater wake",
	about:
		"A swimmer circles through a pool and leaps out of it. The bubble wake on its tail is driven by speed × immersion, so it thins out near the surface and stops in the air. Bubbles rise where they were left. Each dive and each leap plays a splash.",
	camera: { from: [0, 3, 8.6], at: [0, 0.9, 0] },
	start(stage, scene, settings) {
		const kit = new Fixtures(scene);
		const water = kit.box([7, surface, 3.4], "#2f86c9", kit.group, 0.45);
		water.position.y = surface / 2;
		// Drawn before the particles, so that bubbles show inside the water.
		water.renderOrder = -1;
		const swimmer = new Group();
		kit.group.add(swimmer);
		// The swimmer looks along its +X.
		const hull = kit.ball(0.3, "#ff9f43", swimmer);
		hull.scale.set(1.7, 0.8, 0.8);
		kit.box([0.3, 0.3, 0.06], "#f4f7fb", swimmer).position.x = -0.55;
		const tail = kit.socket(swimmer, [-0.6, 0, 0], [0, 0, Math.PI / 2]);
		const bubbles = new AttachedEmitter(
			stage,
			"bubble-wake",
			objectMount(tail),
			{ seed: settings.seed },
		);
		let time = 0;
		let wet = true;
		return {
			update(seconds) {
				const before = swimmer.position.clone();
				time += seconds * settings.speed;
				// A loop through the pool that rises above the water once per round.
				swimmer.position.set(
					Math.cos(time * 0.8) * 2.6,
					0.95 + Math.sin(time * 0.8 - 0.6) * 1.05,
					Math.sin(time * 1.6) * 0.9,
				);
				const travelled = swimmer.position.clone().sub(before);
				if (travelled.lengthSq() > 1e-10)
					swimmer.rotation.set(
						0,
						Math.atan2(-travelled.z, travelled.x),
						Math.asin(travelled.y / travelled.length()),
						"YZX",
					);
				const speed = seconds > 0 ? travelled.length() / seconds : 0;
				const { x, y, z } = swimmer.position;
				const immersion = Math.min(1, Math.max(0, (surface - y) / 0.3));
				bubbles.setStrength(
					Math.min(8, settings.intensity * (speed / 2) * immersion),
				);
				bubbles.update();
				if (y < surface !== wet && seconds > 0) {
					wet = !wet;
					stage.play("water-splash", {
						position: [x, surface, z],
						scale: 0.6,
						seed: settings.seed + Math.floor(time * 10),
					});
				}
			},
			reset() {
				time = 0;
				wet = true;
				bubbles.reset();
			},
			dispose() {
				bubbles.dispose();
				kit.dispose();
			},
			emitters: () => 1,
		};
	},
};
