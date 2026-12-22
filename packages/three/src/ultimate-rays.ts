import type * as T from "three";
import {
	cos,
	hash,
	offset,
	type Palette,
	PI,
	sin,
	step,
} from "./ultimate-palette";

export function gravityLance(
	fx: Palette,
	t: number,
	head: T.Vector3,
	dir: number,
	s: number,
) {
	const violet = 0x9633ff;
	const bright = 0xe6c3ff;
	const lead = (1 - step(t, 0.42, 0.68)) * 0.98;
	function pt(x: number, r = 0, a = 0) {
		return offset(head, dir * (lead - x) * s, s * r * cos(a), s * r * sin(a));
	}
	fx.segment(pt(0), pt(1.55), s * 0.22, bright);
	fx.segment(pt(0.8), pt(3.68), s * 0.114, 0x7714d2);
	fx.glow(pt(0), pt(3.89), s * 0.55, violet, 0.89);
	for (let j = 0; j < 4; j++) {
		const a = j * PI * 0.5 + t * 7;
		const flare = pt(1.7, 0.54, a);
		fx.segment(pt(0.18), flare, s * 0.113, violet);
		fx.segment(pt(0.74), flare, s * 0.061, bright);
		fx.glow(pt(0.19), flare, 0.194 * s, 0xff70f7, 0.82);
		let p = pt(0.19);
		for (let i = 1; i <= 52; i++) {
			const u = i / 52;
			const r = (0.12 + 0.66 * u) * sin(PI * u) ** 0.52;
			const q = pt(0.19 + 3.98 * u, r, a + u * 13 - t * 25);
			fx.glow(p, q, 0.143 * s, j % 2 ? violet : 0xff63fe, 0.95);
			p = q;
		}
	}
	for (let j = 0; j < 3; j++) {
		const r = 0.78 + 0.16 * j;
		const x = 1.58 + 0.7 * j;
		let p = pt(x, r, 0);
		for (let i = 1; i <= 48; i++) {
			const a = (PI * i) / 24;
			const q = pt(x, r, a);
			const b = sin(3 * a + t * 9 + j);
			if (b > -0.45) fx.glow(p, q, 0.082 * s, bright, 0.95);
			if (i % 4 === 0)
				fx.segment(pt(x, r * 0.94, a), pt(x, r * 1.19, a), s * 0.037, violet);
			p = q;
		}
	}
}

const spectrum = [
	0xff4a90, 0xffad44, 0xeafa54, 0x46ff99, 0x21e5ff, 0x5496ff, 0xcd60ff,
];

export function auroraPrism(
	fx: Palette,
	t: number,
	source: T.Vector3,
	head: T.Vector3,
	dir: number,
	s: number,
) {
	const open = step(t, 0.32, 0.56);
	const stem = offset(source, s * dir * 0.28, 0);
	const mint = 0x77ffdb;
	for (let j = 0; j < 7; j++) {
		const a = (j * PI * 2) / 7 + t * 2;
		const color = spectrum[j];
		const r = s * (0.73 + 0.23 * open + 0.06 * cos(t * 17 + j));
		const y = r * cos(a);
		const z = r * sin(a);
		const crystal = offset(stem, 0, y, z);
		const tip = offset(crystal, s * dir * 0.59, y * 0.37, z * 0.37);
		const base = offset(crystal, -s * dir * 0.54, -y * 0.26, -z * 0.26);
		fx.segment(base, tip, 0.19 * s, color);
		fx.glow(base, tip, 0.35 * s, color, 0.52);
		const next = offset(
			stem,
			0,
			r * cos(a + (PI * 2) / 7),
			r * sin(a + (PI * 2) / 7),
		);
		fx.glow(crystal, next, 0.065 * s, mint, 0.91);
		fx.glow(crystal, stem, 0.117 * s, color, 0.72);
		if (t <= 0.42) continue;
		let last = crystal;
		for (let i = 1; i <= 30; i++) {
			const u = i / 30;
			const q = stem.clone().lerp(head, u);
			const curl = a + u * 5;
			const envelope = s * sin(u * PI);
			q.y += y * (1 - u) ** 4 + envelope * ((j - 3) * 0.162 + 0.14 * cos(curl));
			q.z += z * (1 - u) ** 4 + envelope * 0.39 * sin(curl);
			fx.glow(last.clone().lerp(q, -0.19), q, 0.21 * s, color, 1.06);
			last = q;
		}
	}
	fx.glow(
		offset(stem, 0, -s * 0.48),
		offset(stem, 0, s * 0.48),
		s * 0.61,
		mint,
		0.66,
	);
	if (t <= 0.42) return;
	fx.glow(stem, head, 0.54 * s, mint, 0.96);
	fx.segment(stem, head, 0.037 * s, 0xbffffa);
	for (let j = 0; j < 28; j++) {
		const a = j * 2.4 + t * 5;
		const u = hash(j);
		const p = stem.clone().lerp(head, u);
		const r = s * (0.72 + 0.43 * hash(j + 41)) * sin(u * PI);
		p.y += r * cos(a);
		p.z += r * sin(a);
		const q = offset(p, 0.21 * dir * s, 0.12 * s * cos(a), 0.12 * s * sin(a));
		fx.segment(p, q, 0.044 * s, spectrum[j % 7]);
	}
}
