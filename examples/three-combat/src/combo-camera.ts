import { attacks, type Beat } from "@genavfx/combat";
import { MathUtils as M, PerspectiveCamera, type Vector3 } from "three";
import { relativeCamera } from "./attack-camera";

export function comboCamera(orbit: PerspectiveCamera, center: Vector3) {
	const view = new PerspectiveCamera();
	const { base, initial, aim, compose } = relativeCamera(orbit, center);
	return (
		beat: Beat,
		p: number,
		actor: Vector3,
		defender: Vector3,
		source: Vector3,
		target: Vector3,
		cinema: boolean,
		shake: boolean,
	) => {
		view.copy(orbit, false);
		const { outcome, counter, strike } = beat;
		const dodge = outcome === "dodge";
		const arrival = M.smootherstep(p, 0.32, 0.7);
		const settle = M.smoothstep(p, 0.7, 1);
		if (cinema) {
			const gap = actor.distanceTo(defender);
			aim.lerpVectors(actor, defender, 0.5);
			aim.y += 1.23;
			let angle = 0,
				height = 0,
				radius = Math.max(8.1, 2 * gap + 1.35),
				roll = 0;
			if (dodge) {
				// Look down across the blade so the lateral evasion is legible.
				angle = 0.72 - p * 0.65;
				height = 2.9 + 1.43 * arrival;
				aim.z += 0.22;
				radius += 0.68;
			} else if (outcome === "guard") {
				angle = 0.48 + 0.38 * arrival;
				radius -= 0.85 * arrival;
				aim.lerp(target, 0.58 * arrival);
				height = 0.78 - 0.88 * arrival;
			} else {
				const ranged = attacks.indexOf(beat.attack) >= 3;
				const variant = (strike - 1) % 3;
				angle = ranged
					? -0.82 + 0.86 * arrival
					: [-0.34 + 0.58 * p, 0.72 - 0.54 * p, -0.45 - 0.27 * p][variant];
				height = variant === 1 ? -0.4 + 1.69 * arrival : 1.58 - 1.39 * arrival;
				if (beat.attack === "Meteor Hammer" || (!ranged && variant === 2))
					aim.y += 0.49 * (1 - arrival);
				if (!ranged) {
					radius += 0.96 * (1 - arrival);
				}
				if (ranged) {
					const flight = M.clamp((p - 0.42) / 0.26, 0, 1);
					const y = M.lerp(source.y, target.y, flight);
					aim.x = M.lerp(
						aim.x,
						M.lerp(source.x, target.x, flight),
						0.66 * M.smoothstep(p, 0.19, 0.45),
					);
					aim.y = M.lerp(aim.y, y, 0.36);
					if (beat.attack === "Solar Furnace") {
						aim.y += Math.sin(flight * Math.PI) * 0.74;
						height += 2.85 * arrival;
					}
					radius -= 2 * arrival;
				} else {
					aim.lerp(target, 0.36 * arrival);
					radius -= 0.85 * arrival;
				}
				roll = (variant === 1 ? -0.048 : 0.035) * Math.sin(p * Math.PI);
				if (counter) {
					const exit = M.smootherstep(settle, 0, 1);
					radius = M.lerp(radius, initial.radius, exit);
					height = M.lerp(height, 2.33, exit);
					angle = M.lerp(angle, initial.theta, exit);
					aim.lerp(base, exit);
				}
			}
			compose(view, angle, height, radius, roll);
		}
		const age = (p - 0.68) * beat.duration;
		if (shake && !dodge && age >= 0) {
			const pulse = (counter ? 0.014 : 0.007) * Math.exp(-15 * age);
			view.rotateX(pulse * Math.cos(66 * age));
			view.rotateY(pulse * Math.sin(85 * age));
		}
		view.updateMatrixWorld();
		return view;
	};
}
