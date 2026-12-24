import * as T from "three";
import { firstSummon } from "./summon/first-summon";
import { summonUltimates } from "./summon/summon-ultimates";
import { dragon, phoenix } from "./ultimate-creatures";
import { illumination } from "./ultimate-illumination";
import {
	cos,
	fract,
	hash,
	offset,
	orbit,
	PI,
	palette,
	sin,
	step,
	V,
} from "./ultimate-palette";
import { rangedUltimates } from "./ultimate-ranged";

export const ultimateColors = [
	0xffb624, 0xa264ff, 0x24bbff, 0x63ffe1, 0xff162b, 0x65dcff, 0xe542ff,
	0xff590b, 0xff791d, 0x19e7dc, 0xb670ff, 0x61ff86, 0xff60ae, 0x78ffda,
	0xffa52c, 0xff4a2e, 0xbfe6ff, 0x2fd8a8, 0xffd25e, 0x8fc8ff, 0xffc02e,
	0x4fb0ff, 0xffd23f, 0x9a6bff, 0xf0c878, 0x5dff9a, 0x9fe8ff, 0x8dff6a,
	0x8a7bff, 0xffb42a, 0xffc94a, 0x5fdc62, 0xff9a80, 0xff8f2a, 0x3fc4ff,
	0x3fe0c8, 0x3a7dff, 0x4fe0e0, 0xff9d3a, 0xff6ac8, 0xffbe3c, 0xa9b8d8,
	0xffd98a, 0xc98bff, 0x9fe6ff, 0xff6f2e, 0xffc02a,
];

