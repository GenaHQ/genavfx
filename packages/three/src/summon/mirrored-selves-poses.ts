import { cos, PI, sin, step } from "../ultimate-palette";
import { spread, type WarriorRig } from "./mirrored-selves-form";

/**
 * Angles of a stance in radians. Arms and legs are raised forwards, `out` leads away
 * from the body, and `swing` carries an arm level to the left.
 */
export interface Pose {
	lean: number;
	twist: number;
	nod: number;
	/** Right arm. `wrist` at -1.57 lines the blade up with the forearm. */
	raise: number;
	out: number;
	swing: number;
	bend: number;
	wrist: number;
	/** Turn of the blade round the forearm. A level cut needs a quarter turn. */
	edge: number;
	/** Left arm. */
	raiseL: number;
	outL: number;
	swingL: number;
	bendL: number;
	/** Legs, in the frame of the world. */
	stepR: number;
	kneeR: number;
	stepL: number;
	kneeL: number;
	/** How far the feet stand apart sideways. */
	wide: number;
}
const keys = [
	"lean",
	"twist",
	"nod",
	"raise",
	"out",
	"swing",
	"bend",
	"wrist",
	"edge",
	"raiseL",
	"outL",
	"swingL",
	"bendL",
	"stepR",
	"kneeR",
	"stepL",
	"kneeL",
	"wide",
] as const satisfies readonly (keyof Pose)[];

export function blend(a: Pose, b: Pose, u: number): Pose {
	const mixed = { ...a };
	for (const key of keys) mixed[key] += (b[key] - a[key]) * u;
	return mixed;
}

const still: Pose = {
	lean: 0.04,
	twist: 0,
	nod: 0,
	raise: 0.25,
	out: 0.3,
	swing: 0,
	bend: 0.5,
	wrist: -1.1,
	edge: 0,
	raiseL: 0.1,
	outL: 0.28,
	swingL: 0,
	bendL: 0.35,
	stepR: -0.12,
	kneeR: -0.08,
	stepL: 0.16,
	kneeL: -0.14,
	wide: 0.08,
};

/** All blades point to the sky, and the left hands rise beside them. */
export const salute: Pose = {
	...still,
	lean: -0.08,
	nod: 0.22,
	raise: 2.62,
	out: 0.2,
	bend: 0.34,
	wrist: -1.36,
	raiseL: 1.95,
	outL: 0.35,
	bendL: 0.75,
	stepR: -0.34,
	kneeR: -0.12,
	stepL: 0.42,
	kneeL: -0.5,
};

/** Every self has its own guard. The past stands low, the future stands tall. */
export const guards: readonly Pose[] = [
	{
		...still,
		lean: 0.3,
		raise: 0.1,
		bend: 0.35,
		wrist: -1.75,
		raiseL: 1.3,
		bendL: 0.6,
		stepR: -0.62,
		kneeR: -0.3,
		stepL: 0.82,
		kneeL: -1.05,
		wide: 0.2,
	},
	{ ...still, raise: 1.25, bend: 0.9, wrist: -1.0, raiseL: 1.0, bendL: 1.2 },
	{
		...still,
		twist: -0.5,
		raise: 0.4,
		out: 0.75,
		bend: 0.15,
		wrist: -1.45,
		raiseL: 1.5,
		bendL: 0.2,
		stepR: -0.4,
		stepL: 0.4,
		kneeL: -0.45,
	},
	{ ...still, raise: 0.75, bend: 1.0, wrist: -0.35, raiseL: 0.8, bendL: 1.5 },
	{
		...still,
		twist: 0.45,
		raise: 1.5,
		out: 0.5,
		swing: 0.5,
		bend: 0.7,
		wrist: -1.5,
		raiseL: -0.5,
		stepR: 0.5,
		kneeR: -0.6,
		stepL: -0.42,
	},
	{
		...still,
		raise: 0.05,
		out: 0.5,
		bend: 0.1,
		wrist: -1.7,
		raiseL: 0.9,
		bendL: 1.6,
	},
	{
		...still,
		raise: 1.9,
		out: 0.6,
		bend: 1.2,
		wrist: -1.5,
		raiseL: 1.35,
		bendL: 0.1,
		stepR: -0.5,
		stepL: 0.55,
		kneeL: -0.6,
	},
];

