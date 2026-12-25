import { Vector3 } from "three";
import { Sculpt } from "./sculpt";
import { type Brush, ramp, surface } from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
/** From the shade at the root to the steel of the point. */
export const jade = ramp(0x073321, 0x0e6a3a, 0x1f9a58, 0x3cc47c, 0xc4f2de);

/** One blade of grass along +X, curved like a sickle, one unit long. */
export function grassShape() {
	const s = new Sculpt();
	const half = (u: number) =>
		0.042 * Math.min(1, 0.3 + u * 3.2) * (1 - u ** 2.6);
	const metal: Brush = {
		color: (u, w) => jade(0.34 + 0.4 * u + 0.36 * w ** 3),
		pattern: surface.steel,
		gloss: 0.9,
		glow: (u, w) => 0.12 + 0.3 * u + 0.5 * w ** 5,
	};
	for (const [y, z] of [
		[1, 1],
		[1, -1],
		[-1, 1],
		[-1, -1],
	])
		s.patch(
			11,
			2,
			(u, w, out) =>
				out.set(
					u,
					0.13 * (u * u - u * 0.55) +
						y * 0.007 * (1 - w) +
						0.02 * w * half(u) * 20,
					z * w * half(u),
				),
			metal,
		);
	return s.build();
}

/** Half of an eight-pointed star of crystal. The cut across it glows. */
export function severedStar() {
	const s = new Sculpt();
	for (let k = 0; k < 5; k++) {
		const a = (k / 4) * Math.PI;
		const long = k % 2 ? 0.5 : 1;
		for (const face of [1, -1])
			s.leaf(
				{
					base: v(0, 0, 0),
					along: v(Math.cos(a), Math.sin(a) + 0.02, 0),
					face: v(0, 0, face),
					length: long,
					width: 0.1 * long ** 0.4,
					fold: 0.9,
					outline: (u) => (1 - u) * Math.min(1, 0.35 + 3 * u),
					rows: 5,
					columns: 2,
				},
				{
					color: ramp(0xffffff, 0xc9ffe4, 0xeafff6),
					pattern: surface.steel,
					gloss: 1,
					glow: (u) => 0.55 + 0.5 * u,
					seed: k / 5,
				},
			);
	}
	s.blob(
		v(0, 0.02, 0),
		v(0.2, 0.05, 0.12),
		{ color: 0x9dffc8, glow: 1.4 },
		6,
		10,
	);
	return s.build();
}
