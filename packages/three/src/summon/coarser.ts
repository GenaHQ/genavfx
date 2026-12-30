import { BufferAttribute, BufferGeometry } from "three";

/** Shapes with fewer triangles than this stay as they are. */
const enough = 80;

/** Sets that grow together. */
function sets(count: number) {
	const up = Uint32Array.from({ length: count }, (_, i) => i);
	const find = (i: number) => {
		while (up[i] !== i) {
			up[i] = up[up[i]];
			i = up[i];
		}
		return i;
	};
	return {
		find,
		join(a: number, b: number) {
			up[find(a)] = find(b);
		},
	};
}

/** Numbers names in the order in which they appear. */
function numbering() {
	const seen = new Map<number | string, number>();
	return {
		of(name: number | string) {
			let id = seen.get(name);
			if (id === undefined) {
				id = seen.size;
				seen.set(name, id);
			}
			return id;
		},
		get size() {
			return seen.size;
		},
	};
}

/** Squared distances to the planes of the triangles around each vertex, as ten sums per vertex. */
function errors(at: ArrayLike<number>, index: ArrayLike<number>) {
	const sums = new Float64Array((at.length / 3) * 10);
	for (let i = 0; i < index.length; i += 3) {
		const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
		const ux = at[b] - at[a],
			uy = at[b + 1] - at[a + 1],
			uz = at[b + 2] - at[a + 2];
		const vx = at[c] - at[a],
			vy = at[c + 1] - at[a + 1],
			vz = at[c + 2] - at[a + 2];
		let x = uy * vz - uz * vy,
			y = uz * vx - ux * vz,
			z = ux * vy - uy * vx;
		const area = Math.hypot(x, y, z);
		if (area < 1e-12) continue;
		x /= area;
		y /= area;
		z /= area;
		const d = -(x * at[a] + y * at[a + 1] + z * at[a + 2]);
		const plane = [
			x * x,
			x * y,
			x * z,
			x * d,
			y * y,
			y * z,
			y * d,
			z * z,
			z * d,
			d * d,
		];
		for (let k = 0; k < 3; k++)
			for (let j = 0; j < 10; j++)
				sums[index[i + k] * 10 + j] += plane[j] * area;
	}
	return sums;
}

/**
 * The same sculpture with about `share` of its triangles. Vertices that lie close together and face the same way
 * become one of them, the one that keeps the outline best. Every vertex that is left is a vertex of the original,
 * so bones, paint and patterns stay right. Parts with a seam stay closed.
 */
