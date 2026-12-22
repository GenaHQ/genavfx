import { MathUtils as M, type PerspectiveCamera, Vector3 } from "three";
import type { Action } from "./duel-action";
import { sceneSkill } from "./duel-script";
import { ultimateShot } from "./ultimate-camera";

type Lens =
	| "wide"
	| "focus"
	| "shoulder"
	| "track"
	| "ward"
	| "crane"
	| "low"
	| "orbit"
	| "surge"
	| "retreat";
// Each row follows one exchange. Cuts share world time with the cast and collision.
const vault: Lens[][] = [
	["wide", "ward"],
	["focus", "track", "retreat"],
	["low", "crane"],
	["shoulder", "orbit", "ward"],
	["wide", "surge"],
	["focus", "crane", "track"],
	["crane", "retreat"],
	["low", "track", "ward"],
	["shoulder", "ward"],
	["orbit", "crane", "low"],
	["focus", "wide"],
	["shoulder", "orbit", "surge"],
	["low", "retreat"],
];
const field: Lens[][] = [
	["low", "track", "retreat"],
	["shoulder", "wide", "ward"],
	["focus", "orbit", "crane"],
	["wide", "ward"],
	["shoulder", "track", "orbit"],
	["crane", "track", "low"],
	["focus", "shoulder", "ward"],
	["low", "track", "retreat"],
	["focus", "crane", "wide"],
	["orbit", "low"],
	["focus", "wide", "surge"],
	["shoulder", "orbit", "retreat"],
];

/**
 * Create the cinematic camera for a duel.
 * @param camera Camera to move on each call.
 * @param index Index into `duels`.
 * @returns A function that frames an `Action` from the two mage positions, the attacker's staff tip, the spell target,
 * the time in seconds and a zoom factor. Factors above 1 move closer. The vectors are read but not changed.
 */
