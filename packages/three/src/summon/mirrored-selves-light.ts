import { CatmullRomCurve3, type Vector3 } from "three";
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
import {
	ages,
	type Plan,
	selves,
	shatters,
	steps,
} from "./mirrored-selves-motion";
import type { Cast, SummonStage } from "./stage";

const ice = 0x8fe4ff,
	white = 0xf2fbff;

/** Three dials turn against each other: what was, what is and what will be. */
const dials = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 vec3 was=vec3(1.,.62,.2),now=vec3(.3,.8,1.),then=vec3(.6,.46,1.);
 float line=0.;vec3 color=vec3(0.);
 for(int j=0;j<3;j++){
  float k=float(j),R=.93-.25*k,turnBy=(j==1?-1.:1.)*clock*(.1+.09*k);
  float n=j==0?60.:j==1?36.:12.;
  float b=a+turnBy;
  float rings=stroke(r-R,.0055)+.7*stroke(r-R+.055,.003);
  float tick=smoothstep(.12,.06,abs(fract(b*n/6.2831853)-.5))*step(R-.05,r)*step(r,R-.012);
  // Small standing mirrors, seven to a dial.
  float s=6.2831853/7.,c=mod(b+s*.5,s)-s*.5;
  vec2 q=r*vec2(cos(c),sin(c))-vec2(R-.14,0.);
  float x=clamp(q.x/.05,0.,1.),w=.034*sqrt(1.-x*x)*step(-.05,q.x);
  float glass=stroke(abs(q.y)-w,.004)*step(abs(q.x),.052)+stroke(abs(q.x+.05),.004)*step(abs(q.y),.034);
  vec3 tone=j==0?was:j==1?now:then;
  color+=tone*(rings+tick*.8+glass*1.2);
 }
 // One hand points to every dial.
 for(int j=0;j<3;j++){
  float k=float(j);
  vec2 q=turn((j==1?-1.:1.)*clock*(.5+.35*k)+k*2.1)*p;
  float reach=.9-.25*k;
  color+=(j==0?was:j==1?now:then)*smoothstep(.012*(1.-q.x/reach)+.003,.0,abs(q.y))*step(0.,q.x)*step(q.x,reach);
 }
 color+=now*.35*exp(-r*7.);
 float open=1.-smoothstep(age*1.25-.12,age*1.25,r);
 emit(color,open);
`;

/** A single cut, as thin as an edge, that opens and closes along its length. */
const cut = `
 float bow=1.-p.x*p.x;if(bow<=0.)discard;
 float y=p.y-.16*bow+.08;
 float front=age*4.-1.;
 float drawn=smoothstep(front,front-.25,p.x)*smoothstep(age*2.2-2.1,age*2.2-1.3,p.x);
 float w=.03*bow*(1.-.7*age);
 float core=1.-smoothstep(w*.4,w,abs(y));
 float glow=exp(-abs(y)*26.)*bow;
 float veil=smoothstep(-.3,0.,y)*step(y,0.)*bow*.28*(.5+noise3(vec3(p.x*4.,y*40.,2.)));
 emit(tint*(glow+veil)+core*1.2,drawn*(1.-smoothstep(.55,1.,age)));
`;

/** The air breaks like a looking-glass where all blades meet. */
const broken = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 float grown=1.-pow(1.-clamp(age*3.,0.,1.),3.);
 // Sectors, each split by straight chords that lean to one side.
 float n=13.,at=a*n/6.2831853;
 float cell=mod(floor(at),n),side=fract(at)-.5;
 float pick=hash1(vec3(cell,3.,1.));
 float line=smoothstep(.5-.0045*n/6.2831853/max(r,.04),.5,abs(side));
 float chord=r*cos(side*6.2831853/n+(pick-.5)*1.1);
 float rung=pow(chord,.75)*4.2+pick*2.;
 float web=abs(fract(rung)-.5);
 line+=smoothstep(.5-.014/max(r,.2),.5,web);
 // Every splinter catches the light at another moment.
 float facet=hash1(vec3(cell,floor(rung+.5),11.));
 float slope=dot(p,vec2(cos(facet*40.),sin(facet*40.)));
 float shine=pow(.5+.5*sin(slope*9.+facet*43.+age*8.),5.);
 vec3 tone=facet<.33?vec3(1.,.66,.26):facet<.66?vec3(.36,.84,1.):vec3(.64,.5,1.);
 float reach=smoothstep(grown,grown-.06,r*(.82+.3*pick));
 float fall=1.-smoothstep(.2,.85,age+.3*facet);
 emit(tone*(shine*.6+.07)*fall+(line*.85+exp(-r*9.)*.7)*(1.-smoothstep(.3,.9,age)),reach*(1.-r*r));
`;

