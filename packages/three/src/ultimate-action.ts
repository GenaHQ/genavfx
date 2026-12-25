import { MathUtils as M, type Vector3 } from "three";
import { type cue, duels, sceneSkill } from "./duel-script";

// A mark is the resting half-distance, angle across the stage and each actor's height.
// Adjacent acts share their landing marks so the cut can change without a teleport.
type Mark = [number, number, number, number];
const marks: Mark[][] = [
	[
		[3.2, 0, 0, 0],
		[2.1, 0.28, 0, 0],
		[2.65, -0.21, 0, 0],
		[2.15, 0.31, 0, 0],
		[3.2, 0, 0, 0],
	],
	[
		[3.2, 0, 0, 0],
		[3.55, 0.16, 0, 0],
		[2.95, -0.21, 0, 0],
		[3.45, -0.11, 0, 0],
		[3.2, 0, 0, 0],
	],
	[
		[3.2, 0, 0.92, 1.32],
		[2.83, -0.31, 2.38, 0.86],
		[3.57, 0.2, 1.18, 2.45],
		[2.59, 0.37, 1.66, 1.11],
		[3.2, 0, 0.92, 1.32],
	],
	[
		[3.2, 0, 0, 0],
		[2.36, -0.41, 0, 0],
		[3.28, 0.31, 0, 0],
		[2.28, -0.3, 0, 0],
		[3.2, 0, 0, 0],
	],
	[
		[3.2, 0, 0, 0],
		[2.68, 0.22, 0, 0],
		[2.33, -0.4, 0, 0],
		[3.15, 0.29, 0, 0],
		[3.2, 0, 0, 0],
	],
	[
		[3.2, 0, 0, 0],
		[2.69, 0.22, 0, 0],
		[3.32, -0.18, 0, 0],
		[2.78, -0.08, 0, 0],
		[3.2, 0, 0, 0],
	],
	[
		[3.2, 0, 0, 0],
		[3.45, 0.18, 0, 0],
		[2.95, -0.2, 0, 0],
		[3.3, -0.12, 0, 0],
		[3.05, 0.24, 0, 0],
		[3.4, 0.1, 0, 0],
		[3.15, -0.22, 0, 0],
		[3.2, 0, 0, 0],
	],
	[
		[3.2, 0, 0, 0],
		[3.45, -0.16, 0, 0],
		[3.1, 0.12, 0, 0],
		[3.35, 0.24, 0, 0],
		[3, -0.08, 0, 0],
		[3.3, -0.22, 0, 0],
		[3.15, 0.1, 0, 0],
		[3.45, 0.2, 0, 0],
		[3.2, -0.14, 0, 0],
		[3.4, 0.08, 0, 0],
		[3.05, -0.2, 0, 0],
		[3.4, 0.14, 0, 0],
		[3.2, 0, 0, 0],
	],
];
const attackers = [
	[1, 0, 1, 0],
	[1, 0, 1, 0],
	[0, 1, 1, 0],
	[0, 1, 1, 0],
	[1, 0, 1, 0],
	[0, 1, 0, 0],
	[0, 1, 0, 1, 0, 1, 0],
	[0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1],
];
/** Ultimates that come down on the target, so the caster swings down and the target braces. */
export const crushing = new Set([0, 5, 17, 20, 24, 28, 30]);
/** Ultimates that climb first, so the cast starts sooner. */
const climbing = new Set([2, 7, 14, 15, 21, 30, 40]);

export function ultimateAction(index: number, shot: ReturnType<typeof cue>) {
	const { act, phase: t } = shot;
	const film = duels[index],
		length = film.duration / film.acts.length;
	const attacker = attackers[index - 2][act],
		skill = sceneSkill(index, act);
	const path = marks[index - 2],
		start = path[act],
		end = path[act + 1];
	const finale = act === film.acts.length - 1;
	const smooth = M.smoothstep;
	const pulse = (a: number, b: number, c: number, d: number) =>
		smooth(t, a, b) * (1 - smooth(t, c, d));
	const crush = crushing.has(skill),
		pull = skill === 1 || skill === 23;
	const rising = climbing.has(skill);
	const cast = pulse(
		rising ? 0.26 : 0.33,
		0.42,
		crush ? 0.61 : 0.47,
		pull ? 0.82 : 0.72,
	);
	const load = pulse(
		0.02,
		skill === 6 ? 0.16 : 0.28,
		rising ? 0.28 : 0.33,
		0.42,
	);
	const shock = pulse(0.68, 0.728, pull ? 0.81 : 0.75, 0.986);
	const catchStep = pulse(0.753, 0.834, 0.856, 0.996);
	const approach = smooth(t, 0.275, 0.423) * (1 - smooth(t, 0.71, 1));
	const retreat = smooth(t, 0.745, 1);
	const staging = smooth(t, 0, 0.29) * 0.47 + retreat * 0.53;
	const angle =
		M.lerp(start[1], end[1], staging) +
		(skill === 6 ? 0.24 : skill === 4 ? -0.19 : 0) *
			pulse(0.04, 0.34, 0.56, 0.89);
	const spacing = M.lerp(start[0], end[0], staging);
	const slash =
		(skill === 4 || skill === 3 || skill === 6) && index !== 3 && index !== 4;
	function place(i: number, p: Vector3) {
		const active = i === attacker,
			side = i ? 1 : -1;
		const brace =
			skill === 3
				? pulse(0.1, 0.35, 0.68, 0.752)
				: pulse(0.19, 0.573, 0.68, 0.76);
		const step = active
			? approach * (slash ? 2 * spacing - 3.34 : 0.45) - 0.34 * load
			: (pull ? 0.77 : finale ? -1.04 : crush ? -0.42 : -0.75) * shock;
		const range = spacing - step;
		const rise =
			index === 4
				? pulse(0.04, 0.41, 0.5, 0.99) *
					(active ? (rising ? 1.49 : pull ? 0.48 : 0.91) : 0.34)
				: active
					? (skill === 7 ? 1.03 : skill === 2 ? 0.49 : skill === 4 ? 0.29 : 0) *
						pulse(0.19, 0.379, 0.42, 0.62)
					: (rising ? 0.52 : pull ? 0.32 : 0) * pulse(0.68, 0.76, 0.774, 0.894);
		const height = M.lerp(start[2 + i], end[2 + i], staging) + rise;
		p.set(
			side * range * Math.cos(angle),
			height,
			side * range * Math.sin(angle),
		);
		const walk =
			(pulse(0, 0.12, 0.16, 0.29) - pulse(0.745, 0.83, 0.88, 1)) *
			M.clamp(start[0] - end[0], -1, 1);
		const dash = active
			? Math.sin(Math.PI * approach) * (t < 0.71 ? 1 : -1) * (slash ? 1 : 0.62)
			: (pull ? 1 : -1) * 0.89 * (shock - catchStep);
		return {
			cast: active ? cast : 0,
			windup: active ? load : 0,
			hit: active ? 0 : shock,
			guard: active
				? 0
				: (crush ? 0.94 : pull ? 0.42 : 0.72) * brace + 0.26 * catchStep,
			air: M.smoothstep(height, 0, 0.7),
			stride: M.clamp(walk + dash, -1, 1),
		};
	}
	return {
		...shot,
		attacker,
		clash: false,
		finale,
		guard: 0,
		block: false,
		t,
		arc: 0,
		place,
		launch: (act + 0.42) * length,
		impact: (act + 0.68) * length,
	};
}
