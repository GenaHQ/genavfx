import { Vector3 } from "three";
import type { Binding } from "./sculpt-brush";

type Point = readonly [x: number, y: number, z: number];
/** A place and the radius there. */
type Ball = readonly [x: number, y: number, z: number, radius: number];

interface Flesh {
	/** Width of the soft seam to the muscles before it. */
	blend?: number;
	/** Take this shape away instead of adding it. */
	carve?: boolean;
	bone: Binding | ((p: Vector3) => Binding);
	/** Stripe number, which follows the length of the limb. */
	lane?: (p: Vector3) => number;
	/** Direction of the fur, from the root of a hair to its tip. */
	comb?: Point;
	/** Length of the fur. */
	fur?: number;
}
/** A rounded cone between two balls. `wide` stretches it sideways. */
export interface Limb extends Flesh {
	from: Ball;
	to: Ball;
	wide?: number;
}
/** An ellipsoid. `pitch` raises its front. */
export interface Bulk extends Flesh {
	at: Point;
	radii: Point;
	pitch?: number;
}
export type Muscle = Limb | Bulk;

/** One vertex of the finished body and what the muscles around it say about it. */
export interface Flank {
	position: Vector3;
	normal: Vector3;
	bone: Binding;
	lane: number;
	comb: Vector3;
	fur: number;
	/** True inside a carved hollow. */
	hollow: boolean;
}
export interface MuscleMesh {
	flanks: Flank[];
	faces: number[];
}

/** A muscle with its distance function, which only handles plain numbers for speed. */
interface Tissue {
	muscle: Muscle;
	carve: boolean;
	blend: number;
	comb?: Vector3;
	/** Distance from a point, exact enough near the surface. */
	reach: (x: number, y: number, z: number) => number;
}

function limb({ from, to, wide = 1 }: Limb) {
	const [ax, ay, az, ar] = from;
	const ux = to[0] - ax,
		uy = to[1] - ay,
		uz = to[2] - az,
		grow = to[3] - ar;
	const scale = 1 / (ux * ux + uy * uy + uz * uz || 1);
	return (x: number, y: number, z: number) => {
		const px = x - ax,
			py = y - ay,
			pz = z - az;
		let t = (px * ux + py * uy + pz * uz) * scale;
		t = Math.max(0, Math.min(1, t));
		const dx = px - t * ux,
			dy = py - t * uy,
			dz = (pz - t * uz) / wide;
		return Math.sqrt(dx * dx + dy * dy + dz * dz) - ar - grow * t;
	};
}

function bulk({ at, radii, pitch = 0 }: Bulk) {
	const [ax, ay, az] = at;
	const c = Math.cos(pitch),
		s = Math.sin(pitch);
	const ix = 1 / radii[0],
		iy = 1 / radii[1],
		iz = 1 / radii[2];
	const depth = -Math.min(...radii);
	return (x: number, y: number, z: number) => {
		const dx = x - ax,
			dy = y - ay;
		const px = (c * dx + s * dy) * ix,
			py = (c * dy - s * dx) * iy,
			pz = (z - az) * iz;
		const k0 = Math.sqrt(px * px + py * py + pz * pz);
		const qx = px * ix,
			qy = py * iy,
			qz = pz * iz;
		const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz);
		return k1 < 1e-9 ? depth : (k0 * (k0 - 1)) / k1;
	};
}

const tissue = (muscle: Muscle): Tissue => ({
	muscle,
	carve: muscle.carve ?? false,
	blend: muscle.blend ?? 0.08,
	comb: muscle.comb && new Vector3(...muscle.comb).normalize(),
	reach: "from" in muscle ? limb(muscle) : bulk(muscle),
});

/** Distance to the whole body, with soft seams between its muscles. */
function body(near: readonly Tissue[], x: number, y: number, z: number) {
	let d = 9;
	for (let i = 0; i < near.length; i++) {
		const { carve, blend, reach } = near[i];
		const own = carve ? -reach(x, y, z) : reach(x, y, z);
		const gap = blend - Math.abs(d - own);
		const seam = gap > 0 ? (gap * gap) / (4 * blend) : 0;
		d = carve ? Math.max(d, own) + seam : Math.min(d, own) - seam;
	}
	return d;
}

