import { Matrix4, Vector3 } from "three";
import { cos, hash, offset, orbit, PI, sin, step } from "../ultimate-palette";
import { sculpted, swarm } from "./figure";
import { glassShape } from "./heavenly-tribulation-body";
import {
	blue,
	type Lightning,
	nine,
	violet,
	white,
} from "./heavenly-tribulation-bolts";
import { fissure } from "./seal-marks";
import type { Cast, SummonStage } from "./stage";

/** Sentence written on the ground under the condemned: rings, signs and a jagged star. */
const verdict = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 float line=stroke(r-.97,.006)+stroke(r-.76,.004)+.7*stroke(r-.33,.004);
 float count=22.,b=(a-clock*.16)*count/6.28318,cell=mod(floor(b),count);
 vec2 g=vec2((fract(b)-.5)*2.*(.865*3.1416/count)/.075,(r-.865)/.075);
 float d=9.;
 for(int k=0;k<5;k++){
  float h=hash1(vec3(cell,float(k),8.)),m=hash1(vec3(cell,float(k)+1.,8.));
  vec2 s=vec2(mod(floor(h*9.),3.)-1.,floor(h*3.)-1.)*.7,e=vec2(mod(floor(m*9.),3.)-1.,floor(m*3.)-1.)*.7,w=e-s;
  d=min(d,length(g-s-w*clamp(dot(g-s,w)/max(dot(w,w),.001),0.,1.)));
 }
 line+=1.-smoothstep(.1,.22,d);
 // Nine crooked rays between the rings.
 float n=(a+clock*.1)*9./6.28318;
 float bend=.16*(abs(fract(r*7.)-.5)*2.-.5);
 line+=stroke((fract(n)-.5+bend)*r*.7,.011)*smoothstep(.33,.36,r)*smoothstep(.76,.73,r);
 float open=1.-smoothstep(age*1.2-.15,age*1.2,r);
 emit(tint*(line+.16*exp(-abs(r-.8)*8.)+.2*exp(-r*4.))+.35*line*line,open);
`;

/** Ground melted to glass: facets that cool from white through violet, with fire between them. */
const crater = `
 float r=length(p);if(r>1.)discard;
 float edge=r+.12*(noise3(vec3(p*6.,1.))-.5);
 if(edge>.92)discard;
 // Facets are the cells of points scattered over the ground.
 vec2 q=p*(7.-3.*r),cell=floor(q);
 float near=9.,second=9.,own=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  vec2 o=cell+vec2(x,y);
  vec2 f=o+vec2(hash1(vec3(o,1.)),hash1(vec3(o,2.)))-q;
  float d=dot(f,f);
  if(d<near){second=near;near=d;own=hash1(vec3(o,3.));}else second=min(second,d);
 }
 float seam=sqrt(second)-sqrt(near);
 float heat=exp(-age*4.2)*(1.-.55*r)+.12*(1.-age);
 float crack=1.-smoothstep(.015,.085,seam);
 float glint=pow(.5+.5*sin(own*40.+dot(p,vec2(9.,5.))+clock*1.4),12.);
 vec3 glass=vec3(.035,.04,.1)+tint*.2*own+vec3(.55,.62,1.)*glint*.5;
 vec3 molten=mix(tint,vec3(1.,.96,1.),smoothstep(.35,1.,heat));
 vec3 c=mix(glass,molten*1.25,clamp(heat*1.5-.35*own,0.,1.));
 c+=molten*crack*(.55+1.1*heat)*(.7+.3*sin(clock*9.+own*20.));
 c+=vec3(.75,.8,1.)*exp(-abs(edge-.86)*42.)*(1.-age)*1.2;
 emit(c,smoothstep(.92,.86,edge)*(1.-smoothstep(.7,1.,age)));
