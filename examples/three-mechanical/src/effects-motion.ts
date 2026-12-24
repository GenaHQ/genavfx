// Things that move: a splash, a wake and a trail.
import type { BenchEffect } from "./bench-effects";
import { ball, type Triple, tank } from "./props";
import { color, range } from "./settings";

const level = 0.75;

export const motionEffects: readonly BenchEffect[] = [
	{
		id: "splash",
		name: "Splash",
		category: "water",
		about:
			"A ball falls into the tank. Speed and immersion set the droplets and the ripple.",
		period: 1.6,
		settings: [
			range("speed", "Speed (m/s)", 5, 0, 10, 0.1),
			range("immersion", "Immersion", 1, 0, 1),
			range("scale", "Scale", 1, 0.4, 2),
		],
		document: () => "water-splash",
		start({ effects, group, number }) {
			const water = tank();
			water.position.y = level;
			const body = ball(0.16, "#ff9f6b");
			group.add(water, body);
			let since = 0;
			return {
				update(seconds) {
					since += seconds;
					// Down after the splash, and falling again before the next one.
					const left = 1.6 - since;
					body.position.y =
						left < 0.35
							? level + left * number("speed")
							: level - 0.45 * (1 - Math.exp(-since * 5));
				},
				fire(seed) {
					since = 0;
					effects.splash({
						point: [0, level + 0.01, 0],
						speed: number("speed"),
						immersion: number("immersion"),
						scale: number("scale"),
						seed,
					});
				},
			};
		},
	},
	{
		id: "wake",
		name: "Wake",
		category: "water",
		about:
			"A body crosses the water. The wake needs speed and is strongest when half of the body is under.",
		settings: [
			range("speed", "Speed (m/s)", 3, 0, 6, 0.1, true),
			range("immersion", "Immersion", 0.5, 0, 1, 0.05, true),
			range("scale", "Scale", 1, 0.4, 2),
		],
		document: () => "surface-wake",
		start({ effects, group, number }) {
			const water = tank(4.6);
			water.position.y = level;
			const body = ball(0.18, "#ff9f6b");
			group.add(water, body);
			const wake = effects.wake({ scale: number("scale"), seed: 1 });
			let phase = 0;
			return {
				update(seconds) {
					const reach = 1.9;
					phase += (number("speed") / reach) * seconds;
					const x = Math.sin(phase) * reach;
					const speed = Math.abs(Math.cos(phase)) * number("speed");
					const immersion = number("immersion");
					body.position.set(x, level + 0.18 - 0.36 * immersion, 0);
					wake.set([x, level + 0.01, 0], immersion, speed);
				},
			};
		},
	},
	{
		id: "trail",
		name: "Motion trail",
		category: "motion",
		about:
			"The ribbon appears while the ball is fast. Lower the speed below the limit and it ends.",
		settings: [
			range("speed", "Speed (m/s)", 6, 0, 12, 0.1, true),
			range("minSpeed", "Limit (m/s)", 2.5, 0, 8, 0.1),
			range("lifetime", "Lifetime (s)", 0.35, 0.05, 1),
			range("width", "Width (m)", 0.3, 0.05, 0.6),
			color("color", "Color", "#fff1b8"),
		],
		start({ effects, group, values, number }) {
			const body = ball();
			group.add(body);
			const trail = effects.trail({
				minSpeed: number("minSpeed"),
				lifetime: number("lifetime"),
				width: number("width"),
				color: String(values.color),
				endColor: "#ff9f6b",
			});
			let phase = 0;
			return {
				update(seconds) {
					phase += (number("speed") / 1.9) * seconds;
					const at: Triple = [
						Math.sin(phase) * 1.9,
						1.2 + Math.sin(phase * 2) * 0.6,
						0,
					];
					body.position.set(...at);
					trail.moveTo(at);
				},
			};
		},
	},
];
