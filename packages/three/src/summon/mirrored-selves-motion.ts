import type { Matrix4 } from "three";
import { cos, hash, offset, PI, sin, step, V } from "../ultimate-palette";
import { type Course, course } from "./course";
import {
	blend,
	guards,
	type Pose,
	running,
	type Stroke,
	salute,
	strokes,
} from "./mirrored-selves-poses";
import { aim } from "./sculpt";
import type { Cast } from "./stage";

type Vector = InstanceType<typeof V>;
const up = new V(0, 1, 0);
const clamp = (u: number) => Math.max(0, Math.min(1, u));
const degrees = PI / 180;

export type Age = "past" | "present" | "future";
export const ages = {
	past: { tint: 0xffa63d, rim: 0xffe0a6, dye: 0xffdcae, glass: 0xffa944 },
	present: { tint: 0x55d4ff, rim: 0xd8f6ff, dye: 0xdcf3ff, glass: 0x5ecbff },
	future: { tint: 0x9a7bff, rim: 0xe2d6ff, dye: 0xe0d6ff, glass: 0xa07dff },
} as const;

interface Self {
	age: Age;
	/** Place of the mirror on an arc behind the caster, from straight behind to the far side. */
	seat: number;
	hit: number;
	stroke: Stroke;
	/** Course over the ground at the blow. 0 runs away from the caster. */
	course: number;
	/** The last blows stop in the enemy. The others cut in passing. */
	last?: boolean;
	leap: number;
}
const { fall, across, rising } = strokes;
export const selves: readonly Self[] = [
	{
		age: "future",
		seat: 122,
		hit: 0.525,
		stroke: across,
		course: 70,
		leap: 0.2,
	},
	{
		age: "present",
		seat: 98,
		hit: 0.68,
		stroke: fall,
		course: 12,
		last: true,
		leap: 1.9,
	},
	{ age: "past", seat: 75, hit: 0.56, stroke: rising, course: 20, leap: 0.1 },
	{
		age: "future",
		seat: 52,
		hit: 0.68,
		stroke: across,
		course: 152,
		last: true,
		leap: 0.3,
	},
	{
		age: "present",
		seat: 29,
		hit: 0.595,
		stroke: fall,
		course: -26,
		leap: 0.9,
	},
	{ age: "past", seat: 5, hit: 0.635, stroke: across, course: -72, leap: 0.2 },
	{
		age: "present",
		seat: -20,
		hit: 0.68,
		stroke: rising,
		course: -132,
		last: true,
		leap: 0.2,
	},
];

/** When a mirror has risen, when its self steps out, and when it breaks. */
export const rises = (i: number) => 0.012 + 0.013 * i;
export const steps = (i: number) => 0.112 + 0.016 * ((i * 3) % 7);
export const shatters = (i: number) => 0.428 + 0.011 * i;
/** Whoever strikes first leaves first, so they never run in a crowd. */
const leaves = (i: number) => 0.414 + 0.32 * (selves[i].hit - 0.525);
/** When a self falls to splinters. */
export const breaks = (i: number, contested: boolean) =>
	contested ? 0.682 + 0.003 * i : 0.765 + 0.0105 * ((i * 3) % 7);

export interface Seat {
	at: Vector;
	normal: Vector;
	stand: Vector;
}

export interface Stance {
	at: Vector;
	place: Matrix4;
	pose: Pose;
	speed: number;
}

