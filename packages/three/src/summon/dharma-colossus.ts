import { Matrix4, Vector3 } from "three";
import { fract, hash, offset, PI, sin, step } from "../ultimate-palette";
import { colossusRig, colossusShape } from "./dharma-colossus-body";
import { colossusLight } from "./dharma-colossus-light";
import { figure, sculpted, swarm } from "./figure";
import { sacredHand } from "./sacred-hand";
import { Sculpt } from "./sculpt";
import type { Cast, Summon, SummonStage } from "./stage";

const size = 0.94;
/** Hands that follow the great palm. */
const volley = 42;

/** An open right hand of light. It flies along +Y of the shape, palm ahead. */
const handOfLight = (fine: number) => () => {
	const s = new Sculpt();
	sacredHand(s, {
		skin: 0xffc861,
		spread: 0.45,
		fine,
		jewels: fine > 0.5,
		glow: 0.12,
	});
	return s.build();
};

export function dharmaColossus(stage: SummonStage): Summon {
	const deity = colossusRig();
	const look = { tint: 0xffb12e, rim: 0xffe7a0 };
	const body = figure(
		stage.layer,
		sculpted("dharma colossus", colossusShape),
		deity.names.length,
		{ ...look, relief: size },
	);
	const palm = figure(
		stage.layer,
		sculpted("palm of light", handOfLight(1.1)),
		1,
		look,
	);
	const hands = swarm(
		stage.layer,
		sculpted("small palm of light", handOfLight(0.24)),
		volley,
		look,
	);
	const light = colossusLight(stage);
	const root = new Matrix4(),
		spin = new Matrix4(),
		upright = new Matrix4().makeRotationZ(PI / 2);
	const at = new Vector3();

	/** The right arm winds up, then drives forward. */
	const draw = (t: number) => step(t, 0.27, 0.4) * (1 - step(t, 0.415, 0.46));
	const drive = (t: number) => step(t, 0.415, 0.46) * (1 - step(t, 0.74, 0.86));

	function pose(t: number) {
		const [back, push] = [draw(t), drive(t)];
		const rest = 1 - Math.max(back, push);
		const open = step(t, 0.15, 0.35);
		const breath = sin(t * 17);
		deity.reset();
		deity.scale("base", 0.15 + 0.85 * step(t, 0.02, 0.2));
		deity.move("base", 0, 0.04 * breath);
		deity.turn("hips", 0.07 * back - 0.13 * push, -0.24 * back + 0.2 * push);
		deity.turn("chest", 0.05 * back - 0.08 * push, -0.3 * back + 0.3 * push);
		deity.turn("neck", 0.06 * push, 0.42 * back - 0.42 * push);
		// The palm stays level while the elbow folds behind the ribs.
		const fold = 0.62 * rest + back;
		deity.turn("shoulderR", -0.5 * rest - 0.16 * back, -2.0 * fold, 0);
		deity.turn("elbowR", 0.5 * rest + 0.16 * back, 2.3 * fold);
		deity.turn("wristR", 0.12 * back - 0.1 * push, -0.3 * fold);
		deity.turn("shoulderL", 0.03 * breath);
		for (const [side, s] of [
			["R", 1],
			["L", -1],
		] as const)
			for (const i of [0, 1, 2] as const)
				deity.turn(
					`arm${i}${side}`,
					0.05 * sin(t * 13 + i * 2 + s) + 0.1 * back - 0.16 * push,
					0,
					s * ((1 - open) * (0.75 - 0.75 * i) + 0.05 * sin(t * 11 + i)),
				);
		// The thousand hands unfold from the crown like the tail of a peacock.
		for (let i = 0; i < 8; i++) {
			const a = ((i + 0.5) / 8 - 0.5) * 4.1;
			const fan = step(t, 0.17 + 0.012 * Math.abs(i - 3.5), 0.37);
			deity.turn(
				`fan${i}`,
				-0.05 * back + 0.12 * push * (1 + 0.3 * sin(i * 2.1)),
				0,
				-a * (1 - fan) + 0.035 * sin(t * 9 + i * 0.7),
			);
			deity.scale(`fan${i}`, 0.35 + 0.65 * fan);
		}
		deity.turn("halo", 0, 0, t * 2.4);
		deity.scale("halo", 0.05 + 0.95 * step(t, 0.14, 0.3));
		deity.turn("aureole", 0, 0, -t * 0.9);
		deity.scale("aureole", 0.1 + 0.9 * step(t, 0.2, 0.38));
	}
	/** It towers behind the caster and turns to the enemy for the blow. */
	function place({ t, caster, dir }: Cast) {
		const push = drive(t);
		at.copy(offset(caster, dir * (-1.6 + 0.6 * push), 0.02, -0.95));
		const turn = 0.88 - 0.36 * step(t, 0.36, 0.45);
		root
			.makeRotationY(dir > 0 ? -turn : PI + turn)
			.scale(new Vector3(size, size, size))
			.setPosition(at);
	}
	/** Matrix of a hand of light that travels along `heading` with the fingers up. */
	function hand(p: Vector3, heading: Vector3, long: number, roll: number) {
		const x = heading.clone().normalize();
		const z = new Vector3().crossVectors(x, new Vector3(0, 1, 0)).normalize();
		const y = new Vector3().crossVectors(z, x);
		return new Matrix4()
			.makeBasis(x, y, z)
			.setPosition(p)
			.multiply(spin.makeRotationX(roll))
			.scale(new Vector3(long, long, long))
			.multiply(upright)
			.multiply(new Matrix4().makeTranslation(-0.36, 0, 0));
	}
	/** One great palm leaves the arm, and a volley from the fan closes in behind it. */
	function release(cast: Cast, from: Vector3) {
		const { t, target: goal, dir, contested, clock, opacity } = cast;
		const u = Math.max(0, Math.min(1, (t - 0.44) / 0.24));
		const beyond = contested ? 0 : step(t, 0.68, 0.76);
		const p = from.clone().lerp(goal, u ** 1.5);
		p.y += 0.35 * sin(PI * u);
		p.x += dir * (0.75 * beyond - 0.18 * (1 - beyond) * u);
		const long = 0.55 + 1.75 * step(u, 0, 0.75) + 0.8 * beyond;
		palm.set(0, hand(p, new Vector3(dir, -0.04, 0.42), long, 0));
		const live =
			step(t, 0.44, 0.475) *
			(1 - (contested ? step(t, 0.68, 0.74) : step(t, 0.685, 0.775)));
		palm.show({
			clock,
			form: live,
			opacity,
			spirit: 0.3 + 0.4 * beyond,
			heat: 0.4,
			flash: 0.3 * step(t, 0.66, 0.685),
		});
		hands.begin();
		for (let i = 0; i < volley; i++) {
			const leave = 0.455 + 0.14 * hash(i);
			const f = (t - leave) / (0.2 + 0.05 * hash(i + 3));
			if (f <= 0 || f >= 1) continue;
			const a = (fract(i * 0.618) - 0.5) * 4;
			const start = deity.locate(
				"chest",
				-0.1,
				3.3 + 2.2 * Math.cos(a),
				2.2 * Math.sin(a),
			);
			const end = offset(
				goal,
				-dir * 0.25,
				0.75 * (hash(i + 6) - 0.5),
				0.9 * (hash(i + 9) - 0.5),
			);
			const way = (g: number) => {
				const q = start.clone().lerp(end, g ** 1.35);
				q.y += 0.9 * sin(PI * g) * (hash(i + 12) - 0.2);
				q.z += 1.3 * sin(PI * g) * (hash(i + 15) - 0.5);
				return q;
			};
			const q = way(f);
			const heading = way(Math.min(1, f + 0.03)).sub(q);
			const s = 0.52 * Math.min(1, f * 6) * Math.min(1, (1 - f) * 9);
			hands.add(hand(q, heading, s, (hash(i + 20) - 0.5) * 1.2));
		}
		hands.show({ clock, form: 1, opacity, spirit: 0.5, heat: 0.35 });
		return { at: p, live };
	}
	return (cast) => {
		const { t, contested } = cast;
		place(cast);
		pose(t);
		deity.apply(root, body);
		const leave = contested ? step(t, 0.7, 0.84) : step(t, 0.8, 0.96);
		body.show({
			clock: cast.clock,
			form: step(t, 0.04, 0.28) * (1 - leave),
			opacity: cast.opacity,
			spirit:
				0.12 + 0.55 * (1 - step(t, 0.16, 0.34)) + 0.5 * step(t, 0.76, 0.9),
			heat: 0.22 * step(t, 0.36, 0.44) * (1 - step(t, 0.5, 0.6)),
			flash: 0.35 * step(t, 0.425, 0.445) * (1 - step(t, 0.45, 0.52)),
		});
		const from = deity.locate("wristR", 1.42, 3.68, 0.6);
		light(cast, deity, at, release(cast, from));
	};
}