export function director(camera: PerspectiveCamera, index: number) {
	const aim = new Vector3(),
		middle = new Vector3();
	return (
		frame: Action,
		actors: Vector3[],
		tip: Vector3,
		target: Vector3,
		time: number,
		zoom: number,
	) => {
		const { act, cut, local, t, attacker, arc, clash, finale } = frame;
		const skill = sceneSkill(index, act);
		const lens = skill < 0 ? (index ? field : vault)[act][cut] : undefined;
		const caster = actors[attacker],
			side = attacker ? -1 : 1;
		middle.lerpVectors(actors[0], actors[1], 0.5);
		middle.y += 1.34;
		const spread = actors[0].distanceTo(actors[1]);
		const wide = Math.max(7, spread * 1.23 + 1.5);
		const p = M.smootherstep(local, 0, 1) * 0.6 + local * 0.4;
		const flight = M.clamp((t - 0.24) / 0.42, 0, 1);
		let angle = 0,
			radius = wide,
			elevation = 0.5,
			roll = 0;
		aim.copy(middle);
		if (skill >= 0) {
			const shot = ultimateShot(
				aim,
				skill,
				t,
				caster,
				target,
				side,
				finale,
				index,
			);
			const mix = M.smootherstep(t, 0, 0.22) * (1 - M.smootherstep(t, 0.74, 1));
			const bearing = -Math.atan2(
				actors[1].z - actors[0].z,
				actors[1].x - actors[0].x,
			);
			const drift = (index === 4 ? 0.21 : 0.11) * Math.sin(Math.PI * t * 2);
			angle = bearing + mix * (shot.angle + drift);
			roll = mix * shot.roll;
			const span = shot.halfHeight / Math.tan(M.degToRad(camera.fov * 0.5));
			const distance = Math.max(span, Math.abs(shot.elevation) + 1);
			radius = M.lerp(
				wide + 1,
				Math.sqrt(distance ** 2 - shot.elevation ** 2),
				mix,
			);
			elevation = M.lerp(index === 4 ? 2.86 : 1.68, shot.elevation, mix);
			aim.lerp(middle, 1 - mix);
			// Keep the near shoulder in frame during the orbit, including portrait layouts.
			// In camera space the near fighter has less room than the far fighter.
			const halfWidth =
				(Math.tan(M.degToRad(camera.fov * 0.5)) * camera.aspect) / camera.zoom;
			const sin = Math.sin(angle),
				cos = Math.cos(angle);
			const bias = 0.26 + 0.18 * M.smoothstep(spread, 4, 7);
			aim.x = M.lerp(aim.x, middle.x, bias);
			aim.z = M.lerp(aim.z, middle.z, bias);
			for (const actor of actors) {
				const dx = actor.x - aim.x,
					dz = actor.z - aim.z;
				const near = dx * sin + dz * cos;
				const across = Math.abs(dx * cos - dz * sin);
				radius = Math.max(radius, near + (across + 0.84) / halfWidth);
			}
		} else
			switch (lens) {
				case "wide":
					angle = side * (0.21 - p * 0.34);
					elevation = 1.2 - p * 1.85;
					radius += 1 - p;
					break;
				case "focus":
					aim.copy(caster);
					aim.y += 1.37;
					aim.lerp(tip, 0.18);
					angle = side * (0.98 - 0.56 * p);
					radius = 3.85 - 0.86 * p;
					elevation = 0.34 - 0.83 * p;
					break;
				case "shoulder":
					aim.copy(caster).lerp(target, 0.38);
					aim.y += 0.88;
					angle = -side * (1.12 - 0.25 * p);
					radius = spread * 0.42 + 2.7;
					elevation = 1.35 - p * 0.76;
					break;
				case "track":
					aim.lerpVectors(tip, target, flight);
					aim.y += Math.sin(Math.PI * flight) * arc;
					angle = side * (0.49 - 0.88 * p);
					radius = 4.35 + p * 0.78;
					elevation = -0.4 + 1.45 * p;
					roll = side * 0.065 * Math.sin(p * Math.PI);
					break;
				case "ward":
					aim.copy(target).lerp(actors[1 - attacker], 0.27);
					aim.y += 0.29;
					angle = -side * (0.89 - 0.54 * p);
					radius = 3.7 + p * 0.62;
					elevation = 0.36 - 0.7 * p;
					break;
				case "crane":
					angle = side * (0.36 - 0.84 * p);
					radius = wide * 0.65;
					elevation = wide * (0.92 - 0.36 * p);
					break;
				case "low":
					radius = wide;
					angle = side * (-0.32 + 0.44 * p);
					elevation = (index ? 1.12 : 0.27) - aim.y + 0.54 * p;
					break;
				case "orbit":
					angle = side * (-0.68 + 1.28 * p);
					radius = wide * 0.95;
					elevation = 3.3 - 3.6 * p;
					break;
				case "surge":
					aim.copy(target);
					angle = side * (0.72 - 0.62 * p);
					radius = 6.6 - 2.5 * p;
					elevation = 1.6 - 2.22 * p;
					break;
				case "retreat":
					aim.copy(target).lerp(middle, clash ? 1 : p);
					angle = side * (-0.54 + 0.55 * p);
					radius = M.lerp(clash ? wide * 0.66 : 4.7, wide + 1, p);
					elevation = 0.16 + p * (finale ? 4.7 : 2.7);
					break;
			}
		// A short, damped kick at contact, independent of replay frame rate.
		const age = time - frame.impact;
		const kick = age < 0 ? 0 : Math.exp(-age * 11) * (finale ? 0.17 : 0.065);
		const scale = 1 / zoom;
		radius = Math.min(14, radius * scale);
		const x = aim.x + Math.sin(angle) * radius;
		camera.position.set(
			skill >= 0 ? x : M.clamp(x, -6, 6),
			Math.max(
				skill >= 0 ? 0.32 : index && radius > 7 ? 1.1 : 0.23,
				aim.y + elevation * scale,
			),
			aim.z + Math.cos(angle) * radius,
		);
		aim.x += kick * Math.sin(age * 74);
		aim.y += kick * Math.cos(age * 57);
		camera.lookAt(aim);
		camera.rotateZ(roll + kick * 0.16 * Math.sin(age * 50));
	};
}
