import type * as T from "three";
import {
	cos,
	hash,
	offset,
	orbit,
	type Palette,
	PI,
	sin,
	step,
	V,
} from "./ultimate-palette";

export function dragon(
	{ segment, glow }: Palette,
	t: number,
	c: T.Vector3,
	target: T.Vector3,
) {
	const cyan = 0x21baff,
		ice = 0xbfffff;
	const s = step(t, 0, 0.22) * (1 - step(t, 0.67, 0.83));
	const dir = Math.sign(target.x - c.x) || 1;
	function spine(u: number) {
		const a = t * 13 - u * 10;
		const f = step(t - 0.24 * u, 0.42, 0.68);
		const p = orbit(c, a, 1.05, 0.22 + 2.85 * (1 - u));
		p.lerp(target, f);
		p.y += sin(f * PI) * (0.68 + 0.33 * cos(12 * u));
		return p;
	}
	let prev = spine(0),
		spark = prev;
	for (let i = 1; i <= 85; i++) {
		const u = i / 85;
		const p = spine(u);
		const r = (0.24 + 0.055 * sin(u * 9)) * (1 - u ** 3) * s;
		const end = p.clone().lerp(prev, -0.65);
		segment(prev.clone().lerp(p, -0.65), end, r, 0x1667e6);
		segment(offset(prev, 0, -r * 0.7), offset(end, 0, -r * 0.7), r * 0.42, ice);
		glow(prev, end, r * 3.6, cyan, 0.34);
		const fin = offset(p, -r * dir, r * (1.5 + hash(i)), r * sin(i * 3));
		segment(p, fin, r * 0.36, i % 3 === 0 ? ice : cyan);
		const bolt = orbit(p, i * 2, 0.34 * s * hash(i), s * (hash(i + 23) - 0.5));
		glow(spark, bolt, 0.085 * s, ice, 1.2);
		if (i % 13 === 1) {
			const a = i * 2.4 + t * 4;
			const pulse = sin(i + t * 34) ** 2;
			let last = p;
			for (let j = 1; j <= 10; j++) {
				const f = j / 10;
				const arc = orbit(
					p,
					a,
					f * 1.35 * s,
					s * (0.31 * sin(j * 13 + i + t * 13) + f * 0.72 * cos(i)),
				);
				glow(last, arc, 0.21 * s, cyan, 0.72 * pulse);
				glow(last, arc, 0.046 * s, ice, 1.85 * pulse);
				last = arc;
			}
		}
		prev = p;
		spark = bolt;
	}
	const h = spine(0),
		run = step(t, 0.4, 0.5);
	const a = t * 13;
	const forward = new V(-sin(a), 0.05, cos(a))
		.lerp(new V(dir, -0.2, 0), run)
		.normalize();
	function pt(x: number, y: number, z: number) {
		return offset(
			h,
			(x * forward.x - z * forward.z) * s,
			(y + forward.y * x) * s,
			(z * forward.x + x * forward.z) * s,
		);
	}
	segment(pt(-0.53, 0, 0), pt(0.52, 0.04, 0), 0.44 * s, 0x006fda);
	for (const side of [-1, 1]) {
		segment(
			pt(0.31, 0.19, 0.21 * side),
			pt(-0.5, 0.52, 0.4 * side),
			s * 0.095,
			cyan,
		);
		segment(
			pt(0.54, 0.12, 0.09 * side),
			pt(0.63, -0.11, 0.09 * side),
			s * 0.042,
			ice,
		);
		segment(
			pt(0.75, 0.17, 0.08 * side),
			pt(0.78, -0.05, 0.08 * side),
			s * 0.033,
			ice,
		);
		segment(
			pt(0.04, 0, 0),
			pt(0.89, 0.19 * side, 0),
			s * (side > 0 ? 0.19 : 0.11),
			ice,
		);
		segment(
			pt(0.32, 0.12, side * 0.24),
			pt(-0.04, 0.2, side * 0.35),
			0.085 * s,
			0xffef5a,
		);
		segment(
			pt(0, 0.12, side * 0.2),
			pt(-0.74, 0.72, side * 0.42),
			0.077 * s,
			ice,
		);
		segment(
			pt(-0.33, 0.4, side * 0.3),
			pt(-0.42, 0.79, side * 0.34),
			0.052 * s,
			ice,
		);
		for (let k = 0; k < 6; k++) {
			const f = k / 5;
			segment(
				pt(0.05, 0.1, 0.15 * side),
				pt(-0.77, f - 0.4, side * (0.4 + 0.3 * sin(f * PI))),
				s * 0.086,
				cyan,
			);
		}
		let w = pt(0.68, 0.1, side * 0.1);
		for (let k = 1; k <= 16; k++) {
			const u = k / 16;
			const p = pt(
				0.68 - u * 1.63,
				0.1 + 0.18 * sin(u * 7 + t * 14),
				side * (0.1 + u),
			);
			glow(w, p, 0.064 * s, ice, 1.45);
			w = p;
		}
	}
}

