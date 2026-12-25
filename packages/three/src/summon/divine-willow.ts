import { Matrix4, Vector3 } from "three";
import { hash, offset, PI, sin, step } from "../ultimate-palette";
import {
	boughName,
	boughs,
	emberShape,
	willowRig,
	willowShape,
} from "./divine-willow-body";
import { willowLight } from "./divine-willow-light";
import { willowShoots } from "./divine-willow-shoots";
import { figure, sculpted } from "./figure";
import type { Cast, Summon, SummonStage } from "./stage";

/** World size of one unit of the resting shape. */
const size = 1.16;

export function divineWillow(stage: SummonStage): Summon {
	const bones = willowRig();
	const count = bones.names.length;
	const tree = figure(
		stage.layer,
		sculpted("divine willow", willowShape),
		count,
		{ tint: 0x5dff8e, rim: 0xe2ffb8, relief: size },
	);
	// The burnt side glows in its own colour on the same bones.
	const coal = figure(
		stage.layer,
		sculpted("divine willow embers", emberShape),
		count,
		{ tint: 0xff5a14, rim: 0xffc27a, relief: size },
	);
	const both = {
		set(bone: number, matrix: Matrix4) {
			tree.set(bone, matrix);
			coal.set(bone, matrix);
		},
	};
	const shoots = willowShoots(stage);
	const light = willowLight(stage);
	const root = new Matrix4();
	const foot = new Vector3();

	/** Breaks out of the ground, unrolls its boughs, draws back and throws them forward. */
	function pose({ t }: Cast) {
		const draw = step(t, 0.3, 0.41) * (1 - step(t, 0.425, 0.5));
		const lash = step(t, 0.42, 0.52) * (1 - step(t, 0.6, 0.86));
		bones.reset();
		const burst = Math.max(0, Math.min(1, (t - 0.02) / 0.19));
		bones.move("root", 0, -3.9 * (1 - burst) ** 2.4);
		// The roots spread once the trunk is out, and take hold.
		const grip = 0.4 + 0.6 * step(t, 0.1, 0.22);
		bones.scale("roots", grip, 1, grip);
		const quake = 0.02 * sin(t * 260) * (1 - step(t, 0.1, 0.24));
		bones.turn("trunk", 0.045 * draw - 0.07 * lash + quake, 0.03 * sin(t * 6));
		bones.turn("crown", 0.09 * draw - 0.15 * lash, 0, 0.02 * sin(t * 8));
		for (const [i, { angle }] of boughs.entries()) {
			const h = hash(i + 70);
			const grown = step(t, 0.11 + 0.08 * h, 0.27 + 0.06 * h);
			// Boughs that already point at the enemy swing down with the blow, the others up and over.
			const ahead = Math.cos(angle);
			for (let k = 0; k < 5; k++) {
				const name = boughName(i, k);
				const curl = 1.15 * (1 - step(grown, 0.12 + 0.13 * k, 0.5 + 0.125 * k));
				const sway = 0.028 * sin(t * 15 + i * 2 - k * 0.7) * grown;
				const bend =
					curl +
					sway +
					(0.11 * draw - 0.14 * lash) *
						(0.35 + 0.65 * ahead) *
						(k > 0 ? 1 : 0.4);
				// Turn about the horizontal axis across this bough.
				bones.turn(name, 0, -angle);
				bones.turn(name, bend);
				bones.turn(name, 0, angle);
			}
			bones.scale(boughName(i, 0), 0.02 + 0.98 * grown ** 0.8);
		}
	}
	return (cast) => {
		const { t, caster, dir, contested, clock, opacity } = cast;
		foot.copy(offset(caster, -dir * 1.15, 0, -1.8));
		// The hollow looks at the viewer from both sides, so the tree is mirrored, not turned.
		root
			.makeBasis(
				new Vector3(dir, 0, 0),
				new Vector3(0, 1, 0),
				new Vector3(0, 0, 1),
			)
			.scale(new Vector3(size, size, size))
			.setPosition(foot);
		pose(cast);
		bones.apply(root, both);
		const leave = contested ? step(t, 0.68, 0.76) : step(t, 0.82, 0.97);
		const state = {
			clock,
			form: step(t, 0.02, 0.13) * (1 - leave),
			opacity,
			spirit:
				0.05 + 0.5 * (1 - step(t, 0.1, 0.32)) + 0.55 * step(t, 0.78, 0.95),
			heat: 0.12 * step(t, 0.36, 0.44) * (1 - step(t, 0.6, 0.76)),
			flash: 0.25 * step(t, 0.41, 0.43) * (1 - step(t, 0.44, 0.52)),
		};
		tree.show(state);
		coal.show({ ...state, heat: 0.3 + 0.12 * sin(t * PI * 14) });
		shoots.pose(cast, bones, size, (line, power, seed) =>
			light.chain(cast, line, power, seed),
		);
		light.draw(
			cast,
			{
				foot,
				crown: bones.locate("crown", 0.1, 3.7, 0),
				stump: bones.locate("trunk", -0.4, 2.35, 0.15),
			},
			leave,
		);
	};
}
