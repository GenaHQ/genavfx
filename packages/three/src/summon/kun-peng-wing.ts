import { Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { pair, type Sculpt } from "./sculpt";
import { plume, ramp, surface } from "./sculpt-brush";

type Point = readonly [number, number, number];
const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);

/** Joints of the wing at +Z with both wings held out. The forearm leads, as on an eagle. */
export const span = {
	shoulder: [0.2, 0.17, 0.2],
	elbow: [0.4, 0.21, 1.02],
	wrist: [0.6, 0.22, 2.02],
	tip: [0.42, 0.22, 2.62],
} as const;

/** The wing at +Z holds the sea and the night, the wing at -Z holds the sun. */
const sea = {
	flight: ramp(0x010512, 0x04163f, 0x083c86, 0x1a7ecb, 0x9be4ff),
	covert: ramp(0x03113a, 0x0a4c98, 0x2b9fe0, 0xb6ecff),
	lesser: ramp(0x04153c, 0x0d478c, 0x48aee4),
	skin: ramp(0x103c80, 0x2b80c8),
};
const sun: typeof sea = {
	flight: ramp(0x1e0901, 0x5e2803, 0xa85c08, 0xeda01e, 0xffe08a),
	covert: ramp(0x4e1f03, 0xb0650a, 0xf0ac28, 0xffe9a4),
	lesser: ramp(0x5f2a04, 0xc27a10, 0xffc94e),
	skin: ramp(0x8a4c0a, 0xd9961f),
};
export const plumageOf = (side: number) => (side > 0 ? sea : sun);

interface Row {
	from: Point;
	to: Point;
	bone: number;
	count: number;
	/** Direction of the first and last feather: 0 points back, 1 points out along the wing. */
	fan: readonly [number, number];
	length: readonly [number, number];
	width: number;
	/** Height above the arm and distance behind it. */
	raise: number;
	behind?: number;
	color: (u: number) => ReturnType<typeof sea.flight>;
	glow: number;
	rows?: number;
	columns?: number;
	/** Bends the outer feathers upwards like open fingers. */
	lift?: number;
}

function row(s: Sculpt, o: Row) {
	for (let i = 0; i < o.count; i++) {
		const u = (i + 0.5) / o.count;
		const h = hash(i * 5.9 + o.count + o.raise * 70);
		const out = o.fan[0] + (o.fan[1] - o.fan[0]) * u + 0.035 * (h - 0.5);
		const base = v(...o.from).lerp(v(...o.to), u);
		base.y += o.raise;
		base.x -= o.behind ?? 0;
		s.leaf(
			{
				base,
				along: v(-Math.cos(out * 1.571), -0.015, Math.sin(out * 1.571)),
				face: v(0, Math.sign(o.raise) || 1, 0),
				length:
					(o.length[0] + (o.length[1] - o.length[0]) * u) * (0.96 + 0.08 * h),
				width: o.width * (0.94 + 0.12 * h),
				bend: (o.lift ?? 0) * u - 0.07 - 0.04 * h,
				curl: 0.05,
				fold: 0.22,
				outline: plume,
				rows: o.rows ?? 10,
				columns: o.columns ?? 4,
			},
			{
				color: (x) => o.color(x * 0.93 + 0.07 * h),
				pattern: surface.feather,
				cells: [5, 1],
				gloss: 0.34,
				glow: (x) => o.glow * (0.05 + 0.5 * x ** 5),
				sway: (x) => 0.022 * x * x,
				bone: o.bone,
				seed: h,
			},
		);
	}
}

