import {
	AdditiveBlending,
	LessEqualDepth,
	type Mesh,
	type ShaderMaterial,
	type Vector3,
} from "three";
import { hash, offset, step } from "../ultimate-palette";
import { type Figure, figure, sculpted, swarm } from "./figure";
import { echoShape, selfShape } from "./mirrored-selves-body";
import { warriorRig } from "./mirrored-selves-form";
import { type Stroke, selvesLight } from "./mirrored-selves-light";
import { swordHeel, swordTip } from "./mirrored-selves-limbs";
import {
	lookingGlass,
	mirrorFrame,
	mirrorShard,
} from "./mirrored-selves-mirror";
import {
	ages,
	breaks,
	type Plan,
	plan,
	rises,
	selves,
	shatters,
	splinter,
	steps,
} from "./mirrored-selves-motion";
import { strike } from "./mirrored-selves-poses";
import { aim } from "./sculpt";
import type { Cast, Summon, SummonStage } from "./stage";

const ghosts = 8;
/** Splinters of one mirror and of one self. */
const glassPieces = 14,
	bodyPieces = 26;

export function mirroredSelves(stage: SummonStage): Summon {
	const { layer } = stage;
	const body = warriorRig();
	const bones = body.names.length;
	const surface = { relief: 0.3, grain: 2.4 };
	const shape = sculpted("mirrored self", selfShape);
	const figures = selves.map(({ age }) =>
		figure(layer, shape, bones, { ...surface, ...ages[age] }),
	);
	const echo = sculpted("echo of a self", echoShape);
	const echoes = Array.from({ length: ghosts }, () => {
		const ghost = figure(layer, echo, bones, { ...surface, ...ages.present });
		// An afterimage is light only. It must not cover anything behind it.
		const [depth, color] = ghost.group.children as Mesh[];
		ghost.group.remove(depth);
		(depth.material as ShaderMaterial).dispose();
		const material = color.material as ShaderMaterial;
		material.depthFunc = LessEqualDepth;
		material.blending = AdditiveBlending;
		return ghost;
	});
	const look = { tint: ages.present.tint, rim: ages.present.rim };
	const mirrors = swarm(
		layer,
		sculpted("standing mirror", mirrorFrame),
		selves.length,
		look,
	);
	const shards = swarm(
		layer,
		sculpted("mirror shard", mirrorShard),
		selves.length * (glassPieces + bodyPieces),
		look,
	);
	const glass = lookingGlass(layer, selves.length);
	const light = selvesLight(stage);
	const nowhere: Pick<Figure, "set"> = { set() {} };
	let known = "";
	let way: Plan;

	/** The ways only change when the fighters stand somewhere else. */
	function ways(cast: Cast) {
		const { caster, target, foot, dir, contested } = cast;
		const next = [...caster, ...target, foot.y, dir, contested].join();
		if (next !== known) {
			known = next;
			way = plan(cast);
		}
		return way;
	}

	function pose(i: number, t: number, clock: number, onto: typeof nowhere) {
		const { place, pose: stance, speed, at } = way.stance(i, t);
		strike(body, stance, speed, clock, i);
		body.apply(place, onto);
		return { at, speed };
	}
	const point = (p: Vector3) => body.locate("wristR", p.x, p.y, p.z);

	/** The way of the blade through the last moments of a stroke. */
	function trail(i: number, { t, clock }: Cast): Stroke | undefined {
		const { hit, age } = selves[i];
		const [start, end] = [hit - 0.024, Math.min(t, hit + 0.03)];
		const force = 1 - step(t, hit + 0.012, hit + 0.075);
		if (t <= start + 0.002 || force <= 0) return;
		const tip: Vector3[] = [],
			heel: Vector3[] = [];
		for (let k = 0; k <= 13; k++) {
			pose(i, start + ((end - start) * k) / 13, clock, nowhere);
			tip.push(point(swordTip));
			heel.push(point(swordHeel));
		}
		return { tip, heel, color: ages[age].tint, force };
	}

	return (cast) => {
		const { t, clock, opacity, contested, foot } = cast;
		ways(cast);
		const tips: (Vector3 | null)[] = [];
		const strokes: Stroke[] = [];
		let ghost = 0;
		shards.begin();
		for (const [i, { age, hit, last }] of selves.entries()) {
			const colors = ages[age];
			const gone = breaks(i, contested);
			const entered = step(t, steps(i), steps(i) + 0.055);
			const form = entered * (1 - step(t, gone, gone + 0.05));
			const { speed } = pose(i, t, clock, figures[i]);
			tips.push(form > 0.5 ? point(swordTip) : null);
			const blow = Math.exp(-(((t - hit) / 0.014) ** 2));
			figures[i].show({
				clock,
				form,
				opacity: 0.93 * opacity,
				spirit: 0.24 + 0.6 * (1 - entered) + 0.22 * speed,
				heat:
					0.12 * step(t, 0.33, 0.4) * (1 - step(t, 0.42, 0.5)) + 0.25 * blow,
				flash: 0.35 * (1 - entered) + 0.7 * step(t, gone - 0.025, gone + 0.02),
				tint: colors.tint,
				rim: colors.rim,
				dye: colors.dye,
			});
			for (let k = 1; k < 4 && ghost < ghosts; k++) {
				const then = t - 0.0095 * k;
				if (t < 0.43 || then > hit + 0.05 || form < 0.9) break;
				const trailing = pose(i, then, clock, echoes[ghost]);
				if (trailing.speed < 0.2) break;
				echoes[ghost++].show({
					clock,
					form: 1,
					opacity: (0.27 - 0.065 * k) * opacity * trailing.speed,
					spirit: 1,
					tint: colors.tint,
					rim: colors.tint,
				});
			}
			const stroke = trail(i, cast);
			if (stroke) strokes.push(stroke);

			// Splinters fly from the mirror when its self has left, and from the self in the end.
			const { at, normal } = way.seats[i];
			if (t > shatters(i) && t < shatters(i) + 0.2)
				for (let k = 0; k < glassPieces; k++) {
					const seed = i * 40 + k;
					const from = offset(
						at,
						-normal.z * 0.8 * (hash(seed + 9) - 0.5),
						0.3 + 1.8 * hash(seed + 5),
						normal.x * 0.8 * (hash(seed + 9) - 0.5),
					);
					const piece = splinter(
						from,
						seed,
						t - shatters(i),
						0.18,
						0.9,
						foot.y,
					);
					if (piece) shards.add(piece);
				}
			if (t > gone) {
				const body = way.stance(i, gone).at;
				for (let k = 0; k < bodyPieces; k++) {
					const seed = i * 53 + k + 400;
					const from = offset(
						body,
						0.5 * (hash(seed + 2) - 0.5),
						0.1 + (last ? 1.5 : 1.35) * hash(seed + 5),
						0.5 * (hash(seed + 8) - 0.5),
					);
					const piece = splinter(
						from,
						seed,
						t - gone,
						contested ? 0.058 : 0.15,
						0.8,
						foot.y,
					);
					if (piece) shards.add(piece);
				}
			}
		}
		for (; ghost < ghosts; ghost++)
			echoes[ghost].show({ clock, form: 0, opacity: 0 });

		mirrors.begin();
		const panes = way.seats.map(({ at, normal }, i) => {
			const grown = step(t, rises(i), rises(i) + 0.075);
			const fallen = step(t, shatters(i), shatters(i) + 0.035);
			const place = aim(
				at,
				normal,
				offset(normal, 0, 1).sub(normal),
				grown > 0 && fallen < 1 ? 0.8 + 0.2 * grown : 0.001,
			);
			if (grown > 0 && fallen < 1) mirrors.add(place);
			return {
				place,
				color: ages[selves[i].age].glass,
				filled: step(t, rises(i) + 0.03, rises(i) + 0.1),
				ripple: Math.max(0, (t - steps(i)) * 9),
				broken: step(t, shatters(i) - 0.03, shatters(i) + 0.012),
				strength: opacity * (1 - fallen) * grown,
			};
		});
		mirrors.show({
			clock,
			form: step(t, 0.005, 0.12) * (1 - step(t, 0.43, 0.52)),
			opacity,
			spirit: 0.12,
			flash: 0.5 * step(t, 0.42, 0.47),
		});
		glass(clock, panes);
		shards.show({ clock, form: 1, opacity, spirit: 0.12, heat: 0.25 });
		light(cast, way, tips, strokes);
	};
}
