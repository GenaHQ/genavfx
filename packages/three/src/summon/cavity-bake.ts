/** Cells of the finest grid. The size of a cell follows from the size of the shape. */
const budget = 1_600_000;
/** One coarse cell covers this many fine ones along an axis. */
const coarse = 3;
/** Free fine cells round the shape, so that no ray leaves the grid. */
const margin = 21;
/** Distances along a ray in fine cells. The first ones look at the fine grid. */
const stops = new Float64Array([1.8, 2.8, 4.2, 7.5, 12, 18]);
const close = 3;
/** Light that a hit at each distance takes away. */
const losses = stops.map((distance) => 1 - (distance / 22) ** 0.6);
/** Seven directions of a hemisphere: one straight up and six leaning outwards. */
const rays = 7;
const lean = Array.from({ length: rays }, (_, i) =>
	i === 0 ? 0 : i % 2 ? 0.62 : 0.86,
);
const turn = (i: number) => (i * Math.PI) / 3 + 0.3;
const across = new Float64Array(lean.map((l, i) => l * Math.cos(turn(i)))),
	aside = new Float64Array(lean.map((l, i) => l * Math.sin(turn(i)))),
	upward = new Float64Array(lean.map((l) => Math.sqrt(1 - l * l)));

/** Mark every cell that a triangle passes through. */
function occupy(
	position: Float32Array,
	index: ArrayLike<number>,
	mark: (x: number, y: number, z: number) => void,
	cell: number,
) {
	for (let f = 0; f < index.length; f += 3) {
		const i = 3 * index[f],
			j = 3 * index[f + 1],
			k = 3 * index[f + 2];
		const ax = position[i],
			ay = position[i + 1],
			az = position[i + 2];
		const bx = position[j] - ax,
			by = position[j + 1] - ay,
			bz = position[j + 2] - az;
		const cx = position[k] - ax,
			cy = position[k + 1] - ay,
			cz = position[k + 2] - az;
		const long = Math.sqrt(
			Math.max(bx * bx + by * by + bz * bz, cx * cx + cy * cy + cz * cz),
		);
		const n = Math.max(1, Math.ceil(long / (0.8 * cell)));
		for (let s = 0; s <= n; s++)
			for (let t = 0; t <= n - s; t++) {
				const u = s / n,
					v = t / n;
				mark(ax + u * bx + v * cx, ay + u * by + v * cy, az + u * bz + v * cz);
			}
	}
}

/**
 * How open every vertex is to the light around it, on its front and on its back:
 * 1 in the open and near 0 in a deep fold. Measured once, in the resting shape.
 */
export function cavities(
	position: Float32Array,
	normal: Float32Array,
	index: ArrayLike<number>,
): Float32Array {
	const low = [Infinity, Infinity, Infinity],
		high = [-Infinity, -Infinity, -Infinity];
	for (let i = 0; i < position.length; i++) {
		const k = i % 3;
		if (position[i] < low[k]) low[k] = position[i];
		if (position[i] > high[k]) high[k] = position[i];
	}
	const spans = low.map((from, k) => Math.max(1e-3, high[k] - from));
	const cell = Math.cbrt((spans[0] * spans[1] * spans[2]) / budget) || 0.01;
	const scale = 1 / cell;
	const size = (span: number) => Math.ceil(span * scale) + 1 + 2 * margin;
	const nx = size(spans[0]),
		ny = size(spans[1]),
		nz = size(spans[2]);
	const mx = Math.ceil(nx / coarse),
		my = Math.ceil(ny / coarse),
		mz = Math.ceil(nz / coarse);
	const x0 = low[0] - margin * cell,
		y0 = low[1] - margin * cell,
		z0 = low[2] - margin * cell;
	const fine = new Uint8Array(nx * ny * nz),
		wide = new Uint8Array(mx * my * mz);
	occupy(
		position,
		index,
		(x, y, z) => {
			const i = ((x - x0) * scale) | 0,
				j = ((y - y0) * scale) | 0,
				k = ((z - z0) * scale) | 0;
			fine[(k * ny + j) * nx + i] = 1;
			wide[
				(((k / coarse) | 0) * my + ((j / coarse) | 0)) * mx + ((i / coarse) | 0)
			] = 1;
		},
		cell,
	);
	const open = new Float32Array((position.length / 3) * 2);
	const third = 1 / coarse;
	for (let v = 0, o = 0; v < position.length; v += 3) {
		const x = (position[v] - x0) * scale,
			y = (position[v + 1] - y0) * scale,
			z = (position[v + 2] - z0) * scale;
		const a = normal[v],
			b = normal[v + 1],
			c = normal[v + 2];
		// Two directions across the normal.
		const steep = b > 0.9 || b < -0.9;
		let tx = steep ? 0 : -c,
			ty = steep ? c : 0,
			tz = steep ? -b : a;
		const long = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1);
		tx *= long;
		ty *= long;
		tz *= long;
		const sx = b * tz - c * ty,
			sy = c * tx - a * tz,
			sz = a * ty - b * tx;
		for (let face = 1; face >= -1; face -= 2) {
			let lost = 0;
			for (let ray = 0; ray < rays; ray++) {
				const p = across[ray],
					q = aside[ray],
					r = upward[ray] * face;
				const dx = p * tx + q * sx + r * a,
					dy = p * ty + q * sy + r * b,
					dz = p * tz + q * sz + r * c;
				// The first hit ends a ray.
				for (let stop = 0; stop < stops.length; stop++) {
					const d = stops[stop];
					const i = x + d * dx,
						j = y + d * dy,
						k = z + d * dz;
					const hit =
						stop < close
							? fine[((k | 0) * ny + (j | 0)) * nx + (i | 0)]
							: wide[
									(((k * third) | 0) * my + ((j * third) | 0)) * mx +
										((i * third) | 0)
								];
					if (hit) {
						lost += losses[stop];
						break;
					}
				}
			}
			open[o++] = 1 - lost / rays;
		}
	}
	return open;
}
