import { Vector3 } from "three";
import {
	cos,
	fract,
	hash,
	offset,
	orbit,
	PI,
	sin,
	step,
} from "../ultimate-palette";
import { fissure } from "./seal-marks";
import type { Cast, SummonStage } from "./stage";

const green = 0x4dff94,
	pale = 0xc4ffdc,
	mint = 0x9dffe0,
	gold = 0xe8ff9a;

/** A seal of nine long leaves round a knot, inside a ring of cut stubble. */
const leafSeal = `
 float r=length(p);if(r>1.)discard;
 vec2 q=turn(clock*.07)*p;
 float a=atan(q.y,q.x),n=6.2831853/9.;
 float k=floor(a/n+.5),b=a-k*n;
 vec2 l=r*vec2(cos(b),sin(b));
 float u=(l.x-.2)/.62,w=.082*sin(3.14159*clamp(u,0.,1.)*.93+.2)*(1.-.55*u);
 float inside=step(0.,u)*step(u,1.);
 float line=stroke(abs(l.y)-w,.0045)*inside+.8*stroke(l.y,.003)*inside;
 line+=.4*stroke(abs(fract((l.x+abs(l.y)*1.6)*21.)-.5)-.5,.07)*inside*step(abs(l.y),w);
 line+=stroke(r-.2,.006)+stroke(r-.165,.003)+stroke(r-.93,.007)+.7*stroke(r-.865,.003);
 float c=atan(p.y,p.x)-clock*.13;
 float blade=abs(fract(c*14.3239)-.5)*2.;
 line+=.8*smoothstep(.35,.1,blade+(r-.88)*9.)*step(.87,r)*step(r,.93);
 // The knot in the middle has three strands.
 float t=atan(q.y,q.x);
 for(int j=0;j<3;j++)line+=.6*stroke(r-.1-.045*sin(t*3.+float(j)*2.0944),.006);
 float haze=.24*exp(-abs(r-.55)*5.)+.25*exp(-r*3.);
 float open=1.-smoothstep(age*1.3-.15,age*1.3,r);
 emit(tint*(line+haze)+.4*line*line,open);
`;

/** Two crescents that cross on the enemy. The second one follows the first. */
const crossCut = `
 float glow=0.,core=0.,fine=0.;
 for(int j=0;j<2;j++){
  float s=j==0?1.:-1.;
  vec2 q=turn(.62)*vec2(p.x*s,p.y);
  float bow=1.-q.x*q.x;
  float y=q.y-.2*bow+.1;
  float at=clamp((age-.09*float(j))/.13,0.,1.);
  float drawn=smoothstep(at*2.1-1.,at*2.1-1.12,q.x);
  float body=pow(max(0.,bow),1.4)*drawn,cool=smoothstep(.1,.62,age);
  float w=.062*body*(1.-.86*cool);
  // Sharp outside, torn into strands of grass inside.
  float d=y>0.?y:-y*.34;
  core+=body*(1.-smoothstep(w*.5,w,d));
  glow+=body*exp(-abs(y)*(11.+16.*cool));
  float strand=noise3(vec3(q.x*3.+s,y*46.,s*7.));
  fine+=body*smoothstep(.56,.8,strand)*smoothstep(-.34,-.02,y)*step(y,0.)*(1.-cool);
 }
 emit(tint*(glow*.75+fine*.55)+core*vec3(.9,1.,.94),1.-smoothstep(.35,.8,age));
`;

/** Mown ground: swaths of stubble that curve out of the place where the sweeps met. */
const mown = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x),reach=1.-pow(1.-clamp(age*2.2,0.,1.),3.);
 float swirl=a+r*1.9;
 float arm=abs(fract(swirl*.6366198)-.5)*2.;
 float swath=smoothstep(.05,.45,arm);
 float line=fract(swirl*19.0986+.35*noise3(vec3(p*7.,1.)));
 float stub=smoothstep(.36,.12,abs(line-.5))*smoothstep(.2,.65,noise3(vec3(r*30.,floor(swirl*19.0986),2.)));
 float rim=stroke(arm-.05,.025)*step(.1,r);
 float edge=smoothstep(reach,reach-.12,r)*smoothstep(.04,.16,r)*(1.-.75*r);
 float front=exp(-abs(r-reach)*24.)*(1.-smoothstep(.2,.5,age));
 float cool=1.-smoothstep(.15,.9,age);
 emit(tint*(stub*swath*.9+rim*1.1+.12)*edge*(.3+.7*cool)+(tint+.25)*front,1.-smoothstep(.65,1.,age));
