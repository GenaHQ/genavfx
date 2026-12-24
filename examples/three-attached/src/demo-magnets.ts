// Arcs between a magnet and a ball, both moving. Out of range there is no link.
import { LinkEmitter, type Triple } from "@genavfx/core";
import { Vector3 } from "three";
import type { Demo } from "./demo";
import { Fixtures } from "./fixtures";

/** Distance in meters up to which the magnet reaches the ball. */
const range = 3.4;
const strands = 3;

export const magnets: Demo = {
	id: "magnets",
	name: "Magnet endpoints",
	about:
		"A link draws arcs from a magnet to a ball. Both ends are plain world positions that the host reads from its sockets every frame. The arcs get stronger as the two come closer, and out of range the link gets no end point, so it pauses and returns without a streak.",
	camera: { from: [0, 2.6, 7.6], at: [0, 1.4, 0] },
	start(stage, scene, settings) {
		const kit = new Fixtures(scene);
		const magnet = kit.box([0.5, 0.7, 0.5], "#ff6b6b");
		kit.box([0.52, 0.2, 0.52], "#f4f7fb", magnet).position.y = -0.3;
		const pole = kit.socket(magnet, [0, -0.42, 0]);
		const ball = kit.ball(0.28, "#8fa3b8");
		const link = new LinkEmitter(stage, "magnet-arcs", {
			strands,
			seed: settings.seed,
			trail: {
				width: 0.045,
				lifetime: 0.3,
				color: "#bfe6ff",
				endColor: "#7f9dff",
				opacity: 0.75,
				additive: 0.8,
			},
		});
		const from = new Vector3();
		const to = new Vector3();
		let time = 0;
		return {
			update(seconds) {
				time += seconds * settings.speed;
				magnet.position.set(Math.sin(time * 0.5) * 1.6, 2.5, 0);
				magnet.rotation.z = Math.sin(time * 0.5) * 0.3;
				ball.position.set(
					Math.sin(time * 0.8 + 1) * 2.6,
					0.6 + Math.abs(Math.sin(time * 1.3)) * 0.8,
					Math.cos(time * 0.8 + 1) * 1.1,
				);
				pole.getWorldPosition(from);
				ball.getWorldPosition(to);
				const pull = Math.max(0, 1 - from.distanceTo(to) / range);
				link.options.speed = 4 + pull * 4;
				link.setStrength(Math.min(8, settings.intensity * (0.4 + pull * 1.6)));
				link.update(
					seconds,
					from.toArray() as Triple,
					pull > 0 ? (to.toArray() as Triple) : null,
				);
			},
			reset() {
				time = 0;
				link.reset();
			},
			dispose() {
				link.dispose();
				kit.dispose();
			},
			emitters: () => strands,
		};
	},
};
