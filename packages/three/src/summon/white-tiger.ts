import { Matrix4, Vector3 } from "three";
import { cos, offset, PI, sin, step } from "../ultimate-palette";
import { figure, sculpted } from "./figure";
import type { Cast, Summon, SummonStage } from "./stage";
import { tigerRig, tigerShape } from "./white-tiger-body";
import { tigerLight } from "./white-tiger-light";

const size = 1.72;

/** Share of each pose at a phase. They overlap, so the body flows from one to the next. */
function weights(t: number) {
	const strike = step(t, 0.6, 0.672) * (1 - step(t, 0.69, 0.76));
	return {
		crouch:
			0.55 * (1 - step(t, 0.12, 0.24)) +
			step(t, 0.345, 0.4) * (1 - step(t, 0.415, 0.45)),
		roar: step(t, 0.2, 0.26) * (1 - step(t, 0.33, 0.37)),
		leap: step(t, 0.42, 0.5) * (1 - step(t, 0.66, 0.74)),
		strike,
		land: step(t, 0.72, 0.79) * (1 - step(t, 0.82, 0.92)),
	};
}

export function whiteTiger(stage: SummonStage): Summon {
	const tiger = tigerRig();
	const body = figure(
		stage.layer,
		sculpted("white tiger", tigerShape),
		tiger.names.length,
		{ tint: 0x5fb4ff, rim: 0xbfe4ff, relief: size },
	);
	const light = tigerLight(stage);
	const root = new Matrix4(),
		tilt = new Matrix4();
	const at = new Vector3();

	function pose(t: number, impact: number) {
		const w = weights(t);
		const breath = 0.03 * sin(t * 34);
		tiger.reset();
		// A great head is what tells a tiger from a lesser cat.
		tiger.scale("head", 1.13);
		tiger.move("hips", 0, -0.24 * w.crouch - 0.2 * w.land + 0.3 * breath);
		tiger.turn("hips", -0.02 * w.crouch + 0.1 * w.roar);
		// The spine coils before the jump and stretches in flight.
		tiger.turn("loin", -0.12 * w.crouch + 0.16 * w.leap - 0.1 * w.land);
		tiger.turn("chest", 0.05 * w.crouch + 0.13 * w.leap - 0.12 * w.land);
		tiger.turn(
			"neck",
			0.18 * w.crouch + 0.3 * w.roar - 0.22 * w.leap + breath,
			0,
			0.06 * sin(t * 9),
		);
		tiger.turn(
			"head",
			0.08 * w.crouch + 0.24 * w.roar - 0.05 * w.leap - 0.22 * w.strike,
			0.07 * sin(t * 13) * (1 - w.leap),
		);
		tiger.turn(
			"jaw",
			-(0.08 + 0.72 * w.roar + 0.66 * w.leap * (1 - impact) + 0.35 * w.strike),
		);
		for (const [name, s] of [
			["R", 1],
			["L", -1],
		] as const) {
			// The right paw rakes a beat after the left.
			const late = s > 0 ? 0.018 : 0;
			const raise = step(t, 0.52 + late, 0.62 + late);
			const rake = step(t, 0.638 + late, 0.69 + late);
			const swipe = w.leap * (0.5 * raise - 1.15 * rake);
			tiger.turn(
				`shoulder${name}`,
				-0.5 * w.crouch - 0.12 * w.roar + 1.02 * w.leap + swipe + 0.55 * w.land,
				s * 0.2 * w.leap * (1 - rake),
				-s * 0.16 * w.leap,
			);
			tiger.turn(
				`elbow${name}`,
				0.95 * w.crouch - 0.24 * w.leap + 0.18 * raise * w.leap - 0.3 * w.land,
			);
			tiger.turn(
				`wrist${name}`,
				-0.45 * w.crouch + w.leap * (0.24 * raise - 0.75 * rake),
			);
			tiger.turn(`paw${name}`, 0.3 * w.leap - 0.25 * w.land);
			const drive = step(t, 0.41, 0.47) * (1 - step(t, 0.56, 0.72));
			tiger.turn(
				`hip${name}`,
				0.5 * w.crouch -
					1.05 * drive +
					0.85 * w.leap * (1 - drive) +
					0.6 * w.land,
			);
			tiger.turn(
				`knee${name}`,
				-0.8 * w.crouch +
					0.62 * drive -
					0.7 * w.leap * (1 - drive) -
					0.55 * w.land,
			);
			tiger.turn(`hock${name}`, 0.3 * w.crouch - 0.5 * drive + 0.2 * w.land);
			tiger.turn(`foot${name}`, -0.7 * drive);
		}
		for (let i = 0; i < 5; i++)
			tiger.turn(
				`tail${i as 0 | 1 | 2 | 3 | 4}`,
				0.17 * sin(t * 17 - i * 0.8) + 0.12 * w.roar - 0.05 * w.leap,
				0.2 * cos(t * 12 - i * 0.7),
			);
	}
	/** The jump starts beside the caster, meets the enemy with both paws and lands behind them. */
	function place({ t, caster, target: goal, dir, contested }: Cast) {
		const from = offset(caster, -dir * 0.95, 0, -1.1);
		const to = offset(goal, -dir * 1.72, -0.32 - goal.y * 0.52, -0.12);
		const beyond = offset(goal, dir * 1.35, -goal.y, -0.55);
		const u = Math.max(0, Math.min(1, (t - 0.42) / 0.26));
		const v = contested ? 0 : Math.max(0, Math.min(1, (t - 0.69) / 0.1));
		const ground = from.y;
		at.lerpVectors(from, to, 0.35 * u + 0.65 * u * u);
		at.y = ground + (to.y - ground) * u + 0.62 * sin(PI * u);
		if (v > 0) {
			at.lerp(beyond, v * (2 - v));
			at.y = Math.max(beyond.y, to.y * (1 - v) + 0.42 * sin(PI * v) * (1 - v));
		}
		const climb = 0.34 * cos(PI * Math.min(1, u * 1.15)) * step(t, 0.42, 0.45);
		const pitch = (climb + 0.24 * step(t, 0.56, 0.67)) * (1 - step(v, 0.2, 1));
		root
			.makeBasis(
				new Vector3(dir, 0, 0),
				new Vector3(0, 1, 0),
				new Vector3(0, 0, dir),
			)
			.scale(new Vector3(size, size, size))
			.setPosition(at)
			.multiply(tilt.makeRotationZ(pitch));
	}
	return (cast) => {
		const { t, contested } = cast;
		place(cast);
		pose(t, step(t, 0.66, 0.69));
		tiger.apply(root, body);
		const leave = contested ? step(t, 0.68, 0.76) : step(t, 0.82, 0.96);
		body.show({
			clock: cast.clock,
			form: step(t, 0.04, 0.24) * (1 - leave),
			opacity: cast.opacity,
			spirit: 0.14 + 0.6 * (1 - step(t, 0.12, 0.3)) + 0.5 * step(t, 0.78, 0.92),
			heat: 0.34 * step(t, 0.42, 0.55) * (1 - step(t, 0.7, 0.8)),
			flash: 0.7 * step(t, 0.66, 0.68) * (1 - step(t, 0.68, 0.75)),
		});
		light(cast, tiger, at);
	};
}