`;

export interface LeafCurve {
	/** Points from the root of the leaf to its tip. */
	points: readonly Vector3[];
	/** Across the leaf at each point, as long as its half-width. */
	across: readonly Vector3[];
	/** 1 while the leaf rings, then fading. */
	ring: number;
}
/** The line that the middle of one sweep follows, from 0 to 1. */
export type Sweep = (group: number, u: number, out: Vector3) => Vector3;

export function swordGrassLight({ mark, clouds, streams, fx }: SummonStage) {
	const seal = mark(leafSeal),
		cracks = mark(fissure),
		field = mark(mown),
		cross = mark(crossCut, { flat: false });

	/** A leaf that rings is outlined, and the note runs from its sheath to its point. */
	function ringing(curves: readonly LeafCurve[]) {
		for (const [i, { points, across, ring }] of curves.entries()) {
			if (ring > 0.01)
				for (const side of [-1, 1])
					streams.add(
						points.map((p, k) =>
							p.clone().addScaledVector(across[k], 1.12 * side),
						),
						(u) => 0.035 + 0.1 * ring * sin(PI * u),
						side > 0 ? pale : green,
						1.5 * ring,
						i / 9,
					);
			const tip = points[points.length - 1];
			if (ring > 0.02) fx.aura(tip, 0.12 + 0.5 * (1 - ring), 1.1 * ring);
		}
	}

	/** Motes of pollen rise round the plant and breathe light into the hand. */
	function pollen({ t, clock }: Cast, root: Vector3, power: number) {
		if (power <= 0) return;
		for (let i = 0; i < 54; i++) {
			const f = fract(hash(i) + t * 1.7);
			const a = i * 2.4 + f * 2.2;
			clouds.add(
				orbit(
					root,
					a,
					0.35 + 1.9 * hash(i + 4) * (0.4 + f),
					0.1 + 4.6 * f * (0.4 + 0.6 * hash(i + 9)),
				),
				0.018 + 0.03 * hash(i + 6),
				i % 3 ? green : gold,
				1.6 * sin(PI * f) * power,
				{ fire: 1, seed: hash(i + 2), spin: clock },
			);
		}
		for (let i = 0; i < 14; i++) {
			const f = fract(hash(i + 70) + t * 1.2);
			clouds.add(
				orbit(root, i * 2.4, 0.5 + 0.9 * f, 0.1 + 0.3 * f),
				0.4 + 0.3 * f,
				0x2f9c62,
				0.26 * sin(PI * f) * power,
				{ seed: hash(i + 80), stretch: 0.5 },
			);
		}
	}

	/** Every sweep drags a sheet of light behind it. */
	function wakes(t: number, sweep: Sweep) {
		for (let group = 0; group < 4; group++)
			for (let k = 0; k < 3; k++) {
				const head = Math.min(1, (t - 0.435 - 0.012 * k) / 0.215);
				const tail = Math.max(0, (t - 0.53 - 0.012 * k) / 0.2);
				if (head <= 0.02 || tail >= 1) continue;
				const spread = 0.24 * (k - 1);
				streams.add(
					Array.from({ length: 24 }, (_, n) => {
						const u = tail + (head - tail) * (n / 23);
						const p = sweep(group, u, new Vector3());
						p.y += spread * (group === 3 ? 0.12 : 0.8) * sin(PI * u);
						p.z += spread * (group === 3 ? 1.9 : 0.8) * sin(PI * u);
						return p;
					}),
					(u) => (k === 1 ? 0.2 : 0.1) * (0.25 + 0.75 * u),
					k === 1 ? green : k ? mint : gold,
					(k === 1 ? 1.25 : 0.85) * (1 - tail),
					hash(group * 3 + k),
				);
			}
	}

	/** Contact: the sweeps cross in the enemy and mow everything round them. */
	function impact({ target, foot, dir }: Cast, after: number) {
		const age = Math.min(1, after * 1.25);
		cross({
			at: offset(target, 0, 0.05, 0.25),
			size: 2.9,
			strength: 1,
			age,
			spin: dir > 0 ? 0 : PI,
			color: green,
		});
		field({
			at: offset(foot, 0, 0.016),
			size: 3,
			strength: 0.95,
			age: after,
			color: 0x37e07c,
		});
		const spread = 1 - (1 - after) ** 3;
		for (let i = 0; i < 40; i++) {
			const a = i * 2.4;
			const r = (0.4 + 1.9 * hash(i + 14)) * spread;
			clouds.add(
				offset(
					foot,
					r * cos(a),
					0.12 + (0.35 + 1.3 * hash(i + 3)) * after * (1.6 - after),
					r * sin(a),
				),
				0.22 + 0.42 * spread * hash(i + 5),
				i % 3 ? 0x3fae72 : pale,
				0.42 * (1 - step(after, 0.1, 0.75)),
				{ fire: i % 3 ? 0.25 : 1, seed: hash(i + 71), spin: a },
			);
		}
	}

	return (
		cast: Cast,
		root: Vector3,
		curves: readonly LeafCurve[],
		sweep: Sweep,
	) => {
		const { t, contested, miss } = cast;
		const out = contested ? step(t, 0.68, 0.76) : step(t, 0.82, 0.97);
		const power = step(t, 0.02, 0.16) * (1 - out);
		seal({
			at: offset(root, 0, 0.014),
			size: 2.25,
			strength: 0.95 * power,
			age: step(t, 0, 0.17),
			color: 0x3dff8e,
		});
		cracks({
			at: offset(root, 0, 0.018),
			size: 1.75,
			strength: 0.9 * power,
			// The crack opens and then stays hot as long as the plant stands.
			age: 0.24 * step(t, 0, 0.1) + 0.6 * out,
			color: 0x4bff9a,
		});
		ringing(curves);
		pollen(cast, root, power * (1 - 0.5 * step(t, 0.45, 0.6)));
		wakes(t, sweep);
		if (!miss && !contested && t >= 0.655)
			impact(cast, Math.max(0, (t - 0.655) / 0.33));
	};
}
