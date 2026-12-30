import { cos, fract, PI, sin } from "../ultimate-palette";
import type { Joint } from "../summon/figure";
import { pair, type Sculpt } from "../summon/sculpt";
import type { Brush, Ring } from "../summon/sculpt-brush";

/** Where the legs of a scorpion or a spider start and end, from the first pair to the last. */
export interface LegPlan {
	hip: (i: number) => readonly [number, number, number];
	knee: (i: number) => readonly [number, number, number];
	foot: (i: number) => readonly [number, number, number];
	thick: number;
}
type LegName =
	`hip${"R" | "L"}${0 | 1 | 2 | 3}` | `knee${"R" | "L"}${0 | 1 | 2 | 3}`;
const pairs = [0, 1, 2, 3] as const;

/** Joints of eight legs that hang from the joint `body`. */
export function legJoints(plan: LegPlan, parent = "body") {
	const out = {} as Record<LegName, Joint>;
	for (const i of pairs)
		for (const [n, z] of [
			["R", 1],
			["L", -1],
		] as const) {
			const [hx, hy, hz] = plan.hip(i),
				[kx, ky, kz] = plan.knee(i);
			out[`hip${n}${i}`] = { parent, at: [hx, hy, hz * z] };
			out[`knee${n}${i}`] = { parent: `hip${n}${i}`, at: [kx, ky, kz * z] };
		}
	return out;
}

/** Sculpt the legs. `brush` gets the place along a leg, 0 at the hip and 1 at the claw. */
export function legShapes(
	s: Sculpt,
	plan: LegPlan,
	index: Record<LegName, number>,
	brush: Omit<Brush, "bone">,
) {
	pair(s, (side) => {
		const n = side > 0 ? "R" : "L";
		for (const i of pairs) {
			const [hx, hy, hz] = plan.hip(i),
				[kx, ky, kz] = plan.knee(i),
				[fx, fy, fz] = plan.foot(i),
				r = plan.thick;
			const upper: Ring[] = [
				[hx, hy, hz, r * 1.1],
				[(hx + kx) / 2, (hy + ky) / 2 + 0.3 * r, (hz + kz) / 2, r * 1.25],
				[kx, ky, kz, r * 0.75],
			];
			const lower: Ring[] = [
				[kx, ky, kz, r * 0.9],
				[
					kx + (fx - kx) * 0.4,
					ky + (fy - ky) * 0.32,
					kz + (fz - kz) * 0.45,
					r * 0.95,
				],
				[
					kx + (fx - kx) * 0.8,
					ky + (fy - ky) * 0.72,
					kz + (fz - kz) * 0.82,
					r * 0.5,
				],
				[fx, fy, fz, r * 0.08],
			];
			s.limb(
				upper,
				{ ...brush, bone: index[`hip${n}${i}`] },
				{ rows: 12, sides: 10, caps: [0.1, 0.12] },
			);
			s.limb(
				lower,
				{ ...brush, bone: index[`knee${n}${i}`] },
				{ rows: 18, sides: 10, caps: [0.08, 0.02] },
			);
		}
	});
}

interface Walker {
	turn(name: LegName, pitch: number, yaw?: number, roll?: number): void;
}
/** Alternating steps: four legs carry while the other four swing forward. `beat` counts steps. */
export function scuttle(body: Walker, beat: number, reach: number) {
	for (const i of pairs)
		for (const n of ["R", "L"] as const) {
			const phase = fract(
					beat + ((i + (n === "R" ? 0 : 1)) % 2) * 0.5 + i * 0.06,
				),
				side = n === "R" ? 1 : -1;
			const swing = phase < 0.5 ? cos(phase * 2 * PI) : cos(phase * 2 * PI),
				lift = phase > 0.5 ? sin((phase - 0.5) * 2 * PI) : 0;
			body.turn(
				`hip${n}${i}`,
				0,
				side * 0.42 * reach * swing,
				-side * 0.35 * reach * lift,
			);
			body.turn(`knee${n}${i}`, 0, 0, side * 0.3 * reach * lift);
		}
}
