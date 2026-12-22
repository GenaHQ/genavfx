import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Local X points out of the visor. Cross sections run from boots to crown.
export const library = new T.Scene();
let target;
export function part(name) {
	target = new T.Group();
	target.name = name;
	library.add(target);
}
const paints = new Map();
function add(key, g, x = 0, y = 0, z = 0) {
	if (!paints.has(key))
		paints.set(
			key,
			Object.assign(new T.MeshStandardMaterial(), {
				name: key,
				side: T.DoubleSide,
			}),
		);
	const m = new T.Mesh(g, paints.get(key));
	m.position.set(x, y, z);
	target.add(m);
	return m;
}
export function surface(key, uCount, vCount, at) {
	const pos = [],
		idx = [];
	for (let i = 0; i <= vCount; i++)
		for (let j = 0; j <= uCount; j++) {
			pos.push(...at(j / uCount, i / vCount, i));
			if (i && j) {
				const a = i * (uCount + 1) + j,
					b = a - uCount - 1;
				idx.push(b - 1, a - 1, a, b - 1, a, b);
			}
		}
	const g = new T.BufferGeometry();
	g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
	g.setIndex(idx);
	g.computeVertexNormals();
	return add(key, g);
}
export function loft(key, rows, angle = Math.PI, peak = 0, n = 32) {
	return surface(key, n, rows.length - 1, (u, _v, i) => {
		const [y, r, w = r, x = 0, z = 0] = rows[i],
			a = (2 * u - 1) * angle;
		return [
			x + r * Math.cos(a),
			y + peak * (1 - Math.abs(u * 2 - 1)) ** 3,
			z + w * Math.sin(a),
		];
	});
}
export function stone(k, x, y, z, w, h, d, c = 0) {
	const m = add(
		k,
		c === 0 ? new T.OctahedronGeometry() : new T.SphereGeometry(1, 14, 10),
		x,
		y,
		z,
	);
	m.scale.set(w, h, d);
	return m;
}
export function cord(k, r, ...pts) {
	return add(
		k,
		new T.TubeGeometry(
			new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))),
			Math.max(8, pts.length * 3),
			r,
			6,
		),
	);
}
// Forged, tapered ribs along a bent axis. The two ridges catch light separately.
export function fin(k, rows) {
	const pts = rows.map(([x, y, z]) => new T.Vector3(x, y, z));
	return surface(k, 8, rows.length - 1, (u, _v, i) => {
		const [, , , w, d] = rows[i],
			a = 2 * Math.PI * u;
		const tangent = pts[Math.min(i + 1, pts.length - 1)]
			.clone()
			.sub(pts[Math.max(0, i - 1)])
			.normalize();
		const right = new T.Vector3(0, 0, 1).cross(tangent).normalize();
		return pts[i]
			.clone()
			.addScaledVector(right, w * Math.cos(a))
			.addScaledVector(tangent.cross(right), d * Math.sin(a))
			.toArray();
	});
}
export function batch() {
	for (const node of library.children) {
		const groups = new Map();
		for (const m of node.children) {
			m.updateMatrix();
			const g = m.geometry.clone().applyMatrix4(m.matrix);
			g.deleteAttribute("uv");
			const set = groups.get(m.material) ?? [];
			set.push(g);
			groups.set(m.material, set);
		}
		node.clear();
		for (const [material, geos] of groups) {
			const indexed = geos.every((g) => g.index);
			const merged = mergeGeometries(
				geos.map((g) => (!indexed && g.index ? g.toNonIndexed() : g)),
			);
			node.add(new T.Mesh(merged, material));
		}
	}
}