/** All ways of one cast. They depend on where the two fighters stand and on nothing else. */
export function plan({ caster, target, foot, dir, contested }: Cast) {
	const middle = offset(caster, dir * 0.35, 0);
	const seats = selves.map(({ seat }): Seat => {
		const a = seat * degrees;
		const at = offset(middle, -dir * 2.55 * cos(a), 0, -2.55 * sin(a));
		// The glass always shows a little of itself to the viewer.
		const normal = new V(dir * cos(a), 0, Math.max(0.3, sin(a))).normalize();
		return { at, normal, stand: at.clone().addScaledVector(normal, 1.22) };
	});
	const ground = target.clone().setY(foot.y);
	const ways = selves.map((self, i): Course => {
		const { last } = self;
		// Against a rival force everyone attacks from the caster's side.
		const angle = (contested ? self.course * 0.28 : self.course) * degrees;
		const ahead = new V(dir * cos(angle), 0, sin(angle));
		const right = new V(-ahead.z, 0, ahead.x);
		const blow = ground
			.clone()
			.addScaledVector(ahead, contested ? -1.6 : last ? -1.12 : -0.85)
			.addScaledVector(right, last ? -0.08 : -0.46);
		return course(
			[
				seats[i].stand,
				blow.clone().addScaledVector(ahead, last ? -1.7 : -1.9),
				blow,
				blow
					.clone()
					.addScaledVector(
						ahead,
						contested ? 0.12 : last ? 0.2 : 2.5 + 1.1 * Math.max(0, cos(angle)),
					),
			],
			60,
		);
	});
	const forward = new V(dir, 0, 0);

	return {
		seats,
		/** Where self `i` is, how it stands and how fast it moves. */
		stance(i: number, t: number): Stance {
			const { hit, stroke, leap } = selves[i];
			const { at: mirror, normal, stand } = seats[i];
			const way = ways[i];
			const go = leaves(i);
			const out = clamp((t - steps(i)) / 0.13);
			if (t < go) {
				// Two calm steps out of the glass, then a turn towards the enemy.
				const walk = out * (2 - out) * 0.5 + out * 0.5;
				const at = mirror.clone().lerp(stand, walk * 1.12 - 0.12);
				const turn = step(out, 0.62, 1);
				const facing = normal.clone().lerp(forward, turn).normalize();
				const stride = running(PI * 0.5 + walk * PI * 2.2, 0.05);
				const guard = blend(stride, guards[i], step(out, 0.68, 1));
				const all = step(t, 0.282 + 0.004 * i, 0.352 + 0.004 * i);
				const pose = blend(guard, salute, all);
				// Weight sinks into the legs before they leave.
				const crouch = step(t, go - 0.03, go);
				pose.lean += 0.34 * crouch;
				pose.kneeL -= 0.4 * crouch;
				pose.stepL += 0.26 * crouch;
				return { at, place: aim(at, facing, up), pose, speed: 0.04 };
			}
			const x = clamp((t - go) / (hit - go));
			const met = way.passes(2);
			const rest = way.length - met;
			const swift = (1.5 * met) / (hit - go);
			const past = Math.max(0, t - hit);
			const slow = Math.exp((-past * swift) / rest);
			const distance =
				past > 0 ? met + rest * (1 - slow) : met * (0.5 * x + 0.5 * x * x);
			const at = way.at(distance, new V());
			const facing = way
				.at(distance + 0.06, new V())
				.sub(way.at(distance - 0.06, new V()))
				.normalize();
			facing.lerp(forward, 1 - step(x, 0, 0.22)).normalize();
			// A stride at this speed is a long bound.
			const run = running(distance * 2.05 + i, step(x, 0, 0.2));
			let pose = blend(salute, run, step(x, 0, 0.16));
			const [wind, meet, through] = stroke;
			pose = blend(pose, wind, step(t, hit - 0.062, hit - 0.02));
			pose = blend(pose, meet, clamp((t - hit + 0.016) / 0.016));
			pose = blend(pose, through, step(t, hit, hit + 0.032));
			at.y +=
				leap * sin(PI * x ** 1.25) +
				0.1 * Math.abs(sin(distance * 2.05 + i)) * (1 - x);
			const speed = past > 0 ? slow : step(x, 0, 0.25);
			return { at, place: aim(at, facing, up), pose, speed };
		},
	};
}
export type Plan = ReturnType<typeof plan>;

/** A splinter thrown from `from`. Returns nothing before it leaves and after it has gone. */
export function splinter(
	from: Vector,
	seed: number,
	age: number,
	life: number,
	burst: number,
	floor: number,
) {
	const [a, b, c] = [hash(seed), hash(seed + 0.37), hash(seed + 0.71)];
	const f = age / (life * (0.6 + 0.4 * c));
	if (f <= 0 || f >= 1) return;
	const angle = seed * 2.4;
	const far = burst * (0.25 + 0.75 * b) * (1 - (1 - f) ** 2);
	const at = offset(
		from,
		far * cos(angle),
		far * (1.1 * a - 0.15) - 1.5 * f * f * burst,
		far * sin(angle),
	);
	at.y = Math.max(floor + 0.03, at.y);
	const spin = seed + f * (4 + 7 * a);
	const size = (0.035 + 0.115 * c * c) * step(f, 0, 0.06) * (1 - f ** 3);
	return aim(
		at,
		new V(cos(spin), sin(spin * 0.7), sin(spin)),
		new V(sin(spin * 1.3), cos(spin), 0.4),
		size,
	);
}
