import { fract, PI, sin, step } from "../ultimate-palette";
import { fore, hind, type SuanniRig, spine } from "./thunder-suanni-body";

type Point = readonly [number, number];
const { atan2, hypot, acos, cos } = Math;
const flat = ([x, y]: readonly number[]): Point => [x, y];
const less = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const far = ([x, y]: Point) => hypot(x, y);
const way = ([x, y]: Point) => atan2(y, x);
/** `from` plus `arm` turned by `angle`. */
const swing = (from: Point, arm: Point, angle: number): Point => {
	const [c, s] = [cos(angle), sin(angle)];
	return [from[0] + c * arm[0] - s * arm[1], from[1] + s * arm[0] + c * arm[1]];
};

/** Where a paw goes: its way from the resting place, and how far the heel lifts and hangs. */
export interface Step {
	x: number;
	y: number;
	heel: number;
}
export interface Trunk {
	/** Way of the hips from their resting place. */
	x: number;
	y: number;
	/** Bends of the back. A positive angle lifts the front. */
	hips: number;
	loin: number;
	chest: number;
}

function limb(root: Point, joint: Point, ankle: Point, sole: Point) {
	const upper = less(joint, root),
		lower = less(ankle, joint);
	return {
		sole,
		shin: less(ankle, sole),
		long: far(upper),
		short: far(lower),
		upper: way(upper),
		lower: way(lower),
	};
}
const front = limb(
		flat(fore.shoulder),
		flat(fore.elbow),
		flat(fore.wrist),
		flat(fore.paw),
	),
	rear = limb(
		flat(hind.hip),
		flat(hind.knee),
		flat(hind.hock),
		flat(hind.foot),
	);

/** Turns of the two long bones that bring the ankle of `leg` to where its paw needs it. */
function reach(leg: typeof front, root: Point, goal: Step, bend: 1 | -1) {
	const sole: Point = [leg.sole[0] + goal.x, leg.sole[1] + goal.y];
	const ankle = swing(sole, leg.shin, goal.heel);
	const line = less(ankle, root);
	const d = Math.max(
		Math.abs(leg.long - leg.short) + 0.01,
		Math.min(leg.long + leg.short - 0.004, far(line)),
	);
	const open = acos(
		(leg.long ** 2 + d * d - leg.short ** 2) / (2 * leg.long * d),
	);
	const upper = way(line) + bend * open;
	const knee = swing(root, [leg.long, 0], upper);
	const tip = swing(root, [d, 0], way(line));
	return {
		upper: wrap(upper - leg.upper),
		lower: wrap(way(less(tip, knee)) - leg.lower),
	};
}
const wrap = (a: number) => a - 2 * PI * Math.round(a / (2 * PI));

/** Bend the back, then bend every leg so that its paw meets its own step. */
export function stride(
	beast: SuanniRig,
	trunk: Trunk,
	steps: Record<"foreR" | "foreL" | "hindR" | "hindL", Step>,
) {
	beast.move("hips", trunk.x, trunk.y);
	beast.turn("hips", trunk.hips);
	beast.turn("loin", trunk.loin);
	beast.turn("chest", trunk.chest);
	const [hips, loin, chest] = [spine.hips, spine.loin, spine.chest].map(flat);
	const croup: Point = [hips[0] + trunk.x, hips[1] + trunk.y];
	const lumbar = trunk.hips + trunk.loin,
		breast = lumbar + trunk.chest;
	const waist = swing(croup, less(loin, hips), trunk.hips);
	const ribs = swing(waist, less(chest, loin), lumbar);
	const shoulder = swing(ribs, less(flat(fore.shoulder), chest), breast);
	const haunch = swing(croup, less(flat(hind.hip), hips), trunk.hips);
	for (const side of ["R", "L"] as const) {
		const f = steps[`fore${side}`],
			h = steps[`hind${side}`];
		const arm = reach(front, shoulder, f, -1);
		beast.turn(`shoulder${side}`, arm.upper - breast);
		beast.turn(`elbow${side}`, arm.lower - arm.upper);
		beast.turn(`wrist${side}`, f.heel - arm.lower);
		const leg = reach(rear, haunch, h, 1);
		beast.turn(`hip${side}`, leg.upper - trunk.hips);
		beast.turn(`knee${side}`, leg.lower - leg.upper);
		beast.turn(`hock${side}`, h.heel - leg.lower);
	}
	return breast;
}

/** Share of a stride that a paw spends on the ground. */
const hold = 0.36;
/** Body lengths covered by one bound. */
export const bound = 2.3;
/**
 * One paw of a gallop. On the ground it stays where it fell while the body passes over it, so
 * `phase` has to follow the distance covered. In the air it folds and swings to the front.
 */
export function gallop(phase: number, delay: number, lift: number): Step {
	const p = fract(phase - delay);
	const half = (bound * hold) / 2;
	if (p < hold) {
		const u = p / hold;
		return { x: half * (1 - 2 * u), y: 0, heel: -0.55 * step(u, 0.6, 1) };
	}
	const u = (p - hold) / (1 - hold);
	return {
		x: half * (2 * step(u, 0.08, 0.92) - 1),
		y: lift * sin(PI * u) ** 0.8,
		heel: -0.55 * (1 - u) - 1.05 * sin(PI * u),
	};
}

export const blend = (a: Step, b: Step, u: number): Step => ({
	x: a.x + (b.x - a.x) * u,
	y: a.y + (b.y - a.y) * u,
	heel: a.heel + (b.heel - a.heel) * u,
});