export function ultimateEffects(scene: T.Scene) {
	const root = new T.Group();
	scene.add(root);
	root.visible = false;
	const fx = palette(root);
	const ranged = rangedUltimates(root, fx);
	const summon = summonUltimates(root, fx);
	const illuminate = illumination(scene, fx);
	const { segment, glow, glyph, blood, hole } = fx;
	const sky = new T.Mesh(
		new T.PlaneGeometry(2, 2),
		new T.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			depthTest: false,
			uniforms: { power: { value: 0 }, phase: { value: 0 } },
			vertexShader:
				"varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,1.,1.);}",
			fragmentShader: `varying vec2 q;uniform float power,phase;
				void main(){
				  vec2 p=q*vec2(5.,16.);
				  float h=p.y+.63*sin(1.8*p.x+phase*3.)+.4*sin(3.*p.x-1.4*p.y+phase*7.);
				  float cloud=.12*sin(h)+.07*sin(h*2.4+phase*5.)+.04*cos(p.x*7.+h*4.);
				  gl_FragColor=vec4(.42+.28*q.y+cloud,.002,.047,power*(.18+.69*smoothstep(.22,.95,q.y)));
				}`,
		}),
	);
	sky.frustumCulled = false;
	sky.renderOrder = -4;
	root.add(sky);
	function blade(tip: T.Vector3, base: T.Vector3, r: number, color: number) {
		const grip = base.clone().lerp(tip, -0.28);
		const cross = new V().subVectors(base, tip).normalize();
		cross.set(cross.y, -cross.x, 0).multiplyScalar(0.2 * r);
		segment(tip, base, r * 0.055, 0xfff8dc);
		segment(base.clone().add(cross), base.clone().sub(cross), 0.044 * r, color);
		segment(base, grip, 0.041 * r, color);
		glow(tip, grip, 0.18 * r, color, 0.92);
	}
	function draw(
		id: number,
		t: number,
		source: T.Vector3,
		target: T.Vector3,
		caster: T.Vector3,
		{ cyber = false, miss = false, contested = false } = {},
	) {
		root.visible = id >= 0 && t > 0 && t < 1;
		if (!root.visible) {
			illuminate(0, source, target, target, 0, true);
			return;
		}
		const color = ultimateColors[id],
			charge = step(t, 0, 0.32),
			fade = 1 - step(t, 0.78, 1),
			age = step(t, 0.68, 1),
			fly = step(t, 0.42, 0.68);
		const center = target.clone();
		const foot = offset(center, 0, 0.045 - center.y);
		const dir = Math.sign(target.x - caster.x) || 1;
		// Leave contrast for the two-tone core as the two spells overlap.
		const meet = contested ? step(t, 0.46, 0.645) : 0;
		const mix = 1 - 0.8 * meet;
		fx.reset(t, fade * mix, color);
		illuminate(t, source, center, foot, color, miss);
		if (cyber && t > 0.42 && t < 0.68) {
			const beam = sin(PI * fly);
			const point = source.clone().lerp(center, Math.min(1, fly * 2.6));
			for (const side of [-1, 1]) {
				const base = offset(source, 0, 0.24 * side, 0.14 * side);
				glow(base, point, 0.14 * beam, dir > 0 ? 0x00eaff : 0xff1977, 1.6);
				segment(base, point, 0.018 * beam, 0xffffff);
			}
		}
		if (id === 0) {
			glyph(offset(center, 0, 2.64), 2.54 * charge, charge * (1 - age));
			fx.snow(foot, 2.65 * charge, 0.66 * charge * fade);
			// A central execution blade reaches the victim on the contact beat.
			const hero = offset(center, 0, 3.64 * (1 - fly) - 0.6);
			const scale = charge * (1 - step(t, 0.69, 0.9));
			blade(hero, offset(hero, 0, 2.45 * scale), scale * 2.1, color);
			glow(hero, offset(hero, 0, 4.6), 0.64 * scale, color, fly * 0.69);
			for (let i = 0; i < 224; i++) {
				const delay = 0.28 * hash(i);
				const f = step(t, 0.42 + delay, 0.6 + delay);
				const r = 0.5 + Math.sqrt(hash(i + 571)) * 1.87;
				const h = 3.22 + hash(i + 77) * 2.12;
				const tip = orbit(foot, 2.4 * i, r, h * (1 - f) - 0.09);
				const size =
					(0.51 + hash(i + 13) * 0.54) *
					step(t, 0.18 + 1.45 * delay, 0.38 + 1.1 * delay) *
					(1 - step(t, 0.61 + delay, 0.72 + delay));
				blade(tip, offset(tip, -0.13 * dir * size, size), size, color);
				if (f > 0 && f < 1)
					glow(
						tip,
						offset(tip, -0.16 * dir, 1.7 * size),
						0.11,
						color,
						0.54 * sin(f * PI),
					);
			}
		}
		if (id === 1) {
			const pull = charge * (1 - step(t, 0.56, 0.685));
			hole(center, pull * 2.48, Math.min(1, pull * 2));
			for (let i = 0; i < 325; i++) {
				const f = fract(hash(i) + t * 1.47);
				const p = orbit(
					center,
					i + f * 6,
					3.7 * (1 - f),
					(0.5 - hash(i + 38)) * 2.6 * (1 - f),
				);
				const w = sin(f * PI) * pull * step(1 - f, 0.14, 0.38);
				if (i % 5 === 0)
					segment(
						p,
						offset(p, 0.13 * w, 0.26 * w, 0.08 * w),
						w * 0.135,
						0x715781,
					);
				else
					glow(
						p,
						orbit(p, i + f * 6 + PI / 2, 0.28 * w, 0.025),
						0.042 * w,
						color,
						1.8,
					);
			}
		}
		if (id === 2) dragon(fx, t, caster, target);
		if (id === 3 || id === 4) {
			const red = id === 4;
			if (red) {
				sky.visible = true;
				sky.material.uniforms.power.value = charge * fade;
				sky.material.uniforms.phase.value = t;
				blood(
					offset(center, -dir * 1.12, 2.28, -2.1),
					2.1 * charge,
					charge * fade,
				);
			} else {
				fx.clock(
					offset(center, 0, 0, -0.12),
					2.12 * charge,
					charge * (1 - age),
				);
				for (let i = 0; i < 60; i++) {
					const a = (i * PI) / 30;
					const tick = (r: number) =>
						offset(center, r * cos(a) * charge, r * sin(a) * charge);
					glow(
						tick(i % 5 === 0 ? 1.27 : 1.48),
						tick(1.62),
						0.055,
						color,
						1 - age,
					);
				}
			}
			for (let i = 0; i < (red ? 1 : 14); i++) {
				const start = red ? 0.42 : 0.34 + i * 0.02;
				const show = step(t, start, start + (red ? 0.22 : 0.052));
				if (!show) continue;
				const a = red ? -0.51 : hash(i) * PI;
				const radius = red ? 4.2 : 1.48 + hash(i + 24);
				function cut(u: number) {
					const x = 2 * u - 1;
					return offset(
						center,
						dir * radius * x * cos(a),
						radius * x * sin(a) + (red ? 0.98 * x * x : hash(i + 3) - 0.5),
						0.25 + sin(PI * u) * 0.27,
					);
				}
				for (let k = 0; k < 32; k++) {
					const u = k / 32;
					const p = cut(u * show),
						q = cut((u + 0.035) * show);
					const w =
						(red ? 0.92 : 0.133) *
						sin((u + 0.015) * PI) *
						(1 - age) *
						Math.sqrt(show);
					glow(p, q, w, color, red ? 1.76 : 1.19);
					glow(p, q, w * 0.22, 0xfff5ff, red ? 1.32 : 0.78);
					if (red) {
						for (const side of [-1, 1]) {
							const shift = side * w * (0.31 + 0.09 * sin(u * 16 + t * 17));
							glow(
								offset(p, 0, shift),
								offset(q, 0, shift),
								0.114 * w,
								color,
								1.56,
							);
							const shard = sin(k * 17 + t * 8) * w;
							glow(
								p,
								offset(p, shard * dir * 0.55, shard * side, 0.23),
								0.068 * w,
								0xff561b,
								0.84,
							);
						}
					}
				}
			}
		}
		if (id === 5) {
			fx.snow(foot, 2.36 * charge, charge * fade);
			for (let i = 0; i < 18; i += contested ? 2 : 1) {
				const a = (i * PI) / 9;
				const r = 1.09 + 0.18 * (i % 2);
				const f = step(t, 0.29 + 0.21 * hash(i), 0.49 + 0.21 * hash(i));
				const h = f * (2.13 + hash(i + 4) * 1.51);
				const tip = orbit(foot, a, r - 0.31 + age * 1.43, h);
				const base = orbit(foot, a, r, -0.64);
				segment(base, tip, 0.25 * f, i % 2 ? 0x115ac9 : 0x2294cf);
				glow(base, tip, 0.47 * f, color, 0.25);
				for (let j = 0; j < 4; j++) {
					const splinter = orbit(
						tip,
						a + j * 1.52,
						0.33 * f,
						-f * (0.56 + hash(j + i)),
					);
					const edge = base.clone().lerp(tip, 0.33);
					segment(edge, splinter, 0.067 * f, 0x59cbfe);
					glow(splinter, tip, 0.052 * f, 0xcfffff, 0.83);
				}
				segment(
					orbit(foot, a + 0.17, r + 0.17, -0.1),
					orbit(tip, a, 0.45, -0.79),
					0.114 * f,
					0xdbffff,
				);
			}
		}
		if (id === 6) {
			const portal = offset(caster, dir * 0.53, 1.91, -0.58);
			fx.gate(portal, 2.34 * charge, charge * (1 - age));
			for (let i = 0; i < 16; i++) {
				let p = portal;
				for (let j = 1; j <= 9; j++) {
					const a = i * 2.4 + 0.16 * hash(i * 9 + j);
					const q = offset(
						portal,
						cos(a) * j * 0.33 * charge,
						sin(a) * j * 0.33 * charge,
						0.3,
					);
					glow(p, q, 0.11 * (1 - j * 0.088), color, 1.66);
					p = q;
				}
			}
			for (let i = 0; i < 46; i++) {
				const a = i * 2.4;
				const start = offset(
					portal,
					cos(a) * 0.84 * charge,
					sin(a) * 1.37 * charge,
					0.35,
				);
				const end = orbit(center, a, 0.57, hash(i) - 0.5);
				const f = step(t, 0.42 + 0.18 * hash(i), 0.68 + 0.18 * hash(i));
				const tip = start.clone().lerp(end, f);
				const size =
					charge * (1 - step(t, 0.69 + 0.18 * hash(i), 0.78 + 0.18 * hash(i)));
				const base = tip
					.clone()
					.addScaledVector(start.sub(end).normalize(), size);
				blade(tip, base, size, color);
				glow(
					tip,
					base.clone().lerp(tip, -1.2),
					0.21,
					color,
					0.78 * sin(f * PI),
				);
			}
		}
		if (id === 7) phoenix(fx, t, caster, target);
		if (id >= firstSummon)
			summon.draw(id, {
				t,
				clock: t * 6,
				source,
				target: center,
				foot,
				caster,
				dir,
				// A solid body turns into a grey ghost when it fades as far as light does.
				opacity: fade * (1 - 0.3 * meet),
				contested,
				miss,
			});
		else if (id >= 8) ranged(id, t, source, center, dir, fly);
		if (!miss && t >= 0.68) {
			const burst = Math.sqrt(age);
			for (let i = 0; i < 160; i++) {
				const a = i * 2.4;
				const d = new V(cos(a), hash(i) * 2 - 0.72, sin(a)).multiplyScalar(
					0.9 + hash(i + 45) * 2.43,
				);
				glow(
					center.clone().addScaledVector(d, burst * 0.68),
					center.clone().addScaledVector(d, 0.13 + burst),
					0.081 * (1 - age),
					i % 5 ? color : 0xffffff,
					1.17,
				);
			}
		}
	}
	return Object.assign(draw, {
		prepare: summon.prepare,
	});
}