/** One stroke of the blade: drawn back, meeting the enemy, and carried through. */
export type Stroke = readonly [wind: Pose, hit: Pose, through: Pose];
const lunge: Pose = {
	...still,
	stepR: 0.85,
	kneeR: -0.85,
	stepL: -0.72,
	kneeL: -0.25,
	wide: 0.12,
};
export const strokes = {
	/** From high above the head to the ground. */
	fall: [
		{
			...lunge,
			lean: -0.22,
			twist: -0.35,
			raise: 2.95,
			out: 0.28,
			bend: 0.95,
			wrist: -1.05,
			raiseL: 1.5,
			bendL: 0.4,
		},
		{
			...lunge,
			lean: 0.42,
			twist: 0.2,
			raise: 1.25,
			out: 0.05,
			bend: 0.12,
			wrist: -1.5,
			raiseL: -0.5,
			outL: 0.6,
			bendL: 0.7,
		},
		{
			...lunge,
			lean: 0.62,
			twist: 0.42,
			raise: 0.35,
			out: -0.12,
			bend: 0.1,
			wrist: -1.6,
			raiseL: -0.8,
			outL: 0.7,
			bendL: 0.6,
			stepR: 1.05,
			kneeR: -1.25,
			stepL: -0.9,
			kneeL: -0.4,
		},
	],
	/** Level, from the right to the left. */
	across: [
		{
			...lunge,
			lean: 0.2,
			twist: -0.85,
			raise: 1.4,
			out: 0.3,
			swing: -1.05,
			bend: 0.75,
			wrist: -1.35,
			edge: -1.5,
			raiseL: 1.2,
			swingL: 0.2,
			bendL: 0.6,
		},
		{
			...lunge,
			lean: 0.34,
			twist: 0.25,
			raise: 1.4,
			out: 0.05,
			swing: 0.05,
			bend: 0.12,
			wrist: -1.52,
			edge: -1.55,
			raiseL: -0.3,
			outL: 0.9,
			bendL: 0.4,
		},
		{
			...lunge,
			lean: 0.4,
			twist: 0.9,
			raise: 1.25,
			out: 0,
			swing: 1.0,
			bend: 0.35,
			wrist: -1.5,
			edge: -1.6,
			raiseL: -0.7,
			outL: 0.9,
			bendL: 0.3,
			stepR: 0.95,
			kneeR: -1.05,
		},
	],
	/** From beside the knee up past the shoulder. */
	rising: [
		{
			...lunge,
			lean: 0.55,
			twist: -0.6,
			raise: -0.55,
			out: 0.4,
			bend: 0.25,
			wrist: -1.7,
			edge: 3,
			raiseL: 1.2,
			bendL: 0.5,
			stepL: -0.85,
			kneeR: -1.2,
		},
		{
			...lunge,
			lean: 0.22,
			twist: 0.1,
			raise: 1.15,
			out: 0.1,
			bend: 0.1,
			wrist: -1.5,
			edge: 3,
			raiseL: 0,
			outL: 0.6,
			bendL: 0.6,
		},
		{
			...lunge,
			lean: -0.12,
			twist: 0.5,
			nod: 0.15,
			raise: 2.5,
			out: 0.15,
			bend: 0.2,
			wrist: -1.45,
			edge: 3,
			raiseL: -0.7,
			outL: 0.5,
			bendL: 0.4,
		},
	],
} as const satisfies Record<string, Stroke>;

