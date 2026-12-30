import { Matrix4, type Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { coarser } from "../summon/coarser";
import { figure } from "../summon/figure";
import { tigerRig, tigerShape } from "../summon/white-tiger-body";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, kickLight, stand, v } from "./kick-kit";

const look: KickLook = {
	tint: 0xff9a2e,
	hot: 0xfff1c0,
	rim: 0xffd9a0,
	petals: 6,
};
const sides = [
	["R", 1],
	["L", -1],
] as const;

/** The white tiger without its long coat, whose fourteen layers would cost too much for a guard that lies there for seconds. */
function shape() {
	const body = tigerShape();
	body.deleteAttribute("pelt");
	return coarser(body, 0.55);
}

/** A tiger sleeps in a ring round the player with one ear open. Then it wakes and strikes. */
export const sleepingTiger: MakeForm = (stage) => {
	const { clouds, streams, layer } = stage;
	const tiger = tigerRig(),
		body = figure(
			layer,
			stage.sculpted("sleeping tiger", shape),
			tiger.names.length,
			{ tint: look.tint, rim: look.rim, relief: 1.2 },
		);
	const light = kickLight(stage, look);
	const root = new Matrix4();
	/** Fur of an orange tiger: the paint underneath is white. */
	const dye = 0xffa348;

	/** `lie` folds the legs and bends the spine into a ring. `roar` raises the head and opens the jaw. */
	function pose(
		lie: number,
		roar: number,
		rear: number,
		clock: number,
		yawn = 0,
	) {
		const breath = sin(clock * 1.9);
		tiger.reset();
		tiger.scale("head", 1.16);
		tiger.move("hips", 0, -0.66 * lie + 0.012 * breath);
		tiger.turn("hips", 0.5 * rear, 0.42 * lie);
		tiger.turn("loin", 0.02 * breath, 0.5 * lie);
		tiger.turn("chest", 0.12 * rear, 0.48 * lie);
		tiger.turn("neck", 0.3 * roar + 0.35 * yawn - 1.02 * lie, 0.6 * lie);
		tiger.turn(
			"head",
			0.2 * roar + 0.25 * yawn + 0.72 * lie + 0.02 * breath,
			0.4 * lie,
			0.25 * lie,
		);
		tiger.turn("jaw", -(0.04 + 0.75 * roar + 0.8 * yawn));
		for (const [side, hand] of sides) {
			const claw = rear * (hand > 0 ? 1 : 0.7);
			tiger.turn(
				`shoulder${side}`,
				-0.64 * lie + 1.15 * claw,
				0.1 * hand * claw,
			);
			tiger.turn(`elbow${side}`, 1.78 * lie - 0.35 * claw);
			tiger.turn(`wrist${side}`, -1.1 * lie - 0.45 * claw);
			tiger.turn(`paw${side}`, 0.3 * claw);
			tiger.turn(`hip${side}`, 0.76 * lie - 0.4 * rear);
			tiger.turn(`knee${side}`, -1.19 * lie - 0.1 * rear);
			tiger.turn(`hock${side}`, 1.6 * lie);
			tiger.turn(`foot${side}`, -1.17 * lie);
		}
		for (let i = 0; i < 5; i++)
			tiger.turn(
				`tail${i as 0 | 1 | 2 | 3 | 4}`,
				(i ? 0.1 : 0.25) * (1 - lie) * sin(clock * 3 - i * 0.8) +
					(i ? -0.02 : 0.3) * lie,
				-0.5 * lie + 0.16 * cos(clock * 2.2 - i * 0.7) * (1 - 0.6 * lie),
			);
	}
	/** Little spirals that leave the nose of a sleeper, one after the other. */
	function dreams(from: Vector3, clock: number, power: number) {
		for (let k = 0; k < 3; k++) {
			const f = fract(clock * 0.45 + k / 3),
				size = 0.08 + 0.15 * f;
			const middle = v(
				from.x + 0.25 * sin(f * 5 + k),
				from.y + 0.3 + 1.5 * f,
				from.z + 0.2 * cos(f * 4),
			);
			streams.add(
				Array.from({ length: 18 }, (_, i) => {
					const u = i / 17,
						a = u * 9.5 + clock;
					return v(
						middle.x + size * u * cos(a),
						middle.y + size * u * sin(a),
						middle.z,
					);
				}),
				(u) => 0.035 * u + 0.012,
				look.hot,
				0.85 * sin(f * PI) * power,
				k / 3,
			);
		}
	}
	/** Three claws through the air, `age` from 0 to 1. */
	function rake(at: Vector3, way: Vector3, age: number, hand: number) {
		if (age <= 0 || age >= 1) return;
		for (let k = 0; k < 4; k++) {
			const far = step(age, 0, 0.35),
				tail = step(age, 0.25, 0.9);
			streams.add(
				Array.from({ length: 16 }, (_, i) => {
					const u = tail + (far - tail) * (i / 15),
						a = 1.25 - 2.3 * u;
					return beside(
						at,
						way,
						0.5 + 1.5 * cos(a),
						1.2 + 1.35 * sin(a) + 0.12 * k,
						hand * (0.85 - 1.5 * u) + 0.26 * (k - 1.5),
					);
				}),
				(u) => 0.16 * sin(u * PI) + 0.01,
				k % 2 ? look.hot : look.tint,
				1.1 * (1 - tail),
				k / 4,
			);
		}
	}

	return (moment) => {
		const { act, t, clock, at, way } = moment;
		light.gather(moment);
		if (act === "gather") {
			// It stands behind the master, yawns, and sinks down.
			const form = bell(t, 0.02, 0.2, 0.5, 0.64),
				lie = step(t, 0.36, 0.56);
			if (form < 0.01) return;
			pose(lie * 0.8, 0, 0, clock, bell(t, 0.14, 0.24, 0.3, 0.4));
			tiger.apply(
				stand(
					root,
					beside(at, way, -2.3, -0.5 * (1 - step(t, 0, 0.18)), 0.25),
					way,
					1.55,
				),
				body,
			);
			body.show({
				clock,
				form,
				opacity: 1,
				spirit: 0.3 * (1 - form) + 0.03,
				dye,
			});
			return;
		}
		if (act === "burst") {
			// It is awake: up on its hind legs with a roar, and both paws rake.
			const up = step(t, 0, 0.12) * (1 - step(t, 0.5, 0.8));
			light.burst(beside(at, way, 0.8, 1), t, 1.8, { fire: 0.7, count: 16 });
			pose(0.5 * (1 - step(t, 0, 0.1)), step(t, 0, 0.1), up, clock);
			tiger.apply(
				stand(root, beside(at, way, -0.6 + 0.9 * step(t, 0, 0.4)), way, 1.35),
				body,
			);
			body.show({
				clock,
				form: 1 - step(t, 0.45, 0.95),
				opacity: 1,
				spirit: 0.12 + 0.5 * step(t, 0.4, 0.9),
				heat: 0.25 * up,
				flash: 0.5 * (1 - step(t, 0, 0.2)),
				dye,
			});
			rake(at, way, t / 0.55, 1);
			rake(at, way, (t - 0.12) / 0.55, -1);
			return;
		}
		const gone = 1 - step(t, 0.95, 1),
			grown = step(t, -0.02, 0.06);
		pose(1, 0, 0, clock);
		// The ring closes round the player: its middle lies beside the spine.
		stand(root, beside(at, way, -0.25, 0, 1.02), way, 1.16);
		tiger.apply(root, body);
		body.show({
			clock,
			form: grown,
			opacity: gone,
			spirit: 0.05 + 0.3 * (1 - grown),
			dye,
		});
		const nose = tiger.locate("head", 1.5, 1.5, 0);
		dreams(nose, clock, grown * gone);
		for (let i = 0; i < 14; i++) {
			const f = fract(hash(i) + clock * 0.3),
				a = i * 2.4 + 0.3 * clock;
			clouds.add(
				v(at.x + 1.35 * cos(a), 0.12 + 0.9 * f, at.z + 1.35 * sin(a)),
				0.1 + 0.08 * hash(i + 2),
				i % 2 ? look.hot : look.tint,
				0.55 * sin(f * PI) * grown * gone,
				{ fire: 1, seed: hash(i + 5) },
			);
		}
		for (let k = 0; k < 2; k++)
			streams.add(
				Array.from({ length: 34 }, (_, i) => {
					const a = (i / 33) * PI * 1.6 + k * PI + clock * 0.8;
					return v(
						at.x + 1.7 * cos(a),
						0.06 + 0.03 * sin(i),
						at.z + 1.7 * sin(a),
					);
				}),
				(u) => 0.07 * sin(u * PI) + 0.01,
				k ? look.hot : look.tint,
				0.6 * grown * gone,
				k / 2,
			);
	};
};