/** Straight cracks spread over the ground, with light below them. */
const split = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x),grown=1.-pow(1.-clamp(age*2.6,0.,1.),3.);
 float line=0.;
 for(int j=0;j<2;j++){
  float n=j==0?9.:16.;
  float t=a*n/6.2831853+.8*noise3(vec3(floor(r*7.)*.7,float(j)*5.,2.))+float(j)*.3;
  float d=abs(fract(t)-.5);
  line+=(j==0?1.:.55)*smoothstep(.5-.02/max(r*n*.16,.05),.5,d)*step(float(j)*.24,r);
 }
 float web=abs(fract(r*6.+1.2*hash1(vec3(floor(a*9./6.2831853),1.,1.)))-.5);
 line+=.6*smoothstep(.46,.5,web)*step(.45,hash1(vec3(floor(a*9./6.2831853),floor(r*6.),4.)));
 float edge=smoothstep(grown,grown-.08,r)*(1.-r);
 float ring=exp(-abs(r-grown)*30.)*(1.-smoothstep(.15,.5,age));
 emit(tint*(line*1.5+.1)*edge+(tint+.3)*ring,1.-smoothstep(.55,1.,age));
`;

export interface Stroke {
	/** Points of the blade over the last moments, from old to new. */
	tip: Vector3[];
	heel: Vector3[];
	color: number;
	/** 1 at the blow, then fading. */
	force: number;
}

/** A ribbon shows every corner, so few points are not enough. */
const smooth = (points: Vector3[], count: number) =>
	new CatmullRomCurve3(points, false, "centripetal").getPoints(count);

export function selvesLight({ mark, clouds, streams, fx }: SummonStage) {
	const seal = mark(dials),
		air = mark(broken, { flat: false }),
		ground = mark(split);
	const cuts = selves
		.filter(({ last }) => !last)
		.map(() => mark(cut, { flat: false }));

	/** Light climbs from all raised blades to one star over the caster. */
	function gather(
		{ t, clock, caster }: Cast,
		tips: readonly (Vector3 | null)[],
	) {
		const power = step(t, 0.32, 0.38) * (1 - step(t, 0.41, 0.45));
		if (power <= 0) return;
		const star = offset(caster, 0, 3.7);
		for (const [i, tip] of tips.entries()) {
			if (!tip) continue;
			const { tint } = ages[selves[i].age];
			const middle = tip.clone().lerp(star, 0.5);
			middle.y += 0.5;
			streams.add(
				smooth([tip, middle, star], 22),
				(u) => 0.05 + 0.05 * sin(PI * u),
				tint,
				1.1 * power,
				i / 7,
			);
			fx.aura(tip, 0.16 * power, 1.1 * power);
			for (let k = 0; k < 5; k++) {
				const f = fract(hash(i * 5 + k) + t * 9);
				clouds.add(
					tip.clone().lerp(star, f),
					0.05 * (1.2 - f),
					tint,
					1.1 * power * sin(PI * f),
					{ fire: 1, seed: hash(k), spin: clock },
				);
			}
		}
		fx.aura(star, 0.55 * power, 1.4 * power);
		clouds.add(star, 0.5 * power, white, 0.9 * power, { fire: 1, spin: clock });
	}

	/** Every passing blow leaves a cut that hangs in the air. */
	function wounds({ t, target, contested, miss }: Cast) {
		let k = 0;
		for (const [i, { hit, last, age, course }] of selves.entries()) {
			if (last) continue;
			const mark = cuts[k++];
			const life = (t - hit + 0.004) / 0.13;
			if (life <= 0 || life >= 1 || contested || miss) continue;
			mark({
				at: offset(target, 0, 0.12 * sin(i * 2.1), 0.3),
				size: 1.75,
				strength: 1.2,
				age: life,
				spin: (course / 180) * PI * 0.7 + (i % 2 ? 0.5 : -0.35),
				color: ages[age].tint,
			});
		}
	}

	/** All splinters of the broken air drift away from the enemy. */
	function impact({ foot, target }: Cast, after: number) {
		air({
			at: offset(target, 0, 0.15, 0.2),
			size: 2.7,
			strength: 1.05,
			age: after,
		});
		ground({
			at: offset(foot, 0, 0.016),
			size: 3,
			strength: 1,
			age: after,
			color: ice,
		});
		const spread = 1 - (1 - after) ** 3;
		for (let i = 0; i < 30; i++) {
			const a = i * 2.4;
			clouds.add(
				orbit(
					foot,
					a,
					(0.3 + 2.1 * hash(i + 3)) * spread,
					0.1 + (0.2 + 1.1 * hash(i + 8)) * after,
				),
				0.24 + 0.4 * spread * hash(i),
				i % 3 ? 0x6d9fd0 : white,
				0.34 * (1 - step(after, 0.1, 0.75)),
				{ fire: i % 3 ? 0.2 : 1, seed: hash(i + 5), spin: a },
			);
		}
	}

	return (
		cast: Cast,
		way: Plan,
		tips: readonly (Vector3 | null)[],
		strokes: readonly Stroke[],
	) => {
		const { t, caster, contested, miss } = cast;
		const out = contested ? step(t, 0.68, 0.76) : step(t, 0.6, 0.78);
		seal({
			at: offset(caster, 0, 0.014),
			size: 2.3,
			strength: 0.85 * step(t, 0.01, 0.1) * (1 - out),
			age: step(t, 0, 0.16),
		});
		for (const [i, { at, normal }] of way.seats.entries()) {
			// Light spills over the floor in front of the glass while someone comes through.
			const open = step(t, steps(i) - 0.05, steps(i) + 0.03);
			const power = open * (1 - step(t, steps(i) + 0.1, shatters(i)));
			if (power <= 0) continue;
			const { glass } = ages[selves[i].age];
			for (let k = 0; k < 5; k++) {
				const f = fract(hash(i * 7 + k) + t * 3.4);
				clouds.add(
					at
						.clone()
						.addScaledVector(normal, 0.1 + 0.8 * f)
						.setY(caster.y + 0.12 + 0.3 * f * hash(k)),
					0.26 + 0.3 * f,
					glass,
					0.3 * power * sin(PI * f),
					{ seed: hash(i + k), stretch: 0.6 },
				);
			}
		}
		gather(cast, tips);
		for (const { color, force, ...blade } of strokes) {
			const [tip, heel] = [smooth(blade.tip, 40), smooth(blade.heel, 40)];
			streams.add(tip, (u) => 0.02 + 0.12 * u, white, 1.5 * force, 0.2);
			streams.add(
				tip.map((p, i) => p.clone().lerp(heel[i], 0.4)),
				(u) => 0.12 + 0.34 * u,
				color,
				0.95 * force,
				0.6,
			);
		}
		wounds(cast);
		if (!miss && !contested && t >= 0.668)
			impact(cast, Math.max(0, (t - 0.668) / 0.3));
		else if (t > 0.6 && t < 0.72 && !miss)
			clouds.add(cast.target, 0.3 * cos((t - 0.66) * 20), white, 0.4, {
				fire: 1,
			});
	};
}
