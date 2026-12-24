import { Matrix4, Vector3 } from "three";
import { cos, fract, offset, PI, sin, step } from "../ultimate-palette";
import {
	tortoiseLegs,
	tortoiseRig,
	tortoiseShape,
} from "./black-tortoise-body";
import { tortoiseLight } from "./black-tortoise-light";
import { figure, sculpted } from "./figure";
import type { Cast, Summon, SummonStage } from "./stage";

const size = 1.32;
/** Rest position of the heels, about which the body rears. */
const heel = -0.78;
/** How far the tortoise walks before it rears, and the steps it needs. */
const walk = 0.78,
	cycles = 1.6,
	/** Share of a step during which the foot stands. */
	stance = 0.68;

type Leg = (typeof tortoiseLegs)[number];

/** Height of the forefeet: up slowly, down hard. */
const rear = (t: number) => step(t, 0.43, 0.575) * (1 - step(t, 0.625, 0.68));
const progress = (t: number) => Math.max(0, Math.min(1, (t - 0.25) / 0.17));

/** Angles of a leg that bring its foot to a point of the resting shape. */
function reach({ hip, knee, ankle }: Leg, x: number, y: number) {
	const [kx, ky] = [knee[0] - hip[0], knee[1] - hip[1]];
	const [fx, fy] = [ankle[0] - knee[0], ankle[1] - knee[1]];
	const upper = Math.hypot(kx, ky),
		lower = Math.hypot(fx, fy);
	const [dx, dy] = [x - hip[0], y - hip[1]];
	const long = Math.max(
		Math.abs(upper - lower) + 0.02,
		Math.min(upper + lower - 0.004, Math.hypot(dx, dy)),
	);
	const bend = Math.acos(
		(upper * upper + long * long - lower * lower) / (2 * upper * long),
	);
	// The knee points forward, so the foot folds back under the body.
	const thigh = Math.atan2(dy, dx) + bend;
	const kneeX = upper * cos(thigh),
		kneeY = upper * sin(thigh);
	const aim = Math.atan2(dy, dx);
	const shin = Math.atan2(long * sin(aim) - kneeY, long * cos(aim) - kneeX);
	const first = thigh - Math.atan2(ky, kx);
	return [first, shin - Math.atan2(fy, fx) - first] as const;
}