`;

/** Where the finger is, for the lightning that clothes it. */
export interface Finger {
	tip: Vector3;
	/** A point of the finger from knuckle to tip, by angle and lift above the skin. */
	on(f: number, angle: number, lift: number): Vector3;
}

export function tribulationStrike(stage: SummonStage, bolts: Lightning) {
	const { mark, clouds, streams, fx, layer } = stage;
	const seal = mark(verdict),
		pit = mark(crater, { additive: false }),
		cracks = mark(fissure);
	const glass = swarm(layer, sculpted("storm glass", glassShape), 30, {
		tint: 0x8f8cff,
		rim: 0xf0f2ff,
		grain: 1.6,
		relief: 0.5,
	});
	const [matrix, lean] = [new Matrix4(), new Matrix4()];
	const size = new Vector3();

	/** Arcs crawl over the finger and gather at its tip. */
	function clothe({ t }: Cast, finger: Finger, form: number) {
		if (form <= 0.02) return;
		const charge = step(t, 0.36, 0.64);
		for (let k = 0; k < 7; k++) {
			const beat = Math.floor(t * 32 + k * 0.37);
			const n = k * 23 + beat * 5;
			const start = hash(n) * 2 * PI;
			const from = 0.75 * hash(n + 1) - 0.1;
			const wind = (hash(n + 2) > 0.5 ? 1 : -1) * (1.6 + 2.4 * hash(n + 3));
			streams.add(
				Array.from({ length: 11 }, (_, i) => {
					const u = i / 10;
					const jolt = (hash(n + i * 3) - 0.5) * 0.7;
					return finger.on(
						Math.min(1, from + (0.35 + 0.3 * hash(n + 4)) * u),
						start + wind * u + jolt,
						0.018 + 0.03 * sin(PI * u) + 0.02 * hash(n + i),
					);
				}),
				(u) => 0.06 * (1 - 0.4 * u),
				k % 3 ? violet : white,
				(0.55 + 0.6 * charge) * form * bolts.flicker(t, k + 20, 60),
				k / 7,
			);
		}
		// Bolts reach from the arm into the cloud above.
		const glow = charge * form * (1 - step(t, 0.7, 0.76));
		clouds.add(finger.tip, 0.5 + 0.18 * sin(t * 90), 0x7a7dff, 0.8 * glow, {
			fire: 1,
			seed: 0.4,
			spin: t * 12,
		});
		clouds.add(finger.tip, 0.26, white, 0.9 * glow, {
			fire: 1,
			seed: 0.8,
			spin: -t * 15,
		});
		for (let k = 0; k < 6; k++) {
			const a = k * 1.05 + t * 14;
			const long = (0.35 + 0.35 * hash(k + Math.floor(t * 40))) * glow;
			bolts.bolt(
				finger.tip,
				offset(
					finger.tip,
					long * cos(a),
					long * sin(a) * 0.7,
					long * sin(a + 1),
				),
				{
					width: 0.04,
					color: k % 2 ? violet : blue,
					strength: 0.9 * glow,
					seed: k * 9 + Math.floor(t * 40),
					detail: 3,
					forks: 0,
				},
			);
		}
	}
	/** Leaders climb from the ground to meet the finger, as they do before every strike. */
	function warn({ t, foot, contested }: Cast, finger: Finger) {
		seal({
			at: offset(foot, 0, 0.018),
			size: 2.15,
			strength: contested
				? 0
				: 1.05 * step(t, 0.24, 0.42) * (1 - step(t, 0.68, 0.72)),
			age: step(t, 0.24, 0.46),
			color: 0x7f78ff,
		});
		const reach = step(t, 0.5, 0.665) * (1 - step(t, 0.68, 0.69));
		if (reach <= 0 || contested) return;
		for (let k = 0; k < 6; k++) {
			const n = k * 31 + Math.floor(t * 36 + k * 0.5);
			const base = orbit(foot, k * 1.05 + 0.4, 0.5 + 1.2 * hash(k + 3), 0.03);
			const top = base.clone().lerp(finger.tip, 0.25 + 0.5 * reach);
			bolts.bolt(base, top, {
				width: 0.055,
				color: k % 2 ? 0x74b8ff : violet,
				strength: 0.95 * reach * bolts.flicker(t, k + 33),
				seed: n,
				detail: 3,
				forks: 1,
				jag: 0.2,
			});
		}
	}
	/** Pillar of tribulation light with bolts that fork out of the cloud. */
	function pillar({ t, target, foot }: Cast, heart: Vector3) {
		const live = step(t, 0.676, 0.688) * (1 - step(t, 0.76, 0.87));
		if (live <= 0) return;
		const top = heart.y + 0.3;
		const wide =
			(0.5 + 0.35 * step(t, 0.68, 0.71)) * (1 - 0.85 * step(t, 0.74, 0.87));
		const column = (
			x: number,
			z: number,
			w: number,
			color: number,
			power: number,
			seed: number,
		) => {
			const line = Array.from({ length: 12 }, (_, i) => {
				// Held at both ends, where ribbons fade.
				const u = Math.max(0, Math.min(1, (i - 1) / 7));
				return new Vector3(
					target.x +
						x * (1 + 0.5 * (1 - u)) +
						0.03 * sin(u * 30 + t * 200 + seed * 9),
					top + (foot.y - top) * u,
					target.z + z,
				);
			});
			streams.add(line, () => w, color, power * live, seed);
		};
		column(0, 0, wide * 1.7, 0x5a50ff, 0.9, 0.1);
		column(0, 0, wide, 0x9fa6ff, 1.1, 0.5);
		column(0, 0.02, wide * 0.42, white, 1.4, 0.9);
		for (let k = 0; k < 6; k++) {
			const a = k * 1.05 + t * 30;
			column(wide * cos(a), wide * sin(a), 0.07, nine[(k * 2) % 9], 0.8, k / 6);
		}
		// Nine colours wind round the light.
		for (const [k, color] of nine.entries())
			streams.add(
				Array.from({ length: 22 }, (_, i) => {
					const u = i / 21;
					const a =
						k * 0.7 + (k % 2 ? 1 : -1) * (u * (4 + 6 * hash(k + 2)) - t * 60);
					const r =
						wide * (1.05 + 0.45 * u * u + 0.35 * hash(k + 6)) +
						0.06 * sin(u * 23 + k * 4 + t * 90);
					return new Vector3(
						target.x + r * cos(a),
						foot.y + (top - foot.y) * (1 - u),
						target.z + r * sin(a),
					);
				}),
				() => 0.045,
				color,
				0.85 * live,
				k / 9,
			);
		for (let k = 0; k < 4; k++) {
			const n = k * 57 + Math.floor(t * 34 + k * 0.3);
			const a = hash(n) * 2 * PI;
			bolts.bolt(
				offset(heart, 1.6 * cos(a), 0.6 * sin(a), 1.3 * sin(a)),
				k ? orbit(foot, a + 0.6, 0.5 + 1.8 * hash(n + 1), 0.02) : target,
				{
					width: k ? 0.12 : 0.2,
					color: k % 2 ? 0x6f9dff : violet,
					strength: 1.2 * live * bolts.flicker(t, k + 80),
					seed: n,
					strikes: true,
				},
			);
		}
	}
	/** The ground melts, glass stands up and arcs creep outwards. */
	function scar({ t, foot, clock, opacity }: Cast) {
		const after = Math.max(0, (t - 0.68) / 0.31);
		const fade = 1 - step(t, 0.92, 0.985);
		pit({
			at: offset(foot, 0, 0.012),
			size: 2.35 * step(after, -0.05, 0.12),
			strength: fade,
			age: after,
			color: 0x7a6cff,
		});
		cracks({
			at: offset(foot, 0, 0.02),
			size: 3.1,
			strength: 1.1 * fade,
			age: after,
			color: 0x8a86ff,
		});
		for (let k = 0; k < 11; k++) {
			const live = (1 - step(after, 0.45, 0.95)) * bolts.flicker(t, k + 44, 60);
			if (live < 0.03) continue;
			const n = k * 19 + Math.floor(t * 26 + k * 0.3);
			const a = k * 0.571 + 0.5 * (hash(n) - 0.5);
			const from = 0.3 + 1.3 * step(after, 0, 0.5) * hash(n + 1);
			const long = 0.7 + 1.1 * hash(n + 2);
			// They hop over the ground in low arches.
			streams.add(
				Array.from({ length: 12 }, (_, i) => {
					const u = i / 11;
					return orbit(
						foot,
						a + 0.55 * (hash(n + i * 5) - 0.5) * (0.4 + u),
						from + long * u,
						0.05 +
							0.16 * Math.abs(sin(u * PI * 2)) * hash(n + 9) +
							0.05 * hash(n + i),
					);
				}),
				(u) => 0.05 * (1 - 0.5 * u),
				k % 3 === 0 ? white : k % 2 ? 0x7fa8ff : violet,
				1.15 * live,
				k / 11,
			);
		}
		glass.begin();
		for (let i = 0; i < 27; i++) {
			const h = hash(i + 90);
			const grow =
				step(t, 0.685 + 0.02 * h, 0.72 + 0.03 * h) *
				(1 - step(t, 0.9 + 0.04 * h, 0.965));
			if (grow <= 0) continue;
			const a = (i / 27) * 2 * PI + 0.3 * h;
			const r = i % 3 ? 1.55 + 0.35 * h : 0.85 + 0.3 * h;
			const s = (0.34 + 0.62 * hash(i + 7)) * (i % 3 ? 1 : 0.62);
			matrix
				.makeRotationY(-a)
				.multiply(lean.makeRotationZ(-0.45 - 0.35 * h))
				.scale(size.set(s * 0.85, s * grow, s * 0.85))
				.setPosition(orbit(foot, a, r, 0));
			glass.add(matrix);
		}
		glass.show({
			clock,
			form: 1,
			opacity,
			spirit: 0.15 + 0.5 * step(t, 0.88, 0.96),
			heat: 0.55 * (1 - step(after, 0.08, 0.4)),
		});
	}
	/** Shock rings, smoke with fire inside and thrown sparks. */
	function burst({ t, target, foot }: Cast) {
		const after = Math.max(0, (t - 0.68) / 0.3);
		const out = 1 - (1 - after) ** 3;
		for (let k = 0; k < 4; k++) {
			const age = Math.max(0, after - 0.06 * k) / (1 - 0.06 * k);
			if (age <= 0) continue;
			const r = (3.9 - 0.6 * k) * (1 - (1 - age) ** 2.8);
			streams.add(
				Array.from({ length: 49 }, (_, i) => {
					const a = (i / 48) * 2 * PI;
					const jolt = 1 + 0.05 * (hash(i * 3 + k + Math.floor(t * 40)) - 0.5);
					return offset(
						foot,
						r * jolt * cos(a),
						0.1 + 0.55 * k * age,
						r * jolt * sin(a),
					);
				}),
				() => 0.24 * (1 - age) + 0.012,
				k % 2 ? 0x74b8ff : violet,
				1.05 * (1 - age),
				k,
			);
		}
		for (let i = 0; i < 70; i++) {
			const h = hash(i + 14);
			const a = i * 2.4;
			const r = (0.3 + 2.5 * h) * out;
			const hot = i % 3 === 0;
			clouds.add(
				orbit(
					foot,
					a,
					r,
					0.2 + (0.4 + 1.6 * hash(i + 3)) * out * (1.15 - 0.6 * h),
				),
				(0.3 + 0.45 * hash(i + 2)) * (0.6 + 0.9 * out),
				hot ? 0x7c74ff : i % 2 ? 0x2a2c50 : 0x14162e,
				(hot ? 0.55 : 0.5) * (1 - step(after, 0.12, 0.6 + 0.35 * h)),
				{ fire: hot ? 1 : 0, seed: h, spin: a, stretch: 0.9 },
			);
		}
		for (let i = 0; i < 84; i++) {
			const h = hash(i + 200);
			const f = Math.min(1, after / (0.45 + 0.5 * h));
			if (f >= 1) continue;
			const y = 1 - 1.5 * hash(i + 31);
			const flat = Math.sqrt(Math.max(0, 1 - y * y));
			const d = new Vector3(flat * cos(i * 2.4), y, flat * sin(i * 2.4));
			const run = (1.2 + 2.6 * h) * (1 - (1 - f) ** 2.4);
			const p = target.clone().addScaledVector(d, run);
			p.y -= 1.5 * f * f;
			if (p.y < foot.y) continue;
			fx.glow(
				p,
				p.clone().addScaledVector(d, 0.24 * (1 - f) + 0.03),
				0.022 * (1 - f) + 0.006,
				i % 5 ? 0xaab8ff : nine[i % 9],
				1.7,
			);
		}
	}
	return (cast: Cast, heart: Vector3, finger: Finger, form: number) => {
		clothe(cast, finger, form);
		warn(cast, finger);
		if (cast.miss || cast.contested || cast.t < 0.676) return;
		pillar(cast, heart);
		scar(cast);
		burst(cast);
	};
}
