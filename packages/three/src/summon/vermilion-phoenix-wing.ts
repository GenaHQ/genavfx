import { Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { pair, type Sculpt } from "./sculpt";
import { plume, ramp, surface } from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);

/** Joints of the wing at +Z, in the resting pose with both wings held out flat. */
export const wing = {
	shoulder: [0.16, 0.14, 0.17],
	elbow: [0.3, 0.17, 0.88],
	wrist: [0.12, 0.17, 1.72],
	tip: [-0.12, 0.17, 2.35],
} as const;

const flight = ramp(0x40020e, 0x8c0a10, 0xcf200c, 0xf4610f, 0xffb031);
const covert = ramp(0x5e0410, 0xb5160e, 0xf2600f, 0xffc040);
const lesser = ramp(0x7a0810, 0xc9260e, 0xff8c1f);

const between = (
	a: readonly [number, number, number],
	b: readonly [number, number, number],
	u: number,
) => v(...a).lerp(v(...b), u);

interface Row {
	from: readonly [number, number, number];
	to: readonly [number, number, number];
	bone: number;
	count: number;
	/** Direction of the first and last feather: 0 points back, 1 points out along the wing. */
	fan: readonly [number, number];
	length: readonly [number, number];
	width: number;
	/** Height above the arm and distance behind it. */
	raise: number;
	behind?: number;
	color: (u: number) => ReturnType<typeof flight>;
	glow: number;
	rows?: number;
}

function row(s: Sculpt, options: Row) {
	const { from, to, bone, count, fan, length, width, raise, color } = options;
	for (let i = 0; i < count; i++) {
		const u = (i + 0.5) / count;
		const h = hash(i * 7.3 + count + raise * 90);
		const out = fan[0] + (fan[1] - fan[0]) * u + 0.05 * (h - 0.5);
		const base = between(from, to, u);
		base.y += raise;
		base.x -= options.behind ?? 0;
		s.leaf(
			{
				base,
				along: v(-Math.cos(out * 1.571), -0.02, Math.sin(out * 1.571)),
				face: v(0, Math.sign(raise) || 1, 0),
				length: (length[0] + (length[1] - length[0]) * u) * (0.94 + 0.12 * h),
				width: width * (0.92 + 0.16 * h),
				bend: -0.09 - 0.05 * h,
				curl: 0.07,
				fold: 0.2,
				outline: plume,
				rows: options.rows ?? 10,
				columns: 4,
			},
			{
				color: (x) => color(x * 0.92 + 0.08 * h),
				pattern: surface.feather,
				cells: [5, 1],
				gloss: 0.22,
				glow: (x) => options.glow * (0.06 + 0.6 * x ** 4),
				sway: (x) => 0.03 * x * x,
				bone,
				seed: h,
			},
		);
	}
}

/** Both wings: muscled arms, then flight feathers under four overlapping rows of coverts. */
export function phoenixWings(
	s: Sculpt,
	bones: (side: 1 | -1) => { upper: number; lower: number; hand: number },
) {
	const { shoulder, elbow, wrist, tip } = wing;
	pair(s, (side) => {
		const { upper, lower, hand } = bones(side);
		const skin = {
			color: ramp(0xc22a12, 0xf58322),
			pattern: surface.scales,
			cells: [16, 9] as const,
			gloss: 0.5,
			glow: 0.08,
		};
		const arm = (
			a: readonly [number, number, number],
			b: readonly [number, number, number],
			thick: number,
			thin: number,
			bone: number,
		) => {
			const m = between(a, b, 0.4);
			s.limb(
				[
					[a[0], a[1], a[2], thick * 0.8, thick],
					[m.x + 0.03, m.y, m.z, thick, thick * 1.15],
					[b[0], b[1], b[2], thin, thin * 1.2],
				],
				{ ...skin, bone },
				{ rows: 16, sides: 12, caps: [0.12, 0.12] },
			);
		};
		arm(shoulder, elbow, 0.12, 0.075, upper);
		arm(elbow, wrist, 0.085, 0.055, lower);
		arm(wrist, tip, 0.055, 0.022, hand);
		const sets: Omit<Row, "from" | "to" | "bone">[][] = [
			// Upper arm.
			[
				{
					count: 9,
					fan: [-0.06, 0.03],
					length: [0.72, 1.02],
					width: 0.1,
					raise: 0.0,
					color: flight,
					glow: 0.7,
				},
				{
					count: 11,
					fan: [-0.04, 0.05],
					length: [0.5, 0.62],
					width: 0.078,
					raise: 0.035,
					color: covert,
					glow: 0.35,
					rows: 7,
				},
			],
			// Forearm.
			[
				{
					count: 14,
					fan: [0.03, 0.2],
					length: [1.06, 1.42],
					width: 0.1,
					raise: 0.0,
					color: flight,
					glow: 0.8,
					rows: 12,
				},
				{
					count: 16,
					fan: [0.05, 0.22],
					length: [0.62, 0.74],
					width: 0.075,
					raise: 0.032,
					color: covert,
					glow: 0.4,
					rows: 7,
				},
			],
			// Hand: the long primaries open like fingers.
			[
				{
					count: 11,
					fan: [0.22, 0.93],
					length: [1.5, 1.72],
					width: 0.098,
					raise: 0.0,
					color: flight,
					glow: 1,
					rows: 14,
				},
				{
					count: 12,
					fan: [0.24, 0.92],
					length: [0.74, 0.8],
					width: 0.07,
					raise: 0.03,
					color: covert,
					glow: 0.45,
					rows: 8,
				},
			],
		];
		const segments = [
			[shoulder, elbow, upper],
			[elbow, wrist, lower],
			[wrist, tip, hand],
		] as const;
		for (const [k, [from, to, bone]] of segments.entries()) {
			for (const set of sets[k]) {
				row(s, { from, to, bone, ...set });
				// Shorter feathers line the underside.
				if (set.raise > 0)
					row(s, { from, to, bone, ...set, raise: -set.raise, glow: 0.25 });
			}
			for (const layer of [0, 1, 2])
				for (const face of [1, -1])
					row(s, {
						from,
						to,
						bone,
						count: 14 - layer,
						fan: [0.02 + 0.09 * k, k === 2 ? 0.86 : 0.1 + 0.1 * k],
						length: [0.36 - layer * 0.07, 0.38 - layer * 0.075],
						width: 0.056,
						raise: face * ([0.105, 0.072, 0.045][k] + layer * 0.014),
						behind: -0.045 * layer,
						color: lesser,
						glow: 0.12,
						rows: 5,
					});
		}
	});
}
