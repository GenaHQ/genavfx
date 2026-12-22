import { MathUtils as M, type Vector3 } from "three";
import { cue, duels } from "./duel-script";
import { ultimateAction } from "./ultimate-action";

type Mark = [number, number, number, number, number, number];
// Both players share the same stage. Each act begins at the previous landing.
const vault: Mark[] = [
	[-4.4, 0, 0, 4.4, 0, 0],
	[-4, 0, 0.3, 4.65, 0, -0.5],
	[-4.45, 0, -0.35, 3.8, 0, 0.3],
	[-3.2, 3, -1.2, 3.7, 1.5, 0.5],
	[-2.7, 2, 0.7, 2.9, 3.5, -1.5],
	[-4.1, 2.8, -1, 4, 2.5, 0.4],
	[-2, 3.2, 0.4, 3.8, 0.5, -0.6],
	[-3, 0, 0.55, 4.35, 0, -0.6],
	[-3.55, 0, -0.5, 3.3, 0, 0.65],
	[-2.8, 0, 0.25, 4, 0, -0.5],
	[-4.5, 0, 0, 4.45, 0, 0],
	[-3.85, 0, 0.3, 4, 0, -0.15],
	[-3.45, 0, 0, 3.45, 0, 0],
	[-4.6, 0, -0.1, 4.5, 0, 0.15],
];
const meadow: Mark[] = [
	[-4.3, 0, 0.65, 4.8, 0, -1.3],
	[-4.9, 0, -0.8, 3.6, 0, 0.5],
	[-3.9, 0, 0.8, 4.4, 0, -0.6],
	[-3.1, 2.1, 0.6, 3.2, 1.6, -1.1],
	[-3, 2.8, -0.7, 2.6, 2.2, 1],
	[-4, 1.25, 0.3, 3.6, 3.5, -0.6],
	[-1.9, 0, -0.25, 2.1, 0, 0.3],
	[-1.85, 0, 0.65, 1.9, 0, -0.65],
	[-2.25, 0, -0.65, 2, 0, 0.3],
	[-4.7, 0, -0.3, 4.45, 0, 0.5],
	[-4.4, 0, 0, 4.3, 0, 0],
	[-3.4, 0, 0, 3.5, 0, 0],
	[-4.8, 0, 0.25, 4.8, 0, -0.25],
];
// Caster (2 = opposing beams), volley size, elevation of the bolt, defended.
type Exchange = [number, number, number, boolean];
const hallMoves: Exchange[] = [
	[0, 1, 0, true],
	[1, 1, 0.75, false],
	[0, 1, 1.25, true],
	[1, 1, -0.6, true],
	[2, 1, 0, false],
	[0, 2, 0.45, false],
	[0, 1, 0.2, false],
	[1, 1, 0.1, true],
	[0, 1, 0.45, true],
	[1, 3, 1.7, true],
	[2, 1, 0, false],
	[2, 1, 0, false],
	[2, 1, 0, false],
];
const fieldMoves: Exchange[] = [
	[1, 1, 0.08, false],
	[0, 3, 0.6, true],
	[1, 1, 1.7, true],
	[0, 1, -0.45, true],
	[1, 3, 0.2, false],
	[1, 1, 0.4, true],
	[0, 1, 0.12, true],
	[1, 1, 0.1, false],
	[0, 1, 0.9, false],
	[1, 3, 2.25, true],
	[2, 1, 0, false],
	[2, 1, 0, false],
];
const smooth = M.smoothstep;
/**
 * Sample the duel choreography at an absolute time. Depends only on its arguments, so it supports reverse seeks.
 * @param index Index into `duels`.
 * @param time Seconds from the start of the duel.
 * @returns The `cue` fields plus the current exchange. `attacker` is the mage index, or 0 in a `clash` of beams.
 * `t` is progress through the current volley, `arc` the bolt's height in world units and `guard` the ward strength
 * from 0 to 1. `block` marks defended exchanges and `finale` the last act. `launch` and `impact` are absolute seconds.
 * `place(i, p)` writes mage `i`'s position to `p` and returns its pose weights.
 */
export function action(index: number, time: number) {
	const shot = cue(index, time);
	if (index >= 2) return ultimateAction(index, shot);
	const { act, phase } = shot;
	const [source, count, arc, block] = (index ? fieldMoves : hallMoves)[act];
	const clash = source === 2,
		attacker = clash ? 0 : source;
	const round = Math.min(count - 1, Math.floor(phase * count));
	const t = phase * count - round;
	const finale = act === duels[index].acts.length - 1;
	const windup = smooth(t, 0, 0.145) * (1 - smooth(t, 0.145, 0.24));
	const cast =
		smooth(t, 0.145, 0.24) * (1 - smooth(t, clash ? 0.69 : 0.34, 0.94));
	const guard = block ? smooth(t, 0.32, 0.58) * (1 - smooth(t, 0.78, 0.98)) : 0;
	const hit = smooth(t, 0.66, 0.705) * (1 - smooth(t, 0.72, 1));
	const path = index ? meadow : vault;
	const start = path[act],
		end = path[act + 1];
	function place(i: number, p: Vector3) {
		const active = clash || i === attacker;
		const sign = i === 0 ? 1 : -1;
		const k = i * 3;
		const flying = start[k + 1] + end[k + 1] > 0;
		const dash = active ? 0.06 : 0.48;
		const motion = flying
			? smooth(phase, 0, 1)
			: smooth(phase, dash, dash + 0.43);
		const delta = end[k] - start[k];
		const air = M.lerp(start[k + 1], end[k + 1], motion);
		const step = active
			? 0.27 * cast - 0.18 * windup
			: -hit * (block ? 0.19 : 0.52);
		p.set(
			start[k] + motion * delta + sign * step,
			air + Math.sin(Math.PI * motion) * (flying ? 0.58 : 0.055),
			M.lerp(start[k + 2], end[k + 2], motion),
		);
		return {
			air: smooth(air, 0, 0.9),
			stride: flying
				? 0
				: Math.sin(Math.PI * motion) * M.clamp(sign * delta, -1, 1),
			windup: active ? windup : 0,
			cast: active ? cast : 0,
			guard: active ? 0 : guard,
			hit: active ? (finale ? hit : 0) : hit * (block ? 0.45 : 1),
		};
	}
	const duration = duels[index].duration / duels[index].acts.length / count;
	return {
		...shot,
		attacker,
		clash,
		finale,
		guard,
		block,
		t,
		arc: arc * (1 - round * 0.27),
		place,
		launch: time + (0.24 - t) * duration,
		impact: time + (0.66 - t) * duration,
	};
}
/** Choreography sample returned by `action`. */
export type Action = ReturnType<typeof action>;