export function coarser(
	geometry: BufferGeometry,
	share: number,
): BufferGeometry {
	const index = geometry.index?.array;
	if (!index || index.length / 3 <= enough || share >= 1) return geometry;
	const at = geometry.attributes.position.array,
		face = geometry.attributes.normal.array,
		uv = geometry.attributes.uv.array,
		count = at.length / 3,
		aim = Math.max(enough, (index.length / 3) * share);

	// Vertices in the same place belong together, whatever their paint says.
	const places = numbering();
	const place = Uint32Array.from({ length: count }, (_, i) =>
		places.of([0, 1, 2].map((k) => Math.round(at[i * 3 + k] * 1e5)).join()),
	);
	// Patches with a pattern of their own are never mixed, and neither are the two ends of a pattern that runs round.
	const patches = sets(count);
	for (let i = 0; i < index.length; i += 3) {
		patches.join(index[i], index[i + 1]);
		patches.join(index[i], index[i + 2]);
	}
	const range = new Map<number, number[]>();
	for (let i = 0; i < count; i++) {
		const patch = patches.find(i),
			u = uv[i * 2],
			w = uv[i * 2 + 1],
			box = range.get(patch);
		if (!box) range.set(patch, [u, u, w, w]);
		else {
			box[0] = Math.min(box[0], u);
			box[1] = Math.max(box[1], u);
			box[2] = Math.min(box[2], w);
			box[3] = Math.max(box[3], w);
		}
	}
	const names = numbering();
	const region = Uint32Array.from({ length: count }, (_, i) => {
		const patch = patches.find(i),
			[u0, u1, w0, w1] = range.get(patch) as number[];
		const half =
			(uv[i * 2] > (u0 + u1) / 2 ? 1 : 0) +
			(uv[i * 2 + 1] > (w0 + w1) / 2 ? 2 : 0);
		return names.of(patch * 4 + half);
	});
	// The side of a cube that a vertex looks to: the two faces of a thin leaf stay apart.
	const side = Uint8Array.from({ length: count }, (_, i) => {
		const n = [face[i * 3], face[i * 3 + 1], face[i * 3 + 2]],
			size = n.map(Math.abs),
			most = size.indexOf(Math.max(...size));
		return most * 2 + (n[most] < 0 ? 1 : 0);
	});
	let low = [Infinity, Infinity, Infinity],
		high = [-Infinity, -Infinity, -Infinity];
	for (let i = 0; i < at.length; i += 3) {
		low = low.map((value, k) => Math.min(value, at[i + k]));
		high = high.map((value, k) => Math.max(value, at[i + k]));
	}
	const reach = Math.max(...high.map((value, k) => value - low[k]));

	/** Puts vertices together in cells of this size, and counts the triangles that are left. */
	const group = (cell: number) => {
		const cells = numbering();
		const loose = Uint32Array.from({ length: count }, (_, i) => {
			const [x, y, z] = [0, 1, 2].map((k) =>
				Math.floor((at[i * 3 + k] - low[k]) / cell),
			);
			return cells.of(((x * 2048 + y) * 2048 + z) * 6 + side[i]);
		});
		const joined = sets(cells.size),
			first = new Int32Array(places.size).fill(-1);
		for (let i = 0; i < count; i++) {
			if (first[place[i]] < 0) first[place[i]] = loose[i];
			else joined.join(first[place[i]], loose[i]);
		}
		const cluster = loose.map(joined.find);
		let left = 0;
		for (let i = 0; i < index.length; i += 3) {
			const [a, b, c] = [
				cluster[index[i]],
				cluster[index[i + 1]],
				cluster[index[i + 2]],
			];
			if (a !== b && b !== c && a !== c) left++;
		}
		return { cluster, clusters: cells.size, left };
	};
	// Triangles grow scarce with the square of the size of a cell, so a few steps are enough.
	let cell = reach * Math.sqrt(3 / aim),
		found = group(cell);
	for (let i = 0; i < 5; i++) {
		const off = found.left / aim;
		if (off < 1.05 && off > 0.8) break;
		cell *= Math.min(2.5, Math.max(0.4, Math.sqrt(Math.max(off, 0.05))));
		found = group(cell);
	}
	const { cluster, clusters } = found;

	// Of every group the vertex stays that lies closest to all planes that meet in the group.
	const own = errors(at, index),
		sums = new Float64Array(clusters * 10);
	for (let i = 0; i < count; i++)
		for (let j = 0; j < 10; j++) sums[cluster[i] * 10 + j] += own[i * 10 + j];
	const cost = (i: number) => {
		const [x, y, z] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]],
			q = cluster[i] * 10;
		return (
			sums[q] * x * x +
			2 * sums[q + 1] * x * y +
			2 * sums[q + 2] * x * z +
			2 * sums[q + 3] * x +
			sums[q + 4] * y * y +
			2 * sums[q + 5] * y * z +
			2 * sums[q + 6] * y +
			sums[q + 7] * z * z +
			2 * sums[q + 8] * z +
			sums[q + 9]
		);
	};
	const costs = Float64Array.from({ length: count }, (_, i) => cost(i)),
		best = new Int32Array(clusters).fill(-1);
	const corners = numbering(),
		corner = new Uint32Array(count),
		kept: number[] = [];
	for (let i = 0; i < count; i++) {
		const c = cluster[i];
		if (best[c] < 0 || costs[i] < costs[best[c]]) best[c] = i;
		const id = corners.of(c * names.size + region[i]);
		corner[i] = id;
		if (kept[id] === undefined || costs[i] < costs[kept[id]]) kept[id] = i;
	}
	const faces: number[] = [];
	for (let i = 0; i < index.length; i += 3) {
		const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
		if (
			cluster[a] !== cluster[b] &&
			cluster[b] !== cluster[c] &&
			cluster[a] !== cluster[c]
		)
			faces.push(corner[a], corner[b], corner[c]);
	}
	const out = new BufferGeometry();
	for (const [name, attribute] of Object.entries(geometry.attributes)) {
		const { array, itemSize } = attribute as BufferAttribute,
			rows = new Float32Array(kept.length * itemSize);
		for (const [id, i] of kept.entries()) {
			// Around a seam everybody stands in the same place.
			const from = name === "position" ? best[cluster[i]] : i;
			for (let k = 0; k < itemSize; k++)
				rows[id * itemSize + k] = array[from * itemSize + k];
		}
		out.setAttribute(name, new BufferAttribute(rows, itemSize));
	}
	out.setIndex(faces);
	return out;
}
