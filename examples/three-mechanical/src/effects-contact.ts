// Things that touch: an impact, a spring, a bell and a goal.
import {
	type ImpactMaterialName,
	impactMaterials,
	impactResponse,
} from "@genavfx/core";
import { BoxGeometry, CylinderGeometry, MathUtils, Vector3 } from "three";
import type { BenchEffect } from "./bench-effects";
import { ball, bell, coil, part, plate, type Triple } from "./props";
import { choice, color, range, toggle } from "./settings";

const looks = { wood: "#c68d55", metal: "#aab8c8", rubber: "#e26d5a" };
const materials = Object.keys(impactMaterials) as ImpactMaterialName[];

export const contactEffects: readonly BenchEffect[] = [
	{
		id: "impact",
		name: "Material impact",
		category: "contact",
		about:
			"A ball drops on a plate. The material picks the effect, and the impulse its strength within fixed bounds.",
		period: 1.2,
		settings: [
			choice("material", "Material", materials),
			range("impulse", "Impulse", 5, 0, 12, 0.1),
			range("tilt", "Tilt °", 0, -60, 60, 1),
			range("copies", "At once", 1, 1, 50, 1),
		],
		document: ({ material }) =>
			impactMaterials[material as ImpactMaterialName].effect as "wood-dust",
		start({ effects, group, values, number }) {
			const material = values.material as ImpactMaterialName;
			const angle = MathUtils.degToRad(number("tilt"));
			const normal = new Vector3(0, 1, 0).applyAxisAngle(
				new Vector3(0, 0, 1),
				angle,
			);
			const contact = new Vector3(0, 0.8, 0).addScaledVector(normal, 0.06);
			const slab = plate(looks[material]);
			slab.position.y = 0.8;
			slab.rotation.z = angle;
			const body = ball();
			group.add(slab, body);
			let since = 0;
			return {
				update(seconds) {
					since += seconds;
					const t = (since / 1.2) % 1;
					const height = 0.18 + 5 * t * (1 - t);
					body.position.copy(contact).addScaledVector(normal, height);
				},
				fire(seed) {
					since = 0;
					const copies = number("copies");
					for (let i = 0; i < copies; i++) {
						const column = (i % 10) - (Math.min(copies, 10) - 1) / 2;
						const row = Math.floor(i / 10);
						effects.impact({
							point: [
								contact.x + column * 0.65,
								contact.y + row * 0.5,
								contact.z,
							],
							normal: normal.toArray(),
							response: impactResponse(material, number("impulse")),
							seed: seed + i,
						});
					}
				},
			};
		},
	},
	{
		id: "spring",
		name: "Mechanical spring",
		category: "contact",
		about:
			"The ring tightens with the measured travel. When the spring lets go, the burst follows the travel that was released.",
		settings: [
			toggle("cycle", "Compress and release", true, true),
			range("travel", "Travel (m)", 0.3, 0, 0.6, 0.01, true),
			range("radius", "Radius (m)", 0.5, 0.2, 1),
			color("color", "Color", "#ffd45c"),
		],
		period: 1.6,
		document: () => "spring-pop",
		start({ effects, group, values, number }) {
			const top = 1.1;
			const spiral = coil();
			const lid = part(new CylinderGeometry(0.36, 0.36, 0.08, 32), "#e07a4f");
			group.add(spiral, lid);
			const handle = effects.spring({
				parent: lid,
				position: [0, 0.06, 0],
				radius: number("radius"),
				stroke: 0.6,
				color: String(values.color),
			});
			let since = 0;
			let bounce = 0;
			return {
				update(seconds) {
					since += seconds;
					bounce += seconds;
					const press = values.cycle
						? 0.55 * MathUtils.smoothstep(since, 0.5, 1.5)
						: number("travel");
					handle.setTravel(press);
					const ring = Math.exp(-bounce * 7) * Math.sin(bounce * 38) * 0.14;
					const height = top - press + ring;
					spiral.scale.y = height;
					lid.position.y = height + 0.04;
				},
				fire(seed) {
					handle.release(undefined, seed);
					since = 0;
					bounce = 0;
				},
			};
		},
	},
	{
		id: "bell",
		name: "Bell resonance",
		category: "contact",
		about:
			"Rings leave the bell across its axis. The confirmed strength of the strike sets their size.",
		period: 1.8,
		settings: [
			range("intensity", "Intensity", 0.8, 0, 1),
			range("turn", "Axis turn °", 35, 0, 90, 1),
			color("color", "Color", "#ffe08a"),
		],
		document: () => "bell-resonance",
		start({ effects, group, values, number }) {
			const body = bell();
			body.position.set(0, 1.35, 0);
			group.add(body);
			const angle = MathUtils.degToRad(number("turn"));
			const axis: Triple = [0, Math.cos(angle), Math.sin(angle)];
			let since = 9;
			return {
				update(seconds) {
					since += seconds;
					body.rotation.z =
						Math.exp(-since * 2.4) *
						Math.sin(since * 16) *
						0.3 *
						number("intensity");
				},
				fire(seed) {
					since = 0;
					effects.bell({
						point: [0, 1.35, 0],
						axis,
						intensity: number("intensity"),
						colors: [String(values.color)],
						seed,
					});
				},
			};
		},
	},
	{
		id: "goal",
		name: "Goal flourish",
		category: "contact",
		about: "Stars and confetti, once per call, with a limit on the particles.",
		period: 3.2,
		settings: [
			range("budget", "Particles", 89, 10, 89, 1),
			range("scale", "Scale", 0.7, 0.3, 1.5),
		],
		document: () => "confetti",
		start({ effects, group, number }) {
			group.add(
				part(
					new CylinderGeometry(0.34, 0.24, 0.5, 32, 1, true),
					"#d8483f",
					[0, 0.25, 0],
				),
				part(new BoxGeometry(0.8, 0.05, 0.8), "#33465f", [0, 0.02, 0]),
			);
			const prize = ball(0.2, "#ffd45c");
			prize.position.y = 0.42;
			group.add(prize);
			return {
				fire(seed) {
					effects.goal({
						point: [0, 0.6, 0],
						budget: number("budget"),
						scale: number("scale"),
						seed,
					});
				},
			};
		},
	},
];
