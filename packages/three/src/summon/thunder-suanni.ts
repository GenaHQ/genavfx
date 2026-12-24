import { Matrix4, Vector3 } from "three";
import { cos, offset, PI, sin, step } from "../ultimate-palette";
import { figure, sculpted } from "./figure";
import type { Cast, Summon, SummonStage } from "./stage";
import { suanniRig, suanniShape } from "./thunder-suanni-body";
import { blend, bound, gallop, type Step, stride } from "./thunder-suanni-gait";
import { suanniLight } from "./thunder-suanni-light";

const size = 1.5;
/** Phase at which the paws first touch the ground. */
const touch = 0.165;
const rest: Step = { x: 0, y: 0, heel: 0 };

/** Share of each pose at a phase. They overlap, so the body flows from one to the next. */
function weights(t: number) {
	const k = Math.max(0, (t - touch) / 0.075);
	return {
		air: 1 - step(t, touch - 0.03, touch),
		// The legs give under the fall and push the body up again.
		dip: k < 1 ? sin(PI * k ** 0.7) : 0,
		roar: step(t, 0.205, 0.245) * (1 - step(t, 0.315, 0.35)),
		crouch: step(t, 0.33, 0.39) * (1 - step(t, 0.412, 0.45)),
		run: step(t, 0.415, 0.44) * (1 - step(t, 0.555, 0.585)),
		rear: step(t, 0.565, 0.617) * (1 - step(t, 0.632, 0.668)),
		blast: step(t, 0.634, 0.668) * (1 - step(t, 0.8, 0.9)),
	};
}
type Weights = ReturnType<typeof weights>;

