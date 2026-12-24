import { Matrix4, Vector3 } from "three";
import { offset, sin, step } from "../ultimate-palette";
import { palmRig, palmShape } from "./buddha-palm-body";
import { palmLight } from "./buddha-palm-light";
import { figure, sculpted } from "./figure";
import type { Cast, Summon, SummonStage } from "./stage";

/** Length of the hand from the wrist to the middle finger. */
export const palmSize = 4;
/** The wheel in the palm, which comes down on the enemy. */
const wheel = 0.33;

export function buddhaPalm(stage: SummonStage): Summon {
	const hand = palmRig();
	const body = figure(
		stage.layer,
		sculpted("buddha palm", palmShape),
		hand.names.length,
		{ tint: 0xffa526, rim: 0xffe9a8, relief: palmSize * 0.55 },
	);
	const light = palmLight(stage);
	const root = new Matrix4(),
		tilt = new Matrix4();
	const at = new Vector3();

	function pose(t: number) {
		const wind = step(t, 0.3, 0.42) * (1 - step(t, 0.44, 0.56));
		const press = step(t, 0.66, 0.71);
		const relax = 1 - step(t, 0.18, 0.4);
		hand.reset();
		for (const [i, name] of (
			["index", "middle", "ring", "little"] as const
		).entries()) {
			const wave = 0.035 * sin(t * 26 + i * 0.8);
			const bend = 0.42 * relax + 0.2 * wind * (1 + 0.16 * i) + wave;
			// The fingers bend back against the air and then lie flat on the ground.
			const back = 0.16 * step(t, 0.46, 0.64) * (1 - press);
			hand.turn(`${name}0`, -bend * 0.8 + back);
			hand.turn(`${name}1`, -bend * 1.1 + 0.4 * back);
			hand.turn(`${name}2`, -bend * 0.7);
		}
		hand.turn("thumb0", 0, 0.32 * relax + 0.18 * wind - 0.08 * press);
		hand.turn("thumb1", -0.25 * relax - 0.12 * wind);
		hand.turn("wrist", -0.98 + 0.1 * press, 0, 0.05 * sin(t * 9));
	}
	/** It hangs in the clouds, falls on the enemy and passes into the ground as light. */
	function place({ t, target: goal, foot, dir, contested }: Cast) {
		const high = foot.y + 4.5;
		const lift = 0.45 * step(t, 0.3, 0.42) + 0.12 * sin(t * 13);
		const fall = Math.max(0, Math.min(1, (t - 0.42) / 0.26)) ** 2.3;
		const touch = goal.y + 0.34;
		const press = contested ? 0 : step(t, 0.68, 0.715);
		const ground = foot.y + 0.115 * palmSize;
		at.copy(offset(goal, -dir * wheel * palmSize, 0, 0));
		at.y = (high + lift) * (1 - fall) + touch * fall + (ground - touch) * press;
		const lean = -0.2 * (1 - fall) - 0.06 * step(t, 0.3, 0.42) * (1 - fall);
		root
			.makeBasis(
				new Vector3(dir, 0, 0),
				new Vector3(0, 1, 0),
				new Vector3(0, 0, dir),
			)
			.scale(new Vector3(palmSize, palmSize, palmSize))
			.setPosition(at)
			.multiply(tilt.makeTranslation(wheel, 0, 0))
			.multiply(tilt.makeRotationZ(lean))
			.multiply(tilt.makeTranslation(-wheel, 0, 0));
	}
	return (cast) => {
		const { t, contested } = cast;
		place(cast);
		pose(t);
		hand.apply(root, body);
		const leave = contested ? step(t, 0.68, 0.76) : step(t, 0.7, 0.83);
		const speed = step(t, 0.46, 0.64) * (1 - step(t, 0.7, 0.78));
		body.show({
			clock: cast.clock,
			form: step(t, 0.12, 0.33) * (1 - leave),
			opacity: cast.opacity,
			spirit: 0.1 + 0.5 * (1 - step(t, 0.22, 0.38)) + 0.6 * step(t, 0.69, 0.78),
			heat: 0.34 * speed,
			flash: 0.55 * step(t, 0.66, 0.68) * (1 - step(t, 0.69, 0.76)),
		});
		light(cast, hand, at);
	};
}
