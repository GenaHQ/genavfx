import * as T from "three";
import type { Parts } from "./survival-arena-horde";

type Point = [number, number, number];

export function creature(parts: Parts, kind: number) {
	const bat = kind === 1,
		brute = kind === 2;
	const hide = brute ? 0x633e4a : bat ? 0x5b367f : 0x643149;
	const plate = brute ? 0x43364f : bat ? 0x331946 : 0x311d37;
	const trim = brute ? 0xd48a42 : bat ? 0xbf6ef7 : 0xc04057;
	const glow = brute ? 0xff7a16 : bat ? 0xff79fe : 0xff2342;
	const ivory = 0xe5c8a1;
	function mass(
		color: number,
		p: Point,
		w: number,
		h: number,
		d: number,
		bone = 0,
		angle = 0,
	) {
		parts.add(
			new T.IcosahedronGeometry(1, 1).scale(w, h, d).rotateZ(angle),
			color,
			...p,
			bone,
		);
	}
	function taper(
		color: number,
		a: Point,
		b: Point,
		r: number,
		end = 0,
		bone = 0,
	) {
		const dir = new T.Vector3(...b).sub(new T.Vector3(...a));
		const mid = new T.Vector3(...a).addScaledVector(dir, 0.5);
		const g = new T.CylinderGeometry(end, r, dir.length(), 7);
		g.applyQuaternion(
			new T.Quaternion().setFromUnitVectors(
				new T.Vector3(0, 1, 0),
				dir.normalize(),
			),
		);
		parts.add(g, color, mid.x, mid.y, mid.z, bone);
	}
	const width = brute ? 0.48 : bat ? 0.2 : 0.255;
	mass(hide, [0, 0.53, -0.05], width, 0.32, width * 0.72);
	mass(plate, [0, 0.69, -0.09], width * 1.09, 0.24, width * 0.81);
	mass(trim, [0, 0.44, -0.03], width * 0.88, 0.064, width * 0.75);
	mass(plate, [0, 0.87, 0.14], brute ? 0.335 : 0.254, 0.242, 0.24);
	mass(hide, [0, 0.745, 0.279], 0.176, 0.111, 0.154);
	mass(0x160e21, [0, 0.723, 0.373], 0.146, 0.05, 0.071);
	mass(0x170e23, [0, 0.795, 0.409], 0.083, 0.057, 0.051);
	const gem = new T.OctahedronGeometry(1).scale(0.074, 0.148, 0.064);
	parts.add(gem, glow, 0, 0.61, width * 0.65);
	// Overlapping dorsal scales keep the overhead silhouette readable.
	for (let i = 0; i < 4; i++) {
		const y = 0.56 + i * 0.102,
			z = -width * 0.72 + i * 0.04;
		taper(i % 2 ? trim : plate, [0, y, z], [0, y + 0.15, z - 0.18], 0.103);
	}
	for (const s of [-1, 1]) {
		const p = (x: number, y: number, z: number): Point => [s * x, y, z];
		mass(trim, p(0.146, 0.961, 0.294), 0.173, 0.065, 0.102, 0, s * 0.31);
		mass(glow, p(0.116, 0.889, 0.352), 0.095, 0.037, 0.036, 0, s * 0.32);
		mass(plate, p(0.202, 0.803, 0.236), 0.081, 0.147, 0.105, 0, s * 0.42);
		taper(ivory, p(0.101, 0.765, 0.411), p(0.092, 0.63, 0.441), 0.035);
		taper(trim, p(0.176, 0.846, 0.204), p(0.334, 0.686, 0.164), 0.072);
		if (bat) {
			taper(hide, p(0.152, 0.97, 0.128), p(0.363, 1.356, 0.062), 0.134);
			taper(trim, p(0.167, 1.01, 0.201), p(0.329, 1.302, 0.116), 0.081);
			const wrist = p(0.521, 1.071, 0.036);
			taper(plate, p(0.112, 0.661, 0), wrist, 0.068, 0.041, s);
			taper(ivory, wrist, p(0.573, 1.227, 0.083), 0.046, 0, s);
			// Bow the web behind the raised leading edge.
			const wing = new T.Shape();
			wing.moveTo(0.099, 0.65);
			wing.lineTo(0.521, 1.071);
			wing.lineTo(1.17, 1.187);
			wing.quadraticCurveTo(0.86, 0.866, 0.95, 0.566);
			wing.quadraticCurveTo(0.679, 0.669, 0.622, 0.342);
			wing.quadraticCurveTo(0.4, 0.552, 0.161, 0.375);
			const web = new T.ShapeGeometry(wing, 8);
			const pos = web.attributes.position;
			for (let i = 0; i < pos.count; i++)
				pos.setZ(i, 0.04 - 0.23 * (1.1 - pos.getY(i)));
			web.computeVertexNormals();
			parts.add(web.scale(s, 1, 1), 0x943796, 0, 0, 0, s);
			for (const end of [
				p(1.17, 1.187, 0.056),
				p(0.95, 0.566, -0.083),
				p(0.622, 0.342, -0.133),
			])
				taper(trim, wrist, end, 0.035, 0.009, s);
			taper(plate, p(0.101, 0.414, 0), p(0.14, 0.234, -0.147), 0.082, 0.039);
			taper(ivory, p(0.14, 0.234, -0.147), p(0.149, 0.162, -0.049), 0.042);
			continue;
		}
		const bend = p(brute ? 0.47 : 0.327, brute ? 1.117 : 1.19, 0.019);
		taper(trim, p(0.17, 1.009, 0.121), bend, 0.132, 0.075);
		taper(
			ivory,
			bend,
			p(brute ? 0.436 : 0.346, brute ? 1.387 : 1.343, brute ? 0.248 : -0.157),
			0.079,
		);
		const w = width + 0.05;
		const elbow = p(w + 0.067, 0.484, -0.08);
		taper(hide, p(w - 0.05, 0.722, 0), elbow, 0.123, 0.093, s);
		taper(
			plate,
			elbow,
			p(w + 0.043, 0.319, 0.164),
			brute ? 0.162 : 0.12,
			0.109,
			s,
		);
		mass(trim, p(w, 0.737, 0), brute ? 0.246 : 0.141, 0.144, 0.21, s);
		mass(plate, p(w, 0.783, 0), brute ? 0.225 : 0.138, 0.143, 0.2, s);
		mass(
			hide,
			p(w + 0.038, 0.302, 0.163),
			brute ? 0.16 : 0.116,
			0.113,
			0.118,
			s,
		);
		for (let j = -1; j <= 1; j++) {
			taper(
				ivory,
				p(w + 0.04 + j * 0.06, 0.271, 0.221),
				p(w + 0.022 + j * 0.061, 0.16, 0.306),
				0.037,
				0,
				s,
			);
			if (brute)
				taper(
					j === 0 ? ivory : trim,
					p(w, 0.84, j * 0.132),
					p(w + 0.174, 1.136 - 0.113 * Math.abs(j), j * 0.229),
					0.084,
					0,
					s,
				);
		}
		const leg = -2 * s,
			l = brute ? 0.216 : 0.128;
		mass(hide, p(l, 0.307, 0), l * 0.8, 0.184, 0.129, leg);
		mass(plate, p(l, 0.158, 0.033), l * 0.74, 0.124, 0.105, leg);
		mass(trim, p(l, 0.219, 0.105), l * 0.68, 0.081, 0.07, leg);
		mass(plate, p(l, 0.073, 0.078), l * 0.91, 0.079, 0.174, leg);
		for (const j of [-1, 1])
			taper(
				ivory,
				p(l + j * 0.044, 0.075, 0.175),
				p(l + j * 0.06, 0.034, 0.281),
				0.047,
				0,
				leg,
			);
	}
	return parts.build();
}