export function thunderSuanni(stage: SummonStage): Summon {
	const beast = suanniRig();
	const body = figure(
		stage.layer,
		sculpted("thunder suanni", suanniShape),
		beast.names.length,
		{ tint: 0xffc23a, rim: 0xffe9a8, relief: size },
	);
	const light = suanniLight(stage);
	const root = new Matrix4(),
		turn = new Matrix4();
	const at = new Vector3();

	/**
	 * The beast falls beside the caster and runs until the enemy stands before its jaws. It keeps
	 * to its own side of the line of attack, so it never runs through the caster.
	 */
	function place({ t, caster, target: goal, dir }: Cast) {
		const from = offset(caster, -dir * 1.5, 0, -1.35);
		const to = offset(goal, -dir * 3.7, 0, -1.02);
		to.y = from.y;
		const u = Math.max(0, Math.min(1, (t - 0.415) / 0.17));
		const run = u * u * (3 - 2 * u);
		at.lerpVectors(from, to, run);
		const fall = Math.max(0, Math.min(1, (t - 0.05) / (touch - 0.05)));
		at.y += 3.3 * (1 - fall * fall);
		const path = Math.hypot(to.x - from.x, to.z - from.z);
		const heading = -Math.atan2((to.z - from.z) * dir, (to.x - from.x) * dir);
		// The last bound swings the head round to face the enemy.
		const aim = -0.3 * dir;
		const steer =
			heading * step(t, 0.36, 0.43) * (1 - step(t, 0.52, 0.62)) +
			aim * step(t, 0.52, 0.62);
		root
			.makeBasis(
				new Vector3(dir, 0, 0),
				new Vector3(0, 1, 0),
				new Vector3(0, 0, dir),
			)
			.scale(new Vector3(size, size, size))
			.setPosition(at)
			.multiply(turn.makeRotationY(steer));
		// A whole number of bounds brings every paw home when the run ends.
		const bounds = Math.max(1, Math.round(path / size / bound));
		return { phase: run * bounds, reach: path / size / bounds / bound };
	}

	function pose(t: number, w: Weights, phase: number, reach: number) {
		const breath = 0.02 * sin(t * 36) * (1 - w.run);
		const wave = 2 * PI * phase;
		beast.reset();
		beast.scale("head", 1.1);
		const chest = stride(
			beast,
			{
				x: -0.1 * w.crouch - 0.04 * w.roar - 0.1 * w.rear + 0.1 * w.blast,
				y:
					breath -
					0.33 * w.dip -
					0.24 * w.crouch -
					0.2 * w.rear -
					0.13 * w.blast +
					w.run * 0.09 * sin(wave - 0.4),
				hips:
					0.06 * w.air +
					0.05 * w.dip +
					0.07 * w.roar -
					0.02 * w.crouch +
					0.4 * w.rear -
					0.05 * w.blast +
					w.run * 0.13 * cos(wave - 0.6),
				// The back folds as the hind legs come forward and opens as they drive.
				loin:
					0.05 * w.roar +
					0.17 * w.rear -
					0.06 * w.crouch +
					w.run * 0.17 * sin(wave + 0.7),
				chest:
					0.05 * w.roar +
					0.12 * w.rear -
					0.05 * w.blast +
					w.run * 0.12 * sin(wave + 0.2),
			},
			feet(w, phase, reach),
		);
		const level =
			0.3 * w.roar +
			0.12 * w.crouch +
			0.1 * w.rear -
			0.2 * w.dip -
			0.27 * w.blast -
			0.06 * w.run;
		const nod = level - chest;
		beast.turn(
			"neck",
			0.45 * nod + 0.14 * w.crouch + breath,
			0,
			0.05 * sin(t * 11),
		);
		beast.turn(
			"head",
			0.55 * nod - 0.14 * w.crouch,
			0.16 * sin(t * 62) * w.roar * 0.35,
		);
		beast.turn(
			"jaw",
			-(
				0.06 +
				0.66 * w.roar +
				0.5 * w.crouch +
				0.42 * w.run +
				0.6 * w.rear +
				0.74 * w.blast
			),
		);
		for (let i = 0; i < 4; i++)
			beast.turn(
				`tail${i as 0 | 1 | 2 | 3}`,
				0.13 * sin(t * 19 - i * 0.8) + 0.1 * w.roar - 0.2 * w.run - 0.1 * w.air,
				0.2 * cos(t * 14 - i * 0.7),
			);
	}
	/** Each paw stands, hangs in the fall, gallops or strikes the ground. */
	function feet(w: Weights, phase: number, reach: number) {
		const paw = (delay: number, lift: number, front: boolean, late: number) => {
			const run = gallop(phase, delay, lift);
			run.x *= reach;
			let step = blend(rest, run, w.run);
			step = blend(
				step,
				front
					? { x: 0.24, y: -0.05, heel: -0.35 }
					: { x: 0.16, y: -0.02, heel: -0.3 },
				w.air,
			);
			if (!front) return blend(step, { x: 0.2, y: 0, heel: 0 }, w.rear);
			step = blend(step, { x: 0.3, y: 0, heel: 0 }, w.blast);
			step = blend(step, { x: 0.1, y: 0, heel: 0 }, w.roar);
			// The forepaws rise with the chest, one a little higher, and slam down together.
			return blend(
				step,
				{ x: 0.3 + 0.16 * late, y: 0.92 + 0.16 * late, heel: -1.15 },
				w.rear,
			);
		};
		return {
			hindR: paw(0.64, 0.34, false, 0),
			hindL: paw(0.72, 0.34, false, 0),
			foreR: paw(0.1, 0.4, true, 1),
			foreL: paw(0.22, 0.4, true, 0),
		};
	}
	return (cast) => {
		const { t, contested } = cast;
		const w = weights(t);
		const { phase, reach } = place(cast);
		pose(t, w, phase, reach);
		beast.apply(root, body);
		const leave = contested ? step(t, 0.68, 0.76) : step(t, 0.83, 0.96);
		body.show({
			clock: cast.clock,
			form: step(t, 0.045, 0.13) * (1 - leave),
			opacity: cast.opacity,
			spirit: 0.1 + 0.8 * (1 - step(t, 0.1, 0.2)) + 0.6 * step(t, 0.78, 0.92),
			heat: 0.2 * w.roar + 0.3 * w.crouch + 0.3 * w.run + 0.36 * w.blast,
			flash:
				0.75 * step(t, 0.15, 0.166) * (1 - step(t, 0.166, 0.21)) +
				0.6 * step(t, 0.655, 0.672) * (1 - step(t, 0.68, 0.74)),
		});
		light(cast, beast, 1 - leave);
	};
}
