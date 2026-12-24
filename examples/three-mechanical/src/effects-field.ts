// Things that reach across a distance: signals, air, magnetism and light.
import type { MechanicalAnchor, PathPulse } from "@genavfx/three/mechanical";
import { BoxGeometry, MathUtils, Vector3 } from "three";
import type { BenchEffect } from "./bench-effects";
import {
	ball,
	cable,
	fan,
	horseshoe,
	mirror,
	part,
	type Triple,
} from "./props";
import { color, range, toggle } from "./settings";

const wire: Triple[] = [
	[-2, 0.5, 0],
	[-0.9, 0.5, 0],
	[-0.9, 1.7, 0],
	[0.5, 1.7, 0],
	[1.1, 0.9, 0],
	[2, 0.9, 0],
];
const trunk: Triple[] = [
	[-2, 1.1, 0],
	[-0.3, 1.1, 0],
];
const branches: Triple[][] = [
	[
		[-0.3, 1.1, 0],
		[0.4, 1.9, 0],
		[2, 1.9, 0],
	],
	[
		[-0.3, 1.1, 0],
		[0.4, 0.4, 0],
		[2, 0.4, 0],
	],
];
/** In front of the cable, so that the flash is not inside it. */
const ahead = (points: readonly Triple[], z = 0.08) =>
	points.map(([x, y]) => [x, y, z] as const);

/** Ray from the lamp over a mirror to the frame. The bench computes it, the beam only shows it. */
export function trace(from: Vector3, middle: Vector3, angle: number) {
	const direction = middle.clone().sub(from).normalize();
	const normal = new Vector3(-Math.sin(angle), Math.cos(angle), 0);
	const facing = direction.dot(normal);
	const points = [from, middle];
	if (facing < 0) {
		direction.addScaledVector(normal, -2 * facing);
		const reach = [
			direction.x > 0
				? (2.6 - middle.x) / direction.x
				: (-2.6 - middle.x) / direction.x,
			direction.y > 0
				? (2.6 - middle.y) / direction.y
				: (0 - middle.y) / direction.y,
		].filter((t) => t > 0 && Number.isFinite(t));
		points.push(middle.clone().addScaledVector(direction, Math.min(...reach)));
	}
	return points.map((point) => point.toArray());
}