/** Broad wings: seven splayed fingers, deep secondaries and five rows of coverts. */
export function rocWings(
	s: Sculpt,
	bones: (side: 1 | -1) => { upper: number; lower: number; hand: number },
) {
	const { shoulder, elbow, wrist, tip } = span;
	pair(s, (side) => {
		const { upper, lower, hand } = bones(side);
		const { flight, covert, lesser, skin } = plumageOf(side);

		for (const [a, b, thick, thin, bone] of [
			[shoulder, elbow, 0.155, 0.1, upper],
			[elbow, wrist, 0.115, 0.075, lower],
			[wrist, tip, 0.075, 0.03, hand],
		] as const) {
			const m = v(a[0], a[1], a[2]).lerp(v(b[0], b[1], b[2]), 0.4);
			s.limb(
				[
					[a[0], a[1], a[2], thick * 0.8, thick],
					[m.x + 0.03, m.y, m.z, thick, thick * 1.15],
					[b[0], b[1], b[2], thin, thin * 1.2],
				],
				{
					color: skin,
					pattern: surface.scales,
					cells: [14, 9],
					gloss: 0.5,
					bone,
				},
				{ rows: 14, sides: 12, caps: [0.12, 0.12] },
			);
		}
		const arms = [
			{ from: shoulder, to: elbow, bone: upper },
			{ from: elbow, to: wrist, bone: lower },
			{ from: wrist, to: tip, bone: hand },
		] as const;
		const long: Omit<Row, "from" | "to" | "bone" | "color">[] = [
			{
				count: 9,
				fan: [-0.05, 0.02],
				length: [1.15, 1.5],
				width: 0.13,
				raise: 0,
				glow: 0.6,
			},
			{
				count: 11,
				fan: [0.02, 0.12],
				length: [1.55, 1.72],
				width: 0.128,
				raise: 0,
				glow: 0.7,
				rows: 12,
			},
			// The gaps between the outer primaries give a roc its fingered outline.
			{
				count: 8,
				fan: [0.2, 1.02],
				length: [1.9, 1.72],
				width: 0.135,
				raise: 0,
				glow: 1,
				rows: 16,
				columns: 6,
				lift: 0.16,
			},
		];
		const cover: typeof long = [
			{
				count: 11,
				fan: [-0.04, 0.03],
				length: [0.78, 0.94],
				width: 0.1,
				raise: 0.04,
				glow: 0.32,
				rows: 8,
			},
			{
				count: 14,
				fan: [0.03, 0.14],
				length: [0.96, 1.02],
				width: 0.098,
				raise: 0.038,
				glow: 0.36,
				rows: 8,
			},
			{
				count: 11,
				fan: [0.2, 0.98],
				length: [1.0, 0.86],
				width: 0.085,
				raise: 0.034,
				glow: 0.4,
				rows: 8,
				lift: 0.05,
			},
		];
		for (const [k, arm] of arms.entries()) {
			row(s, { ...arm, ...long[k], color: flight });
			for (const face of [1, -1])
				row(s, {
					...arm,
					...cover[k],
					raise: face * cover[k].raise,
					color: covert,
				});
			for (const layer of [0, 1, 2, 3])
				for (const face of [1, -1])
					row(s, {
						...arm,
						count: 13 - layer,
						fan: [0.02 + 0.07 * k, k === 2 ? 0.92 : 0.08 + 0.07 * k],
						length: [0.54 - layer * 0.09, 0.55 - layer * 0.09],
						width: 0.07 - 0.004 * layer,
						raise: face * ([0.13, 0.094, 0.062][k] + layer * 0.015),
						behind: -0.055 * layer,
						color: (u) => lesser(u * (1 - 0.13 * layer)),
						glow: 0.14,
						rows: 5,
						columns: 2,
					});
		}
		// Small feathers wrap the leading edge.
		for (const [k, { from, to, bone }] of arms.entries())
			for (let i = 0; i < 44; i++) {
				const u = (Math.floor(i / 2) + 0.5) / 22;
				const face = i % 2 ? 1 : -1;
				const [x, y, z] = [0, 1, 2].map((n) => from[n] + (to[n] - from[n]) * u);
				s.leaf(
					{
						base: v(x + [0.17, 0.13, 0.08][k], y - 0.03 * face, z),
						along: v(0.05, face, 0.32),
						face: v(1, 0.1 * face, 0),
						length: 0.25 - 0.03 * k,
						width: 0.06,
						bend: -0.8,
						outline: plume,
						rows: 6,
					},
					{
						color: (w) => lesser(0.05 + 0.75 * w),
						pattern: surface.feather,
						glow: (w) => 0.03 + 0.3 * w ** 4,
						gloss: 0.4,
						bone,
						seed: hash(i),
					},
				);
			}
	});
}