export function phoenix(
	{ segment, glow, glyph }: Palette,
	t: number,
	c: T.Vector3,
	target: T.Vector3,
) {
	const fire = 0xff4507,
		gold = 0xffb522,
		cream = 0xffffab;
	const rise = step(t, 0, 0.42),
		f = step(t, 0.42, 0.68),
		s = step(t, 0.03, 0.3) * (1 - step(t, 0.68, 0.83));
	const h = offset(c, 0, 0.23 + 2.73 * rise).lerp(target, f);
	h.y += 0.47 * sin(f * PI);
	glyph(offset(c, 0, 0.055), 1.64 * rise, s);
	const dir = Math.sign(target.x - c.x) || 1;
	// Turn from a frontal wing display to a dive.
	const yaw = f * dir * 1.13;
	function pt(x: number, y: number, z: number) {
		return offset(
			h,
			s * (x * cos(yaw) + z * sin(yaw)),
			s * (y - 0.53 * z * f),
			s * (z * cos(yaw) - x * sin(yaw)),
		);
	}
	segment(pt(0, -0.7, -0.7), pt(0, 0.47, 0.42), s * 0.275, gold);
	segment(pt(0, 0.09, 0.16), pt(0, 0.59, 0.4), s * 0.157, cream);
	segment(pt(0, 0.46, 0.31), pt(0, 0.35, 0.79), s * 0.092, fire);
	glow(pt(0, -1, -0.6), pt(0, 0.75, 0.4), s * 0.87, fire, 0.58);
	for (let i = -5; i <= 5; i++) {
		const x = i * 0.084;
		const e = pt(x, 0.89 - 0.04 * Math.abs(i), -0.38);
		segment(pt(0, 0.4, 0.3), e, 0.045 * s, gold);
		let last = pt(0, 0, 0);
		for (let j = 1; j <= 15; j++) {
			const u = j / 15;
			const p = pt(
				x * u * 2.72 + 0.31 * sin(6 * u + t * 12 + i * 0.33) * u,
				-u * (2.75 - Math.abs(x) * 2) * (1 - 0.84 * f),
				-u * (0.55 + f * 2.2),
			);
			glow(last, p, s * (0.2 - 0.13 * u), i % 3 ? fire : gold, 0.84);
			if (i % 2 === 0)
				segment(
					last.clone().lerp(p, -0.48),
					p.clone().lerp(last, -0.4),
					s * 0.048 * (1 - u),
					i % 4 ? fire : gold,
				);
			last = p;
		}
	}
	for (const sign of [-1, 1]) {
		const flap = 0.66 * sin(t * 17 + 1) - f * 0.42;
		for (let k = 0; k < 24; k++) {
			const u = k / 23;
			const a = pt(sign * u * 0.98, 0.08 + 0.55 * u, -u * 0.2);
			const b = pt(
				sign * (0.24 + u * 2.63),
				-0.59 + 1.55 * u * u + flap * u + 0.12 * sin(k * 2 + t * 14),
				-0.5 + 0.25 * u,
			);
			const mid = a.clone().lerp(b, 0.47);
			mid.y -= 0.2 * s;
			segment(a, mid, s * 0.11, k % 4 ? gold : cream);
			segment(mid.clone().lerp(b, -0.24), b, s * 0.089, k % 3 ? fire : gold);
			glow(a, b, s * 0.23, fire, 0.41);
			glow(mid, b, s * 0.085, gold, 0.61);
			const plume = offset(
				b,
				sign * 0.11 * s,
				s * (0.13 + 0.36 * hash(k)),
				s * 0.1,
			);
			glow(mid, plume, s * 0.23, 0xff2504, 0.56);
			for (let j = 0; j < 4; j++) {
				const drift = (hash(k * 4 + j) + t * 1.7) % 1;
				const ember = offset(
					b,
					s * sign * (hash(j + k) * 0.61 - 0.3),
					s * drift,
					s * drift * 0.54,
				);
				glow(
					ember,
					offset(ember, 0, 0.115 * s),
					s * 0.052,
					gold,
					(1 - drift) * 1.44,
				);
			}
		}
	}
}