export function blackTortoise(stage: SummonStage): Summon {
	const beast = tortoiseRig();
	const body = figure(
		stage.layer,
		sculpted("black tortoise", tortoiseShape),
		beast.names.length,
		{ tint: 0x1fd6a2, rim: 0x9ff5da, relief: size },
	);
	const light = tortoiseLight(stage);
	const root = new Matrix4(),
		part = new Matrix4(),
		shell = new Matrix4(),
		turned = new Matrix4();
	const at = new Vector3(),
		den = new Vector3(),
		foot = new Vector3();

	/** Where a foot is, measured from its place at rest, and how far it hangs. */
	function tread(leg: Leg, t: number) {
		const up = rear(t);
		const side = leg.side === "R" ? 1 : -1;
		let x = 0,
			y = 0,
			hang = 0;
		// Climbing out of the ground: every leg reaches up and hauls in its turn.
		const climb = step(t, 0.04, 0.09) * (1 - step(t, 0.19, 0.26));
		const haul = t * 74 + leg.beat * 2 * PI;
		x += 0.24 * climb * sin(haul);
		y += 0.36 * climb * Math.max(0, cos(haul));
		hang += 0.6 * climb * Math.max(0, cos(haul));
		// Walking: a foot stands while the body passes over it, then swings ahead.
		const stride = (walk * stance) / cycles;
		const going = step(t, 0.245, 0.275) * (1 - step(t, 0.405, 0.435));
		const f = fract(progress(t) * cycles + leg.beat);
		if (f < stance) x += going * stride * (0.5 - f / stance);
		else {
			const swing = (f - stance) / (1 - stance);
			x += going * stride * (swing * swing * (3 - 2 * swing) - 0.5);
			y += going * 0.24 * sin(PI * swing);
			hang += going * 0.75 * sin(PI * swing) * (1 - swing);
		}
		if (leg.front) {
			// In the air the forelegs paddle, then stretch towards the ground.
			const stretch = step(t, 0.585, 0.65);
			const paddle = sin(t * 62 + side * 1.4);
			x += up * (0.1 + 0.2 * paddle * (1 - stretch) + 0.12 * stretch);
			y += up * (0.27 + 0.17 * cos(t * 62 + side * 1.4)) * (1 - stretch);
			hang += up * (0.75 + 0.3 * paddle) * (1 - stretch);
		} else {
			// The blow throws the hind feet off the ground for a moment.
			const hop = step(t, 0.675, 0.7) * (1 - step(t, 0.7, 0.745));
			y += 0.17 * hop;
			hang += 0.5 * hop;
			// One after the other they dig in before the body rises.
			const dig = sin(PI * step(t, 0.42 + 0.03 * side, 0.49 + 0.03 * side));
			y += 0.12 * dig;
			x += 0.08 * dig;
		}
		// Afterwards it stamps once more with each forefoot.
		const again = Math.max(0, 1 - Math.abs((t - 0.795 - 0.028 * side) / 0.026));
		if (leg.front) y += 0.2 * again;
		return { x, y, hang };
	}

	function pose(t: number) {
		const up = rear(t);
		const after = Math.max(0, t - 0.68);
		const slam = step(t, 0.66, 0.69) * (1 - step(t, 0.7, 0.8));
		// The heavy shell swings on its legs after the blow.
		const ring = t > 0.68 ? Math.exp(-after * 19) * sin(after * 70) : 0;
		const breath = sin(t * 30);
		const roar = step(t, 0.17, 0.23) * (1 - step(t, 0.27, 0.33));
		const going = step(t, 0.245, 0.275) * (1 - step(t, 0.405, 0.435));
		const gait = progress(t) * cycles * 2 * PI;
		const gather = step(t, 0.395, 0.44) * (1 - step(t, 0.46, 0.53));
		beast.reset();
		const lift =
			-0.055 +
			0.014 * breath +
			0.035 * going * sin(2 * gait) -
			0.13 * gather -
			0.05 * up -
			0.24 * slam +
			0.07 * ring;
		const pitch =
			0.035 * going * sin(2 * gait + 0.8) -
			0.11 * gather -
			0.09 * slam +
			0.05 * ring;
		const roll = 0.075 * going * sin(gait) + 0.035 * up * sin(t * 62);
		const yaw = 0.06 * going * cos(gait);
		beast.move("shell", 0, lift);
		beast.turn("shell", pitch, yaw, roll);
		shell
			.makeTranslation(0, 0.9 + lift, 0)
			.multiply(turned.makeRotationY(yaw))
			.multiply(turned.makeRotationZ(pitch))
			.multiply(turned.makeRotationX(roll))
			.multiply(turned.makeTranslation(0, -0.9, 0))
			.invert();
		for (const leg of tortoiseLegs) {
			const { x, y, hang } = tread(leg, t);
			foot
				.set(leg.ankle[0] + x, leg.ankle[1] + y, leg.ankle[2])
				.applyMatrix4(shell);
			const [thigh, shin] = reach(leg, foot.x, foot.y);
			const out =
				(foot.z - leg.ankle[2]) / Math.max(0.3, leg.hip[1] - leg.ankle[1]);
			beast.turn(leg.upper, thigh, 0, -out);
			beast.turn(leg.lower, shin);
			// A standing foot stays flat whatever the body does. A lifted one hangs.
			const flat = leg.front ? 0 : 0.62 * up;
			beast.turn(leg.foot, -thigh - shin - pitch - flat - hang);
		}
		const nod = going * sin(2 * gait - 0.6);
		beast.turn(
			"neck",
			0.16 * roar + 0.12 * up - 0.3 * slam + 0.07 * nod,
			0.06 * sin(t * 11) - yaw,
		);
		beast.turn("nape", 0.14 * roar - 0.3 * up - 0.08 * slam - 0.05 * nod);
		beast.turn("head", 0.12 * roar - 0.34 * up + 0.3 * slam - 0.05 * nod);
		beast.turn("jaw", -(0.06 + 0.52 * roar + 0.5 * up + 0.3 * slam));
		beast.turn("tail", 0.12 * breath - 0.3 * up, 0.3 * sin(t * 17) - 2 * yaw);
		// The serpent sways, draws back and strikes just before the feet land.
		const sway = sin(t * 15);
		const draw = step(t, 0.42, 0.58) * (1 - step(t, 0.6, 0.66));
		const lunge = step(t, 0.6, 0.675) * (1 - step(t, 0.73, 0.85));
		beast.turn("coil", 0.18 * draw - 0.42 * lunge, 0.1 * sway, -roll);
		beast.turn("rise", 0.32 * draw - 0.62 * lunge, 0.14 * sway);
		beast.turn("bend", -0.22 * draw - 0.12 * lunge, -0.12 * sway);
		beast.turn("serpent", -0.3 * draw + 0.82 * lunge, -0.12 * sway);
		beast.turn(
			"fangs",
			-(
				0.1 +
				0.3 * roar +
				0.6 * draw +
				0.72 * lunge * (1 - step(t, 0.68, 0.7))
			),
		);
	}
	/** It breaks the ground in front of the caster and walks into reach of the enemy. */
	function place({ t, foot: goal, dir }: Cast) {
		at.copy(offset(goal, -dir * (1.24 * size + 0.12), -goal.y, -0.42));
		den.copy(offset(at, -dir * walk * size, 0, -0.34));
		const near = progress(t);
		at.lerpVectors(den, at, near);
		const depth = 3.55 * size * (1 - step(t, 0.03, 0.24));
		const jolt = 0.05 * sin((t - 0.68) * 90) * step(t, 0.68, 0.69);
		at.y = goal.y - 0.045 - depth + jolt * (1 - step(t, 0.7, 0.78));
		den.y = goal.y;
		const facing = 0.16 * dir;
		root
			.makeRotationY(dir > 0 ? facing * -1 : PI - facing)
			.scale(new Vector3(size, size, size))
			.setPosition(at)
			.multiply(part.makeTranslation(heel, 0, 0))
			.multiply(part.makeRotationZ(0.62 * rear(t)))
			.multiply(part.makeTranslation(-heel, 0, 0));
	}
	return (cast) => {
		const { t, contested } = cast;
		place(cast);
		pose(t);
		beast.apply(root, body);
		const leave = contested ? step(t, 0.68, 0.76) : step(t, 0.85, 0.97);
		body.show({
			clock: cast.clock,
			form: step(t, 0.03, 0.1) * (1 - leave),
			opacity: cast.opacity,
			spirit:
				0.08 + 0.5 * (1 - step(t, 0.08, 0.26)) + 0.55 * step(t, 0.82, 0.95),
			heat: 0.4 * step(t, 0.48, 0.62) * (1 - step(t, 0.7, 0.82)),
			flash: 0.8 * step(t, 0.66, 0.68) * (1 - step(t, 0.68, 0.75)),
		});
		light(
			cast,
			beast,
			den,
			tortoiseLegs.map((leg) => ({
				at: beast.locate(leg.foot, leg.ankle[0], 0, leg.ankle[2]),
				/** Height of the foot, to tell when it comes down. */
				...tread(leg, t),
				front: leg.front,
			})),
		);
	};
}
