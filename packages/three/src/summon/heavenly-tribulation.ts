import { Matrix4, Vector3 } from "three";
import { hash, offset, PI, sin, step } from "../ultimate-palette";
import { figure, sculpted, swarm } from "./figure";
import {
	hoopShape,
	judgeRig,
	judgeShape,
	onFinger,
	tip,
} from "./heavenly-tribulation-body";
import { lightning } from "./heavenly-tribulation-bolts";
import { tribulationStorm } from "./heavenly-tribulation-storm";
import { tribulationStrike } from "./heavenly-tribulation-strike";
import type { Cast, Summon, SummonStage } from "./stage";

/** World size of the hand from the wrist to the middle finger. */
const size = 5.4;
/** The pointing finger is drawn out, so that it rules the picture. */
const reach = new Vector3(1.42, 1.2, 1.2);
const knuckle = onFinger(0, 0, 0).setY(0);
const wrist = new Vector3(0.02, 0, 0);
const drawn = (p: Vector3) => p.sub(knuckle).multiply(reach).add(knuckle);
const point = drawn(tip.clone());
/** Distance from the target back along the finger to the eye of the storm. */
const height = 5.25;

/** The fingers close, and the index straightens for the verdict. */
export function verdict(hand: ReturnType<typeof judgeRig>, t: number) {
	const fold = step(t, 0.22, 0.38);
	const straight = step(t, 0.3, 0.42);
	const tense = step(t, 0.36, 0.42) * (1 - step(t, 0.44, 0.52));
	const press = step(t, 0.665, 0.69) * (1 - step(t, 0.7, 0.78));
	hand.reset();
	for (const [i, name] of (["middle", "ring", "little"] as const).entries()) {
		const bend = 0.32 + (0.62 + 0.05 * i) * fold + 0.05 * tense;
		hand.turn(`${name}0`, -1.42 * bend);
		hand.turn(`${name}1`, -1.66 * bend);
		hand.turn(`${name}2`, -1.05 * bend);
	}
	const crook = 0.5 * (1 - straight) + 0.16 * tense - 0.05 * press;
	hand.turn("index0", -0.7 * crook + 0.012 * sin(t * 40));
	hand.scale("index0", reach.x, reach.y, reach.z);
	hand.turn("index1", -1.1 * crook);
	hand.turn("index2", -0.8 * crook - 0.1 * press);
	hand.turn("thumb0", -0.1 * fold, -0.45 * fold, -0.2 * fold);
	hand.turn("thumb1", -0.35 * fold, -0.5 * fold);
	hand.turn("thumb2", -0.2 * fold, -0.55 * fold);
	hand.turn("wrist", 0.1 - 0.16 * tense, 0.05 * sin(t * 11));
}

export function heavenlyTribulation(stage: SummonStage): Summon {
	const hand = judgeRig();
	const body = figure(
		stage.layer,
		sculpted("hand of judgement", judgeShape),
		hand.names.length,
		{ tint: 0x6f78ff, rim: 0x7f8cff, relief: size * 0.5 },
	);
	const hoops = swarm(stage.layer, sculpted("judgement hoop", hoopShape), 5, {
		tint: 0x9a92ff,
		rim: 0xffffff,
		relief: 0.5,
	});
	const bolts = lightning(stage);
	const storm = tribulationStorm(stage, bolts);
	const strike = tribulationStrike(stage, bolts);
	const [root, hoop, part] = [new Matrix4(), new Matrix4(), new Matrix4()];
	const [ahead, back, side] = [new Vector3(), new Vector3(), new Vector3()];
	const [heart, tipAt, at] = [new Vector3(), new Vector3(), new Vector3()];
	const scale = new Vector3();

	/** Comes out of the eye, draws back and falls on the target along its own axis. */
	function place({ t, dir, target }: Cast) {
		ahead.set(dir * 0.33, -1, 0.12).normalize();
		heart.copy(target).addScaledVector(ahead, -height);
		// The hand shows its side and folds its fingers away from the pillar, or they would
		// be lost in its light.
		back.set(dir * 0.98, 0, 0.2);
		back.addScaledVector(ahead, -back.dot(ahead)).normalize();
		// A left hand when it comes from the other side, so both casts show the same picture.
		side.crossVectors(ahead, back).multiplyScalar(dir);
		const emerge = step(t, 0.22, 0.4);
		const draw = 0.42 * step(t, 0.37, 0.425);
		const fall = Math.max(0, Math.min(1, (t - 0.425) / 0.255)) ** 2.1;
		const gap = (6.1 - 2.1 * emerge + draw) * (1 - fall) + 0.16 * fall;
		root
			.makeBasis(ahead, back, side)
			.scale(scale.set(size, size, size))
			.setPosition(0, 0, 0);
		at.copy(point).applyMatrix4(root);
		root.setPosition(tipAt.copy(target).addScaledVector(ahead, -gap).sub(at));
	}
	/** Hoops of signs turn round the finger and tighten as it falls. */
	function dress({ t, clock, opacity }: Cast, form: number) {
		hoops.begin();
		for (let k = 0; k < 4; k++) {
			const born = step(t, 0.3 + 0.03 * k, 0.4 + 0.03 * k) * form;
			if (born < 0.02) continue;
			const f = 0.86 - 0.36 * k + 0.05 * sin(t * 12 + k);
			const own = k < 3 ? 0.094 + 0.017 * k : 0.29;
			const wide = own * (1.5 - 0.5 * born) * (1 - 0.1 * step(t, 0.5, 0.66));
			at.copy(k < 3 ? drawn(onFinger(f, 0, 0)) : wrist);
			hoop
				.copy(root)
				.multiply(
					part.makeTranslation(at.x, k < 3 ? 0 : 0.01, k < 3 ? at.z : 0.005),
				)
				.multiply(part.makeRotationZ(0.16 * sin(t * 9 + k * 2)))
				.multiply(part.makeRotationX((k % 2 ? -1 : 1) * t * 16 + hash(k) * PI))
				.scale(scale.set(wide, wide, wide));
			hoops.add(hoop);
		}
		hoops.show({
			clock,
			// They break up together with the hand, or they would hang in the air without it.
			form,
			opacity,
			spirit: 0.3,
			heat: 0.3 * step(t, 0.44, 0.62) * (1 - step(t, 0.7, 0.78)),
		});
	}
	return (cast) => {
		const { t, contested, clock, opacity } = cast;
		place(cast);
		verdict(hand, t);
		hand.apply(root, body);
		const leave = contested ? step(t, 0.68, 0.76) : step(t, 0.725, 0.81);
		const form = step(t, 0.22, 0.36) * (1 - leave);
		body.show({
			clock,
			form,
			opacity,
			spirit:
				0.04 + 0.5 * (1 - step(t, 0.28, 0.42)) + 0.6 * step(t, 0.72, 0.82),
			heat: 0.09 * step(t, 0.46, 0.64) * (1 - step(t, 0.7, 0.78)),
			flash: 0.3 * step(t, 0.66, 0.68) * (1 - step(t, 0.69, 0.75)),
		});
		dress(cast, form);
		tipAt.copy(point).applyMatrix4(root);
		const gone = contested ? step(t, 0.68, 0.76) : step(t, 0.83, 0.975);
		const sky = offset(heart, 0, 0.1);
		storm(cast, sky, tipAt, gone);
		strike(
			cast,
			sky,
			{
				tip: tipAt,
				on: (f, angle, lift) => {
					return drawn(onFinger(f, angle, lift)).applyMatrix4(root);
				},
			},
			form,
		);
	};
}
