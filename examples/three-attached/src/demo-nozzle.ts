// A thruster on a turning arm: the velocity of the nozzle comes from the body, from the stage or from nowhere.
import { AttachedEmitter, type BodyMotion, type Triple } from "@genavfx/core";
import { objectMount } from "@genavfx/three/mount";
import { Group } from "three";
import type { Demo } from "./demo";
import { Fixtures } from "./fixtures";

export const nozzle: Demo = {
	id: "nozzle",
	name: "Spinning nozzle",
	about:
		"A plume and a glow sit on a socket at the end of a turning arm. Given by the host, the velocity of the nozzle is linear + angular × arm, used as it is and counted once, so the plume matches the one that the stage derives from the distance between two frames. With none the exhaust leaves straight. Inheritance scales a given velocity, Direction turns the nozzle.",
	camera: { from: [0, 4.8, 6], at: [0, 0.9, 0] },
	start(stage, scene, settings) {
		const kit = new Fixtures(scene);
		kit.cylinder(0.12, 1.1, "#8fa3b8").position.y = 0.55;
		const arm = new Group();
		arm.position.y = 1.1;
		kit.group.add(arm);
		kit.box([1.6, 0.12, 0.16], "#f4f7fb", arm).position.x = 0.8;
		// The head turns with "Direction". Its +Z is where the exhaust goes.
		const head = new Group();
		head.position.x = 1.6;
		arm.add(head);
		kit.cylinder(0.14, 0.36, "#ff9f43", head).rotation.x = Math.PI / 2;
		const socket = kit.socket(head, [0, 0, 0.2], [Math.PI / 2, 0, 0]);
		const mount = objectMount(socket);
		const emitters = [
			new AttachedEmitter(stage, "thruster-plume", mount, {
				seed: settings.seed,
			}),
			new AttachedEmitter(stage, "nozzle-glow", mount, {
				offset: [0, -0.03, 0],
				seed: settings.seed + 1,
			}),
		];
		let time = 0;
		let angle = 0;
		return {
			update(seconds) {
				// The arm turns about +Y while the whole fixture slides along X.
				const rate = settings.speed * 3;
				time += seconds;
				angle += rate * seconds;
				const x = Math.sin(time * 0.6) * 0.7;
				kit.group.position.x = x;
				arm.rotation.y = angle;
				head.rotation.y = (settings.direction * Math.PI) / 180;
				const body: BodyMotion = {
					linear: [Math.cos(time * 0.6) * 0.42, 0, 0],
					angular: [0, rate, 0],
					center: [x, 1.1, 0],
				};
				const still: Triple = [0, 0, 0];
				const motion = { body, derived: undefined, none: still }[
					settings.velocity
				];
				for (const emitter of emitters) {
					emitter.options.inherit = settings.inherit;
					emitter.setStrength(settings.intensity);
					emitter.update(motion);
				}
			},
			reset() {
				time = 0;
				angle = 0;
				for (const emitter of emitters) emitter.reset();
			},
			dispose() {
				for (const emitter of emitters) emitter.dispose();
				kit.dispose();
			},
			emitters: () => emitters.length,
		};
	},
};
