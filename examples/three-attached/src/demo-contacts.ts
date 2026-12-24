// One-shots at contacts: a puff under a hopping ball and rings on a spring pad, both on the contact normal.
import { AttachedEmitter } from "@genavfx/core";
import { objectMount } from "@genavfx/three/mount";
import { Group } from "three";
import type { Demo } from "./demo";
import { Fixtures } from "./fixtures";

export const contacts: Demo = {
	id: "contacts",
	name: "Contacts",
	about:
		"A ball hops along the ground and leaves a puff where it lands, as strong as the impact. A second ball lands on a tilted spring pad: rings leave the pad along its normal and stay with it while it swings back. Speed sets how high the balls hop.",
	camera: { from: [0.4, 2.2, 6.6], at: [0.4, 0.8, 0] },
	start(stage, scene, settings) {
		const kit = new Fixtures(scene);
		const hopper = kit.ball(0.3, "#ff9f43");
		const foot = kit.socket(hopper, [0, -0.3, 0]);
		// The emitter of the foot never runs by itself. It lends its mount to bursts.
		const landing = new AttachedEmitter(stage, "foot-puff", objectMount(foot), {
			autoStart: false,
		});

		// A pad on a slope, +Y along the slope normal.
		const slope = new Group();
		slope.position.set(2.2, 0.5, 0);
		slope.rotation.z = 0.35;
		kit.group.add(slope);
		kit.box([1.6, 0.16, 1.2], "#8fa3b8", slope).position.y = -0.2;
		const pad = kit.cylinder(0.42, 0.1, "#56657a", slope);
		const jumper = kit.ball(0.26, "#8fd3ff", slope);
		const rings = new AttachedEmitter(
			stage,
			"spring-ring",
			objectMount(kit.socket(pad, [0, 0.05, 0])),
			{ autoStart: false, seed: settings.seed },
		);

		let phase = 0;
		let x = -2.6;
		let way = 1;
		let squeeze = 0;
		return {
			update(seconds) {
				const height = 0.4 + settings.speed * 0.9;
				const strength = Math.min(4, settings.intensity * height);
				// The balls follow |sin| and |cos|, so each lands once per half turn, in alternation.
				const hops = Math.floor(phase / Math.PI);
				const bounces = Math.floor(phase / Math.PI + 0.5);
				phase += seconds * (5 / Math.sqrt(height));
				x += way * seconds * 1.6;
				if (Math.abs(x + 1) > 1.7) way = -Math.sign(x + 1);
				hopper.position.set(x, 0.3 + Math.abs(Math.sin(phase)) * height, 0);
				jumper.position.y = 0.31 + Math.abs(Math.cos(phase)) * height * 0.8;
				squeeze = Math.max(0, squeeze - seconds * 4);
				pad.position.y = -0.07 - squeeze * 0.06;
				if (Math.floor(phase / Math.PI) > hops)
					landing.burst("foot-puff", { strength, seed: settings.seed + hops });
				if (Math.floor(phase / Math.PI + 0.5) > bounces) {
					squeeze = 1;
					rings.setStrength(strength);
					rings.start();
				}
				landing.update();
				rings.update();
			},
			reset() {
				phase = 0;
				x = -2.6;
				way = 1;
				landing.reset();
				rings.reset();
			},
			dispose() {
				landing.dispose();
				rings.dispose();
				kit.dispose();
			},
			emitters: () => 2,
		};
	},
};
