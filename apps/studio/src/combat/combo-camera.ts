import {
	type Beat,
	contactPhase,
	releasePhase,
	ultimateId,
} from "@genavfx/combat";
import { MathUtils as M, PerspectiveCamera, type Vector3 } from "three";
import { ultimateShot } from "../../../../packages/three/src/ultimate-camera";
import { relativeCamera } from "./attack-camera";

export function comboCamera(orbit: PerspectiveCamera, center: Vector3) {
	const view = new PerspectiveCamera();
	const { base, initial, aim, compose } = relativeCamera(orbit, center);
	const boundary = base.clone();
	const focus = base.clone();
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

			// Frame from the landing side even while the attacker vanishes.
			const sign = Math.sign(
				beat.to[1 - beat.attacker] - beat.to[beat.attacker],
			);
			const solar = beat.baseAttack === "Solar Furnace";
			const mode = beat.camera ?? "dynamic";
			const flight = M.clamp(
				(p - releasePhase) / (contactPhase - releasePhase),
				0,
				1,
			);
			let angle: number, height: number, radius: number, roll: number;
			const id = ultimateId(beat.attack);
			if (beat.opposingUltimate && mode === "dynamic") {
				// Arc from the lead shoulder into a profile of both streams, then pull out on recoil.
				const release = M.smootherstep(p, 0.23, 0.53);
				const lock = M.smoothstep(p, 0.52, 0.68);
				const burst = M.smoothstep(p, 0.68, 0.78);
				const high = [id, ultimateId(beat.opposingUltimate)].some(
					(k) => k === 0 || k === 12 || k === 20,
				);
				aim.lerpVectors(actor, defender, 0.37 + 0.13 * release);
				aim.y += 1.61 + (high ? 1.37 : 0.29) * release;
				aim.lerp(target, lock * (1 - burst) * (high ? 0.19 : 0.67));
				angle = sign * (-0.86 + 0.91 * release + 0.32 * lock - 0.46 * burst);
				height = 1.43 - 1.92 * release + 1.52 * lock + 2.43 * burst;
				radius =
					11.7 +
					(high ? 4.1 : 1.6) * release -
					(high ? 1.78 : 1.42) * lock +
					2.82 * burst;
				roll =
					sign *
					(0.048 * Math.sin(Math.PI * release) - 0.032 * lock * (1 - burst));
			} else if (id >= 0 && mode === "dynamic") {
				const shot = ultimateShot(
					aim,
					id,
					p,
					actor,
					target,
					sign,
					beat.action === "finisher",
					-1,
					dodge,
				);
				angle = shot.angle;
				radius = shot.halfHeight / 0.255;
				height = shot.elevation;
				roll = shot.roll;
			} else {
				if (
					mode === "dynamic" &&
					beat.action !== "finisher" &&
					outcome !== "clash"
				) {
					const ranged = beat.reach > 3;
					const variant = (strike + 2) % 3;

					const hammer = beat.baseAttack === "Meteor Hammer";
					const thrust = beat.baseAttack === "Piercing Thrust";
					const electric = beat.baseAttack === "Static Fang";
					angle = ranged
						? (electric ? -0.53 : -0.82) + (electric ? 0.7 : 0.86) * arrival
						: thrust
							? -0.78 + 0.56 * arrival
							: hammer
								? 0.36 - 0.78 * arrival
								: [-0.34 + 0.58 * p, 0.72 - 0.54 * p, -0.45 - 0.27 * p][
										variant
									];
					height =
						variant === 1 ? -0.4 + 1.69 * arrival : 1.58 - 1.39 * arrival;
					radius = Math.max(8.1, 2 * gap + 1.35);
					roll = (variant === 1 ? -0.048 : 0.035) * Math.sin(p * Math.PI);
					if (ranged) {
						const y = M.lerp(source.y, target.y, flight);
						aim.x = M.lerp(
							aim.x,
							M.lerp(source.x, target.x, flight),
							0.66 * M.smoothstep(p, 0.19, 0.45),
						);
						aim.y = M.lerp(aim.y, y, 0.36);
						if (solar) {
							aim.y += Math.sin(flight * Math.PI) * 0.74;
							height += 2.85 * arrival;
						}
						radius -= 2 * arrival;
					} else {
						if (hammer || variant === 2) aim.y += 0.49 * (1 - arrival);
						radius += 0.96 * (1 - arrival) - 0.85 * arrival;
						aim.lerp(target, 0.36 * arrival);
					}
					// Keep the attack's windup, then reveal the defender's response.
					const react = M.smootherstep(p, 0.27, 0.65);
					if (dodge) {
						// Let a missed projectile leave frame while keeping the sidestep visible.
						angle = M.lerp(angle, -0.72 + p * 0.65, react);
						height = M.lerp(height, 2.9 + 1.43 * arrival, react);
						aim.z += 0.22 * react;
						aim.x = M.lerp(aim.x, (actor.x + defender.x) / 2, react * 0.82);
						radius += react * (ranged ? 2.5 : 1.5);
					} else if (
						outcome === "guard" ||
						outcome === "parry" ||
						outcome === "break"
					) {
						angle = M.lerp(angle, -0.48 - 0.38 * arrival, react);
						aim.lerp(target, 0.41 * arrival);
						height = M.lerp(height, 0.78 - 0.88 * arrival, react);
						radius += ranged ? react : 0;
					}
					if (beat.attack === "Vault Breaker") {
						// Leave room for the hammer overhead through the downswing.
						const lift =
							M.smoothstep(p, 0.14, 0.4) * (1 - M.smoothstep(p, 0.57, 0.84));
						aim.y += 0.4 * lift;
						radius += 1.08 * lift;
					}
				} else {
					aim.lerpVectors(actor, defender, 0.5);
					aim.y += 1.18;
					roll = 0;
					radius = Math.max(7.25, gap * 1.85 + 0.8);
					switch (mode) {
						case "shoulder":
							angle = -1.5 + 0.26 * arrival;
							height = 1.25 - 0.55 * arrival;
							aim.lerp(target, 0.32 * arrival);
							break;
						case "projectile": {
							focus.lerpVectors(source, target, flight);
							if (solar) focus.y += 1.14 * Math.sin(Math.PI * flight);
							aim.lerp(focus, 0.64);
							angle = -1.13 + 0.95 * arrival;
							height = 0.76;
							radius = 7.3 - 1.1 * arrival;
							break;
						}
						case "impact":
							aim.lerp(target, 0.72 * arrival);
							angle = 0.42 - 0.7 * arrival;
							height = 1.54 - 1.4 * arrival;
							radius -= 2.12 * arrival;
							break;
						case "bullet":
							aim.lerp(target, 0.36 * arrival);
							angle = -1.25 + 2.5 * M.smootherstep(p, 0.34, 0.94);
							height = 0.4 + 1.25 * Math.sin(Math.PI * p);
							radius -= 0.88 * arrival;
							break;
						case "ground":
							angle = -0.64 + 0.82 * arrival;
							height = 0.28 - aim.y;
							radius = Math.max(radius, Math.abs(height) + 1);
							break;
						case "aerial":
							angle = 0.76 - 1.08 * arrival;
							height = 0.82 * radius;
							break;
						case "dynamic":
							// Hold the clash in profile, or push low through the finishing blow.
							angle = beat.action === "finisher" ? -1.12 + 1.72 * arrival : 0;
							height = 2.26 - 2.72 * arrival;
							aim.lerp(target, 0.43 * arrival);
							radius -= 1.25 * arrival;
							roll = -0.075 * Math.sin(Math.PI * p);
							break;
					}
				}

				angle *= sign * 0.82;
				roll *= sign;
			}
			// Consecutive shots share a two-shot at the same world positions.
			// Sampling either edge independently also works after a timeline seek.
			const entering = p < (beat.action === "teleport" ? 0.51 : 0.5);
			const loop = entering ? beat.index === 0 : beat.last;
			const [left, right] = entering ? beat.from : beat.to;
			// Hold the shared framing while the rigs trade sides out of sight.
			const enterEnd = beat.action === "teleport" ? 0.51 : 0.32;
			const enterStart = beat.action === "teleport" ? 0.29 : 0;
			const leave =
				beat.last && beat.to[0] > beat.to[1]
					? M.smoothstep(p, 0.7, 0.905)
					: settle;
			const blend = entering
				? 1 - M.smoothstep(p, enterStart, enterEnd)
				: leave;
			const wide = Math.max(8.1, 2 * Math.abs(right - left) + 1.35);
			const lift = entering ? beat.startHeight : beat.endHeight;
			boundary.set((left + right) / 2, 1.23 + (lift ?? 0), 0);
			radius = M.lerp(radius, loop ? initial.radius : wide, blend);
			height = M.lerp(height, loop ? 2.33 : 1.58, blend);
			angle = M.lerp(angle, loop ? initial.theta : 0, blend);
			aim.lerp(loop ? base : boundary, blend);
			roll *= 1 - blend;
			compose(view, angle, height, radius, roll);
			view.userData.focusDistance = view.position.distanceTo(aim);
		}
		const age = (p - contactPhase) * beat.duration;
		if (shake && !dodge && age >= 0) {
			const pulse =
				(beat.shake ?? 1) *
				(counter ? 0.014 : 0.007) *
				Math.exp(-15 * age) *
				(1 - settle);
			view.rotateX(pulse * Math.cos(66 * age));
			view.rotateY(pulse * Math.sin(85 * age));
		}
		view.updateMatrixWorld();
		return view;
	};
}