/** Legs and arms of a runner. `effort` 0 walks and 1 sprints. */
export function running(phase: number, effort: number): Pose {
	const swing = 0.4 + 0.52 * effort;
	const legs = (p: number) => ({
		step: 0.1 + 0.14 * effort + swing * sin(p),
		// The knee folds while the leg travels forwards.
		knee:
			-(0.12 + 0.2 * effort) -
			(0.6 + 0.95 * effort) * Math.max(0, cos(p + 0.35)) ** 1.3,
	});
	const [r, l] = [legs(phase), legs(phase + PI)];
	return {
		...still,
		lean: 0.08 + 0.44 * effort,
		twist: -0.18 * sin(phase),
		nod: 0.2 * effort,
		// The blade trails low behind the body.
		raise: -0.35 * effort - 0.28 * sin(phase) + 0.12,
		out: 0.34 + 0.3 * effort,
		bend: 0.35,
		wrist: -1.7 - 0.5 * effort,
		edge: 0.4 * effort,
		raiseL: 0.35 + 0.75 * sin(phase),
		outL: 0.22,
		bendL: 0.75 + 0.6 * effort,
		stepR: r.step,
		kneeR: r.knee,
		stepL: l.step,
		kneeL: l.knee,
		wide: 0.02,
	};
}

/** Lengths of the thigh and of the shin. */
const [upper, lower] = [0.43, 0.41];
const reach = (hip: number, knee: number) =>
	upper * cos(hip) + lower * cos(hip + knee);

/**
 * Bend the rig into a stance. The lower foot keeps touching the ground.
 * `speed`, 0 to 1, streams the robe, the cloak and the hair back.
 */
export function strike(
	body: WarriorRig,
	pose: Pose,
	speed: number,
	clock: number,
	seed: number,
) {
	body.reset();
	const { lean, twist, stepR, stepL, kneeR, kneeL, wide } = pose;
	const rest = upper + lower;
	const drop = rest - Math.max(reach(stepR, kneeR), reach(stepL, kneeL));
	body.move("base", 0, -drop * cos(wide));
	const pelvis = 0.4 * lean;
	body.turn("hips", -pelvis, 0.3 * twist);
	body.turn("chest", -0.6 * lean, 0.7 * twist);
	body.turn("neck", 0.75 * lean + pose.nod, -0.85 * twist);
	for (const [side, z, raise, out, swing, bend] of [
		["R", 1, pose.raise, pose.out, pose.swing, pose.bend],
		["L", -1, pose.raiseL, pose.outL, -pose.swingL, pose.bendL],
	] as const) {
		body.turn(
			`shoulder${side}`,
			raise + 0.35 * lean,
			swing,
			z * (spread - out),
		);
		body.turn(`elbow${side}`, bend);
	}
	body.turn("wristR", pose.wrist, pose.edge);
	body.turn("wristL", -0.12);
	for (const [side, z, hip, knee] of [
		["R", 1, stepR, kneeR],
		["L", -1, stepL, kneeL],
	] as const) {
		body.turn(`thigh${side}`, hip + pelvis, 0, -z * wide);
		body.turn(`knee${side}`, knee);
		// A foot that carries weight lies flat, and a lifted one points down.
		const lifted = step(rest - drop - reach(hip, knee), 0.02, 0.2);
		body.turn(
			`ankle${side}`,
			-(hip + knee) * (1 - 0.55 * lifted) - 0.35 * lifted,
		);
	}
	const flutter = (n: number, size: number) =>
		size * sin(clock * 9 + seed * 7 + n * 1.3);
	const [front, back] = [Math.max(stepR, stepL), Math.min(stepR, stepL)];
	body.turn(
		"skirtF",
		pelvis + 0.62 * Math.max(0, front) - 0.1 * speed + flutter(0, 0.03),
	);
	body.turn(
		"skirtB",
		pelvis + 0.5 * Math.min(0, back) - 0.6 * speed + flutter(1, 0.05),
	);
	body.turn("skirtR", pelvis + 0.45 * stepR - 0.25 * speed, 0, -0.12 - wide);
	body.turn("skirtL", pelvis + 0.45 * stepL - 0.25 * speed, 0, 0.12 + wide);
	body.turn("cape0", 0.9 * lean - 0.08 - 0.95 * speed + flutter(2, 0.04));
	body.turn("cape1", -0.32 * speed + flutter(3, 0.09), flutter(4, 0.05));
	body.turn("cape2", 0.1 * speed + flutter(5, 0.15), flutter(6, 0.08));
	body.turn(
		"plume",
		0.3 * lean - 0.2 * speed + flutter(7, 0.09),
		flutter(8, 0.1),
	);
}
