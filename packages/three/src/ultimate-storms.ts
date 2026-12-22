import type * as T from "three";
import {
	cos,
	fract,
	hash,
	offset,
	orbit,
	type Palette,
	PI,
	sin,
	step,
} from "./ultimate-palette";

export function tidalSerpent(
	fx: Palette,
	t: number,
	source: T.Vector3,
	target: T.Vector3,
	dir: number,
	s: number,
) {
	const foam = 0xbffff9;
	const sea = 0x00cfc4;
	function spine(u: number) {
		const f = step(t - u * 0.16, 0.42, 0.68);
		const p = source.clone().lerp(target, f);
		const a = u * 9 - t * 4;
		p.y += s * ((1 - f) * 0.67 + sin(f * PI) * 0.75 + sin(u * 10) * 0.75);
		p.x +=
			dir * s * ((1 - f) * (0.38 - u * 1.81) + 0.33 * sin(u * PI) * cos(a));
		p.z += s * sin(u * PI) * cos(a);
		return p;
	}
	let last = spine(0);
	for (let i = 1; i <= 74; i++) {
		const u = i / 74;
		const p = spine(u);
		const r = s * (0.28 - 0.23 * u);
		const a = last.clone().lerp(p, -0.84);
		const b = p.clone().lerp(last, -0.84);
		fx.segment(a, b, r, i % 4 ? 0x047b9f : sea);
		fx.segment(
			offset(a, 0, -r * 0.64),
			offset(b, 0, -r * 0.64),
			r * 0.49,
			foam,
		);
		fx.glow(last, p, r * 2.56, sea, 0.34);
		if (i % 2 === 0) {
			const fin = offset(
				p,
				-r * dir * 1.4,
				r * (1.47 + 0.72 * sin(u * 27 + t * 11)),
				0.42 * r,
			);
			fx.segment(a, fin, 0.49 * r, sea);
			fx.glow(p, fin, r * 0.47, foam, 0.77);
		}
		last = p;
	}
	const head = spine(0);
	function pt(x: number, y: number, z: number) {
		return offset(head, x * s * dir, y * s, z * s);
	}
	fx.segment(pt(-0.38, 0.03, 0), pt(0.78, -0.03, 0), s * 0.36, 0x0c9eb1);
	fx.segment(pt(-0.24, -0.17, 0), pt(0.65, -0.29, 0), s * 0.12, foam);
	for (const side of [-1, 1]) {
		for (let i = 0; i < 9; i++) {
			const u = i / 8;
			const tip = pt(
				-0.84 + 0.32 * u,
				0.76 - u,
				side * (0.26 + 0.54 * sin(u * PI)),
			);
			fx.segment(pt(0.1, 0, 0.14 * side), tip, 0.092 * s, i % 3 ? sea : foam);
		}
		fx.segment(
			pt(0.41, 0.026, side * 0.223),
			pt(0.05, 0.12, 0.34 * side),
			s * 0.084,
			0xffdb55,
		);
		fx.segment(
			pt(0.21, 0.09, side * 0.12),
			pt(-0.38, 0.66, 0.25 * side),
			s * 0.092,
			foam,
		);
	}
	// Stagger the breakers and fan the spray away from each crest.
	for (let bank = 0; bank < 3; bank++) {
		const z = (bank - 1) * 0.83;
		const base = offset(head, -dir * bank * 0.86, 0, z);
		base.y = 0.045;
		for (let i = 0; i < 32; i++) {
			const u = i / 31;
			const a = u * PI * 1.45;
			const r = (1.02 - 0.57 * u) * s * (1 - 0.13 * bank);
			const p = offset(
				base,
				dir * (-0.94 + r * sin(a)),
				s * (0.79 + 0.15 * cos(bank + t * 15 + u * 4)) - r * cos(a) * 0.76,
				sin(a) * s * 0.34,
			);
			const q = offset(p, -dir * r * 0.88, -p.y, 0);
			fx.segment(q, p, 0.089 * s, i % 5 ? 0x015a92 : sea);
			const drift = fract(hash(bank * 32 + i) + t * 2);
			const spray = offset(
				p,
				dir * s * drift * 0.86,
				s * sin(PI * drift) * (0.16 + 0.42 * hash(i)),
				s * drift * cos(i) * 0.8,
			);
			fx.glow(
				spray,
				offset(spray, s * 0.086 * dir, s * 0.09 * (1 - 2 * drift)),
				s * 0.064,
				foam,
				1.19 * sin(PI * drift),
			);
			fx.glow(
				p,
				offset(p, -dir * 0.17 * s, 0.15 * s * hash(i)),
				0.12 * s,
				foam,
				0.88,
			);
		}
	}
}

export function jadeCyclone(
	fx: Palette,
	t: number,
	head: T.Vector3,
	s: number,
	dir: number,
) {
	const base = head.clone();
	base.y = 0.06;
	fx.glyph(base, 1.39 * s, s * 0.86);
	for (let k = 0; k < 8; k++) {
		function strand(u: number) {
			const angle = k * 2.4 + dir * (t * 24 - 11 * u);
			const r = (0.16 + 0.96 * u * u + 0.25 * hash(k)) * s;
			const p = orbit(base, angle, r, s * (2.76 + 0.77 * hash(k + 5)) * u);
			p.x += s * 0.24 * sin(t * 10 + u * 4);
			return p;
		}
		let last = strand(0);
		for (let j = 1; j <= 58; j++) {
			const u = j / 58;
			const p = strand(u);
			const w = s * (0.048 + 0.074 * sin(u * PI));
			fx.glow(last, p, w * 2.64, k % 2 ? 0x11ec8a : 0xacff33, 0.52);
			if (k % 2)
				fx.segment(
					last.clone().lerp(p, -0.53),
					p.clone().lerp(last, -0.53),
					w * 0.63,
					0x08a975,
				);
			last = p;
		}
	}
	// Broad curved scythes ride the outer wind bands.
	for (let i = 0; i < 12; i++) {
		const h = fract(t * 0.88 + i / 12);
		const a = i * 2.4 + t * 17 * dir;
		const r = s * (0.81 + h * 0.95);
		const w = s * sin(PI * h);
		let p = orbit(base, a, r, h * 3.1 * s);
		for (let j = 1; j <= 12; j++) {
			const u = j / 12;
			const q = orbit(
				base,
				a + dir * u * 1.48,
				r * (1 + 0.18 * sin(u * PI)),
				(h * 3.1 + u * 0.38) * s,
			);
			const blade = w * sin(PI * (u - 0.04));
			fx.segment(
				p.clone().lerp(q, -0.88),
				q.clone().lerp(p, -0.88),
				0.097 * blade,
				0xaaffa4,
			);
			fx.glow(p, q, 0.32 * blade, 0x23ff69, 0.83);
			p = q;
		}
	}
}