/** Which way the distance grows, from four samples round a point. */
function slope(near: readonly Tissue[], p: Vector3, step: number) {
	const { x, y, z } = p;
	const a = body(near, x + step, y - step, z - step),
		b = body(near, x - step, y - step, z + step),
		c = body(near, x - step, y + step, z - step),
		d = body(near, x + step, y + step, z + step);
	return new Vector3(a - b - c + d, c - a - b + d, b - a - c + d).divideScalar(
		4 * step,
	);
}

function bounds(muscles: readonly Muscle[], margin: number) {
	const low = [9, 9, 9],
		high = [-9, -9, -9];
	const grow = (at: readonly number[], r: number) => {
		for (let k = 0; k < 3; k++) {
			low[k] = Math.min(low[k], at[k] - r - margin);
			high[k] = Math.max(high[k], at[k] + r + margin);
		}
	};
	for (const m of muscles) {
		if (m.carve) continue;
		if ("from" in m) {
			const wide = Math.max(1, m.wide ?? 1);
			grow(m.from, m.from[3] * wide);
			grow(m.to, m.to[3] * wide);
		} else grow(m.at, Math.max(...m.radii));
	}
	return { low, high };
}

const block = 6;

/** Mix what the muscles near a vertex say. A closer muscle counts more. */
function finish(
	near: readonly Tissue[],
	position: Vector3,
	normal: Vector3,
): Flank {
	const { x, y, z } = position;
	const distances = near.map(({ reach }) => Math.abs(reach(x, y, z)));
	const closest = Math.min(...distances);
	const bones: [bone: number, share: number][] = [];
	const lend = (bone: number, share: number) => {
		const known = bones.find(([b]) => b === bone);
		if (known) known[1] += share;
		else bones.push([bone, share]);
	};
	const comb = new Vector3();
	let lane = 0,
		fur = 0,
		total = 0;
	for (const [i, { muscle, carve, comb: along }] of near.entries()) {
		if (carve || distances[i] > closest + 0.2) continue;
		const share = Math.exp((closest - distances[i]) / 0.045);
		const { bone } = muscle;
		const joint = typeof bone === "function" ? bone(position) : bone;
		if (typeof joint === "number") lend(joint, share);
		else {
			lend(joint[0], share * (1 - joint[2]));
			lend(joint[1], share * joint[2]);
		}
		lane += share * (muscle.lane?.(position) ?? 0);
		fur += share * (muscle.fur ?? 0);
		if (along) comb.addScaledVector(along, share);
		total += share;
	}
	bones.sort((a, b) => b[1] - a[1]);
	const [[first, most], [second, rest] = [first, 0]] = bones;
	// Fur lies along the skin.
	comb.addScaledVector(normal, -comb.dot(normal));
	if (comb.lengthSq() > 1e-8) comb.normalize();
	return {
		position,
		normal,
		bone: [first, second, rest / (most + rest || 1)],
		lane: lane / total,
		comb,
		fur: fur / total,
		hollow: near[distances.indexOf(closest)].carve,
	};
}

