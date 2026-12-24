import { Color } from "three";

/** Surface patterns understood by the spirit shader. */
export const surface = {
	smooth: 0,
	scales: 1,
	feather: 2,
	fur: 3,
	metal: 4,
	eye: 5,
	horn: 6,
	hair: 7,
	scute: 8,
	cloth: 9,
	flame: 10,
	flesh: 11,
	steel: 12,
	stripes: 13,
	plates: 14,
	iris: 15,
	vein: 16,
} as const;

type Field<V> = V | ((u: number, v: number) => V);
/** Two bones and the weight of the second one. */
export type Binding = number | readonly [number, number, number];

/** How a patch of a sculpture looks and moves. `u` runs along it and `v` across it. */
export interface Brush {
	color: Field<number | Color>;
	pattern?: number;
	/** Pattern cells along and across the patch. */
	cells?: readonly [number, number];
	/** Light given off, 0 to 1 and above. */
	glow?: Field<number>;
	/** Polish from 0, matt, to 1. */
	gloss?: number;
	/** How far the patch sways in the wind, in model units. */
	sway?: Field<number>;
	bone?: Field<Binding>;
	/** Value shared by one leaf or feather, so that neighbours differ. */
	seed?: number;
}

/** Centre and vertical and lateral radii of a cross-section. */
export type Ring = readonly [
	x: number,
	y: number,
	z: number,
	height: number,
	width?: number,
];

export const read = <V extends number | Color | readonly number[]>(
	field: Field<V>,
	u: number,
	v: number,
): V => (typeof field === "function" ? field(u, v) : field);

/** Blend sRGB colours along a patch. The result is reused by the next call. */
export function ramp(...stops: readonly number[]) {
	const colors = stops.map((hex) => new Color(hex));
	const mixed = new Color();
	return (u: number) => {
		const at = Math.max(0, Math.min(1, u)) * (colors.length - 1);
		const i = Math.min(colors.length - 2, Math.floor(at));
		return mixed.copy(colors[i]).lerp(colors[i + 1], at - i);
	};
}

/** Interpolate cross-sections along a limb. Radii never drop below zero. */
export function sampleRings(rings: readonly Ring[], u: number) {
	const last = rings.length - 1;
	const x = Math.max(0, Math.min(1, u)) * last;
	const i = Math.min(last - 1, Math.floor(x));
	const t = x - i;
	const at = (n: number, k: number) => rings[n][k] ?? rings[n][3];
	// Catmull-Rom through evenly spaced rings.
	const spline = (k: number) => {
		const b = at(i, k),
			c = at(i + 1, k);
		const a = i > 0 ? at(i - 1, k) : 2 * b - c,
			d = i + 2 <= last ? at(i + 2, k) : 2 * c - b;
		return (
			b +
			0.5 *
				t *
				(c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
		);
	};
	return [
		spline(0),
		spline(1),
		spline(2),
		Math.max(0, spline(3)),
		Math.max(0, spline(4)),
	];
}

/** A pointed lock that is widest near its root. */
export const lock = (u: number) =>
	Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * u ** 0.74)) ** 0.8;

/** A tapering spike. */
export const spike = (u: number) => (1 - u) ** 0.85;

/** A feather with parallel edges and a rounded tip. */
export const plume = (u: number) =>
	Math.min(1, 0.2 + 5 * u) * Math.sqrt(Math.max(0, 1 - u ** 7));
