import {
	type Attack,
	baseAttack,
	type Combat,
	type Technique,
	ultimateId,
} from "@genavfx/combat";
import { MathUtils as M, PerspectiveCamera, Spherical, Vector3 } from "three";
import { ultimateShot } from "../../../../packages/three/src/ultimate-camera";

// The player's orbit and pan live on the controls camera. The sampled shot
// adds a relative move without writing animation back to OrbitControls.
export function attackCamera(orbit: PerspectiveCamera, center: Vector3) {
	const view = new PerspectiveCamera();
	const { base, aim, initial, compose } = relativeCamera(orbit, center);
	const contact = new Vector3();
	return (
		technique: Technique,
		clip: Combat,
		time: number,
		cinema: boolean,
		shake: boolean,
		actor: Vector3,
		progress: number,
	) => {
		const attack = baseAttack(technique);
		const impact = clip.impacts[0];
		const age = time - impact.time;
		view.copy(orbit, false);
		const id = ultimateId(technique);
		if (cinema && id >= 0) {
			contact.set(...impact.point);
			const frame = ultimateShot(aim, id, progress, actor, contact, 1);
			const mix =
				M.smoothstep(progress, 0, 0.22) * (1 - M.smoothstep(progress, 0.73, 1));
			aim.lerp(base, 1 - mix);
			compose(
				view,
				M.lerp(initial.theta, frame.angle, mix),
				M.lerp(2.33, frame.elevation, mix),
				M.lerp(initial.radius, frame.halfHeight / 0.255, mix),
				mix * frame.roll,
			);
		} else if (cinema) {
			const charge = M.smootherstep(time, 0, 1.05);
			const run = M.smoothstep(time, 1.05, impact.time);
			const recover = M.smootherstep(age, 0.38, 1.98);
			const travel = clip.projectile(M.clamp(time, 1.25, impact.time));
			const hammer = attack === "Meteor Hammer";
			const thrust = attack === "Piercing Thrust";
			const solar = attack === "Solar Furnace";
			const electric = attack === "Static Fang";
			const group = clip.impacts.length > 1;
			let arc = initial.theta,
				height = 2.33,
				distance = initial.radius,
				tilt = 0;
			contact.set(...impact.point);
			contact.y = Math.max(0.95, contact.y);
			aim.copy(base);
			if (time < 1.05) {
				// Pull in on the weapon hand before release.
				aim.x = -1.96 * charge;
				aim.y += charge * (hammer ? 0.56 : thrust ? 0.04 : solar ? 0.57 : 0.39);
				arc += charge * (thrust || electric ? 0.78 : 0.49);
				distance -= charge * (hammer ? 2.1 : solar ? 2.6 : 3.15);
				height -= charge * (solar ? 1.28 : 2.26);
			} else if (age < -0.13) {
				if (travel) {
					// Begin over the shoulder, then follow the bolt or lob toward its target.
					const u = M.smoothstep(time, 1.25, impact.time);
					aim.set(...travel);
					aim.x -= 0.21;
					aim.y = M.lerp(1.4, aim.y, 0.63);
					arc = M.lerp(electric ? -0.55 : -0.98, -0.23, u);
					height = solar ? 0.25 + 1.3 * u : 1.13 - 0.82 * u;
					distance = 7.45 - 1.54 * u;
					tilt = (electric ? -0.06 : 0.034) * Math.sin(Math.PI * u);
				} else {
					aim.x = M.lerp(-0.45, 0.48, run);
					aim.y = hammer ? 1.66 : 1.28;
					arc = hammer
						? 0.35 - 0.68 * run
						: thrust
							? -0.8 + 0.49 * run
							: -0.45 + 0.82 * run;
					height = hammer
						? -0.98 + 1.87 * run
						: thrust
							? 0.12
							: 0.87 - 1.3 * run;
					distance = (hammer ? 9.7 : 8.65) - run * 0.92;
					tilt =
						(hammer ? -0.035 : thrust ? 0 : 0.051) * Math.sin(Math.PI * run);
				}
			} else {
				// Hold contact through hit stop, then ease back to the opening composition.
				const settle = M.smoothstep(age, -0.13, 0.46);
				aim.copy(contact);
				aim.x -= travel ? 0.12 : 0.68;
				aim.y += 0.06;
				aim.lerp(base, recover);
				arc = M.lerp(
					(impact.blocked ? -0.89 : solar ? -0.46 : thrust ? -0.66 : -0.38) +
						0.26 * settle,
					initial.theta,
					recover,
				);
				height = M.lerp(
					solar && !impact.blocked
						? 3.65
						: hammer
							? 1.92
							: 0.51 + settle * 0.67,
					2.33,
					recover,
				);
				distance = M.lerp(
					(group ? 9.9 : solar ? 8.3 : travel ? 6.25 : 7.2) + 0.57 * settle,
					initial.radius,
					recover,
				);
			}
			if (technique === "Vault Breaker") {
				// Keep the raised hammer in frame until the landing.
				const lift = charge * (1 - M.smoothstep(age, -0.38, 0.15));
				aim.y += 0.4 * lift;
				distance += 1.08 * lift;
			} else if (technique === "Low Sweep") {
				aim.y -= 0.32 * charge * (1 - recover);
			}
			compose(view, arc, height, distance, tilt);
		}
		if (shake && age >= 0) {
			const kick =
				(impact.blocked ? 0.006 : impactKick(attack)) * Math.exp(-age * 12);
			view.rotateY(-kick * Math.cos(age * 94));
			view.rotateX(kick * Math.sin(age * 71));
		}
		view.updateMatrixWorld();
		return view;
	};
}
function impactKick(attack: Attack) {
	return attack === "Meteor Hammer" || attack === "Solar Furnace"
		? 0.015
		: 0.009;
}

export function relativeCamera(orbit: PerspectiveCamera, center: Vector3) {
	const base = center.clone();
	const initial = new Spherical().setFromVector3(
		orbit.position.clone().sub(base),
	);
	const offset = new Spherical();
	const direction = new Vector3();
	const aim = new Vector3();
	function compose(
		view: PerspectiveCamera,
		arc: number,
		height: number,
		distance: number,
		tilt: number,
	) {
		offset.setFromVector3(direction.subVectors(orbit.position, center));
		const yaw = arc + offset.theta - initial.theta;
		const elevation = M.clamp(
			Math.asin(height / distance) + initial.phi - offset.phi,
			-0.15,
			1.54,
		);
		const range = (distance * offset.radius) / initial.radius;
		aim.add(center).sub(base);
		view.position
			.setFromSphericalCoords(range, Math.PI / 2 - elevation, yaw)
			.add(aim);
		// Lift low shots before the lens crosses the arena rail at radius 7.86.
		const radius = Math.hypot(view.position.x, view.position.z);
		const clear = M.smoothstep(radius, 6.4, 7.8);
		view.position.y = Math.max(
			0.18 + clear * (1.22 + Math.max(0, radius - 8) * 0.16),
			view.position.y,
		);
		view.lookAt(aim);
		view.rotateZ(tilt);
	}
	return { base, aim, initial, compose };
}