/** Cover blended muscles with one smooth skin of about `cell` wide quads. */
export function muscleMesh(
	muscles: readonly Muscle[],
	cell: number,
): MuscleMesh {
	const all = muscles.map(tissue);
	const { low, high } = bounds(muscles, 3 * cell);
	const [nx, ny, nz] = low.map(
		(from, k) => Math.ceil((high[k] - from) / cell / block) * block + 1,
	);
	const strides = [1, nx, nx * ny];
	const values = new Float32Array(nx * ny * nz).fill(1);
	const node = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
	const at = (k: number, i: number) => low[k] + i * cell;
	// Half the diagonal of a block, with room for the soft seams.
	const radius = 1.1 * block * cell;
	const active: { from: number[]; near: Tissue[] }[] = [];
	// Only blocks that the surface crosses are measured in full.
	for (let k = 0; k < nz; k += block)
		for (let j = 0; j < ny; j += block)
			for (let i = 0; i < nx; i += block) {
				const middle = (block * cell) / 2;
				const x = at(0, i) + middle,
					y = at(1, j) + middle,
					z = at(2, k) + middle;
				const near = all.filter(
					({ reach, blend }) => reach(x, y, z) < radius + blend,
				);
				const away = near.length ? body(near, x, y, z) : 9;
				const crossed = Math.abs(away) < radius;
				if (crossed) active.push({ from: [i, j, k], near });
				else if (away > 0) continue;
				for (let c = k; c < Math.min(nz, k + block); c++)
					for (let b = j; b < Math.min(ny, j + block); b++)
						for (let a = i; a < Math.min(nx, i + block); a++)
							values[node(a, b, c)] = crossed
								? body(near, at(0, a), at(1, b), at(2, c))
								: -1;
			}
	function visit(
		see: (a: number, b: number, c: number, near: Tissue[]) => void,
	) {
		for (const { from, near } of active)
			for (let c = from[2]; c < Math.min(nz - 1, from[2] + block); c++)
				for (let b = from[1]; b < Math.min(ny - 1, from[1] + block); b++)
					for (let a = from[0]; a < Math.min(nx - 1, from[0] + block); a++)
						see(a, b, c, near);
	}
	const vertices = new Int32Array(values.length).fill(-1);
	const flanks: Flank[] = [];
	const step = cell * 0.4;
	visit((a, b, c, near) => {
		// The middle of all edges that leave the body becomes the vertex of the cell.
		let sx = 0,
			sy = 0,
			sz = 0,
			crossings = 0;
		for (let axis = 0; axis < 3; axis++)
			for (let side = 0; side < 4; side++) {
				const s = side & 1,
					t = side >> 1;
				const i = a + (axis === 0 ? 0 : s),
					j = b + (axis === 1 ? 0 : axis === 0 ? s : t),
					k = c + (axis === 2 ? 0 : t);
				const here = node(i, j, k);
				const start = values[here],
					end = values[here + strides[axis]];
				if (start < 0 === end < 0) continue;
				const f = start / (start - end);
				sx += i + (axis === 0 ? f : 0);
				sy += j + (axis === 1 ? f : 0);
				sz += k + (axis === 2 ? f : 0);
				crossings++;
			}
		if (!crossings) return;
		const p = new Vector3(
			at(0, sx / crossings),
			at(1, sy / crossings),
			at(2, sz / crossings),
		);
		// One step down the slope puts it on the surface.
		const normal = slope(near, p, step);
		const off = body(near, p.x, p.y, p.z) / Math.max(0.3, normal.lengthSq());
		p.addScaledVector(normal, -Math.max(-cell, Math.min(cell, off)));
		if (normal.lengthSq() < 1e-8) normal.set(0, 1, 0);
		vertices[node(a, b, c)] = flanks.length;
		flanks.push(finish(near, p, normal.normalize()));
	});
	const faces: number[] = [];
	visit((a, b, c) => {
		if (!a || !b || !c) return;
		const here = node(a, b, c);
		const inside = values[here] < 0;
		for (let axis = 0; axis < 3; axis++) {
			if (inside === values[here + strides[axis]] < 0) continue;
			// The four cells round the edge.
			const p = strides[(axis + 1) % 3],
				q = strides[(axis + 2) % 3];
			const w = vertices[here],
				x = vertices[here - p],
				y = vertices[here - p - q],
				z = vertices[here - q];
			if (w < 0 || x < 0 || y < 0 || z < 0) continue;
			if (inside) faces.push(w, x, y, w, y, z);
			else faces.push(w, y, x, w, z, y);
		}
	});
	return { flanks, faces };
}