export const fieldEffects: readonly BenchEffect[] = [
	{
		id: "pulse",
		name: "Path pulse",
		category: "signal",
		about:
			"A flash moves along a wire at constant speed. Turn off Run to scrub it by hand.",
		settings: [
			toggle("run", "Run", true),
			range("progress", "Progress", 0.5, 0, 1, 0.01, true),
			range("duration", "Duration (s)", 1.6, 0.2, 4, 0.1),
			range("width", "Width (m)", 0.16, 0.04, 0.4, 0.02),
			range("copies", "At once", 1, 1, 20, 1),
			toggle("reverse", "Reverse"),
			color("color", "Color", "#ffd45c"),
		],
		start({ effects, group, values, number }) {
			group.add(cable(wire));
			const copies = number("copies");
			const start = (duration?: number, delay = 0) => {
				const pulse = effects.pulse({
					points: ahead(wire),
					duration,
					reverse: Boolean(values.reverse),
					width: number("width"),
					color: String(values.color),
				});
				if (duration) pulse.setProgress(delay);
				return pulse;
			};
			let pulses: PathPulse[] = [];
			return {
				update() {
					if (pulses.every((pulse) => !pulse.active))
						pulses = Array.from({ length: copies }, (_, i) =>
							values.run ? start(number("duration"), i / copies) : start(),
						);
					if (!values.run)
						for (const [i, pulse] of pulses.entries())
							pulse.setProgress((number("progress") + i / copies) % 1.0001);
				},
			};
		},
	},
	{
		id: "split",
		name: "Signal split",
		category: "signal",
		about:
			"One pulse reaches a junction, and the bench starts one on each branch.",
		settings: [
			range("duration", "Duration (s)", 0.9, 0.2, 3, 0.1),
			color("color", "Color", "#8ff0c8"),
		],
		start({ effects, group, values, number }) {
			group.add(cable(trunk), ...branches.map((path) => cable(path)));
			const options = () => ({
				duration: number("duration"),
				color: String(values.color),
				width: 0.16,
			});
			let first: PathPulse | null = null;
			let second: PathPulse[] = [];
			let wait = 0;
			return {
				update(seconds) {
					if (!first && second.every((pulse) => !pulse.active)) {
						wait -= seconds;
						if (wait > 0) return;
						first = effects.pulse({ ...options(), points: ahead(trunk) });
					} else if (first && first.progress >= 1) {
						first = null;
						wait = 0.4;
						second = branches.map((path) =>
							effects.pulse({ ...options(), points: ahead(path) }),
						);
					}
				},
			};
		},
	},
	{
		id: "airflow",
		name: "Airflow",
		category: "field",
		about:
			"Ribbons stay inside the field that the bench gives: the frame shows its length and width.",
		settings: [
			toggle("on", "Fan on", true, true),
			range("length", "Length (m)", 3, 0.5, 4, 0.05, true),
			range("width", "Width (m)", 0.9, 0.2, 1.6, 0.05, true),
			range("angle", "Angle °", 8, 0, 35, 1, true),
			range("speed", "Speed (m/s)", 3, 0.5, 8, 0.1, true),
			range("strength", "Strength", 1, 0, 1, 0.05, true),
		],
		start({ effects, group, values, number }) {
			const { group: machine, blades } = fan();
			machine.position.set(-2, 1.1, 0);
			const end = part(new BoxGeometry(0.03, 1, 0.03), "#8ff0c8");
			group.add(machine, end);
			const air = effects.airflow({ parent: machine, direction: [1, 0, 0] });
			let speed = 0;
			return {
				update(seconds) {
					const length = number("length");
					const width = number("width");
					const angle = MathUtils.degToRad(number("angle"));
					air.set({
						origin: [0.1, 0, 0],
						length,
						width,
						angle,
						speed: number("speed"),
						strength: number("strength"),
					});
					if (values.on) air.start();
					else air.stop();
					speed +=
						((values.on ? 14 : 0) - speed) * (1 - Math.exp(-seconds * 4));
					blades.rotation.x += speed * seconds;
					end.position.set(-1.9 + length, 1.1, 0);
					end.scale.y = width + 2 * length * Math.tan(angle);
				},
			};
		},
	},
	{
		id: "magnet",
		name: "Magnetic field",
		category: "field",
		about:
			"Arcs follow both ends and fade when the magnet is off. Move the ends, or let the ball sway.",
		settings: [
			toggle("on", "Magnet on", true, true),
			toggle("sway", "Ball sways", true, true),
			range("ax", "Magnet X", -1.5, -2.2, 0, 0.05, true),
			range("ay", "Magnet Y", 1.1, 0.4, 2.4, 0.05, true),
			range("bx", "Ball X", 1.2, 0.2, 2.2, 0.05, true),
			range("by", "Ball Y", 1.3, 0.3, 2.4, 0.05, true),
			color("color", "Color", "#8fd0ff"),
		],
		start({ effects, group, values, number }) {
			const magnet = horseshoe();
			const target = ball(0.2, "#aab8c8");
			group.add(magnet, target);
			const ends: MechanicalAnchor[] = [magnet, target];
			const field = effects.magnet({
				from: ends[0],
				to: ends[1],
				color: String(values.color),
			});
			return {
				update(_seconds, time) {
					const sway = values.sway ? 0.25 : 0;
					magnet.position.set(number("ax"), number("ay"), 0);
					target.position.set(
						number("bx") + Math.sin(time * 1.7) * sway,
						number("by") + Math.sin(time * 2.6) * sway,
						0,
					);
					if (values.on) field.start();
					else field.stop();
				},
			};
		},
	},
	{
		id: "beam",
		name: "Optical beam",
		category: "field",
		about:
			"The bench computes the reflection and hands over the points. The beam shows exactly those segments.",
		settings: [
			toggle("on", "Lamp on", true, true),
			range("angle", "Mirror °", 12, -40, 40, 0.5, true),
			range("width", "Width (m)", 0.05, 0.02, 0.15, 0.01),
			range("core", "Core", 0.95, 0, 1, 0.05),
			range("flow", "Flow (m/s)", 0, 0, 4, 0.1),
			color("color", "Color", "#ff6b5c"),
		],
		document: () => "beam-spark",
		start({ effects, group, values, number }) {
			const from = new Vector3(-1.9, 2.1, 0);
			const middle = new Vector3(0, 0.6, 0);
			const lamp = part(new BoxGeometry(0.4, 0.24, 0.3), "#33465f");
			lamp.position.copy(from);
			lamp.rotation.z = Math.atan2(middle.y - from.y, middle.x - from.x);
			const glass = mirror();
			group.add(lamp, glass);
			const ray = effects.beam({
				color: String(values.color),
				width: number("width"),
				core: number("core"),
				flow: number("flow"),
			});
			return {
				update() {
					const angle = MathUtils.degToRad(number("angle"));
					glass.rotation.z = angle;
					glass.position.set(
						middle.x + Math.sin(angle) * 0.03,
						middle.y - Math.cos(angle) * 0.03,
						0,
					);
					ray.setPoints(trace(from, middle, angle));
					if (values.on) ray.start();
					else ray.stop();
				},
			};
		},
	},
];
