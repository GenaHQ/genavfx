import { Matrix4, Vector3 } from "three";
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
import { sculpted, swarm } from "./figure";
import { Sculpt } from "./sculpt";
import { ramp, surface } from "./sculpt-brush";
import { fissure } from "./seal-marks";
import type { Cast, SummonStage } from "./stage";

const jade = 0x46f58a,
	lime = 0xc8ff8a,
	pale = 0xf2ffd8,
	ember = 0xff6a1c,
	earth = 0x4a3a28;

/** Wreath of willow leaves round a net of roots. `age` opens it from the middle. */
const wreath = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 float line=stroke(r-.96,.006)+.6*stroke(r-.6,.004)+.8*stroke(r-.9,.003);
 for(int j=0;j<2;j++){
  float n=j==0?26.:18.,at=j==0?.8:.7,way=j==0?1.:-1.;
  float b=a+way*clock*.12,k=(floor(b*n/6.28318)+.5)*6.28318/n;
  vec2 q=vec2(r-at,(b-k)*at);
  q=turn(way*.95)*q;
  float leaf=abs(q.y)-.03*(1.-pow(abs(q.x)/.12,2.));
  float in1=step(abs(q.x),.12);
  line+=in1*(stroke(leaf,.004)+.3*smoothstep(0.,-.02,leaf)+.5*stroke(q.y,.0025));
 }
 // Roots fork outwards from the middle.
 float web=0.;
 for(int j=0;j<3;j++){
  float n=5.*exp2(float(j)),from=.12+.15*float(j);
  float b=a+.35*sin(r*9.+float(j)*2.)+.15*(noise3(vec3(p*6.,float(j)))-.5);
  float d=abs(sin(b*n*.5))*r*2./n;
  web+=stroke(d,.011-.0028*float(j))*smoothstep(from,from+.05,r)*step(r,.58);
 }
 float flow=.55+.45*sin(r*24.-clock*9.);
 line+=web*(.4+.8*flow);
 float haze=.24*exp(-abs(r-.76)*9.)+.24*exp(-r*3.);
 float open=1.-smoothstep(age*1.3-.12,age*1.3,r);
 emit(tint*(line+haze)+.35*line*line,open);
`;

/** Glory behind the crown: rings of light, long rays and leaves that turn between them. */
const glory = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 float ray=pow(.5+.5*sin(a*17.+clock*.3),6.)+.6*pow(.5+.5*sin(a*41.-clock*.5),4.);
 float c=ray*.3*smoothstep(.3,.62,r)*smoothstep(1.,.66,r);
 c+=stroke(r-.62,.005)+.55*stroke(r-.655,.0025)+.5*stroke(r-.86,.003);
 float n=36.,b=a-clock*.1,k=(floor(b*n/6.28318)+.5)*6.28318/n;
 vec2 q=turn(.7)*vec2(r-.755,(b-k)*.755);
 float leaf=abs(q.y)-.019*(1.-pow(abs(q.x)/.085,2.));
 c+=step(abs(q.x),.085)*(.9*stroke(leaf,.003)+.35*smoothstep(.004,-.012,leaf));
 c+=.16*exp(-abs(r-.62)*12.)+.14*exp(-r*3.4);
 emit(tint*c+.3*c*c*c,smoothstep(age*1.25,age*1.25-.2,r)*(1.-smoothstep(.86,1.,r)));
`;

/** Grass, veins of life and small flowers that spread over the ground with \`age\`. */
const meadow = `
 float r=length(p);if(r>1.)discard;
 float front=smoothstep(0.,.42,age)*1.05;
 float edge=r+.16*(noise3(vec3(p*5.,2.))-.5);
 float live=1.-smoothstep(front-.06,front,edge);
 float blade=noise3(vec3(turn(r*2.)*p*42.,1.));
 vec3 c=tint*.34*pow(blade,2.)*(1.2-r);
 float vein=abs(noise3(vec3(p*4.4,5.))-.5);
 c+=tint*smoothstep(.035,.0,vein)*(.5+.5*sin(r*20.-clock*7.));
 vec2 g=p*8.5,cell=floor(g);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  vec2 o=cell+vec2(x,y);
  float h=hash1(vec3(o,4.));
  if(h<.45)continue;
  vec2 q=g-o-vec2(.3)-.4*vec2(fract(h*17.),fract(h*31.));
  float born=smoothstep(length(o+.5)/8.5,length(o+.5)/8.5+.16,front);
  float d=length(q)/max(.001,born*(.24+.2*h)),t=atan(q.y,q.x)+h*9.;
  float petal=smoothstep(.12,-.05,d-(.55+.4*abs(cos(t*2.5))));
  c+=petal*mix(vec3(.95,.9,.5),mix(vec3(1.,.55,.8),vec3(.75,1.,.6),step(.72,h)),smoothstep(.1,.35,d))*.85;
 }
 float ring=exp(-abs(r-front)*22.)*(1.-smoothstep(.2,.5,age));
 emit(c*live+(tint+.3)*ring,1.-smoothstep(.72,1.,age));
`;

/** A small world with seas of light and a ring. */
function worldShape() {
	const s = new Sculpt();
	const land = ramp(0x0c5a4a, 0x2fbf6a, 0xd6ff9a);
	s.blob(
		new Vector3(),
		new Vector3(1, 1, 1),
		{
			color: (u, w) => land(0.5 + 0.5 * sin(u * 11 + 3 * sin(w * 12.566))),
			pattern: surface.vein,
			gloss: 0.8,
			glow: 0.7,
		},
		22,
		30,
		(d) => 1 + 0.035 * sin(d.x * 9 + 2) * sin(d.y * 11) * sin(d.z * 10 + 1),
	);
	for (const [inner, outer, glow] of [
		[1.42, 1.66, 0.5],
		[1.74, 1.98, 0.9],
	])
		s.patch(
			48,
			3,
			(u, w, out) => {
				const a = u * PI * 2,
					r = inner + (outer - inner) * w;
				out.set(r * cos(a), 0.3 * r * sin(a + 0.6), r * sin(a));
			},
			{
				color: (_, w) => land(0.5 + 0.5 * w),
				pattern: surface.metal,
				gloss: 0.8,
				glow,
			},
		);
	return s.build();
}
const worlds = 13;

export interface WillowPlace {
	/** Foot of the tree and the middle of its crown. */
	foot: Vector3;
	crown: Vector3;
	/** Rim of the burnt stump. */
	stump: Vector3;
}

/** Everything about the willow that is light, smoke or earth. */
export function willowLight(stage: SummonStage) {
	const { mark, clouds, streams, fx, layer } = stage;
	const seal = mark(wreath),
		aim = mark(wreath),
		halo = mark(glory, { flat: false }),
		cracks = mark(fissure),
		wound = mark(fissure),
		grass = mark(meadow);
	const orbs = swarm(layer, sculpted("willow world", worldShape), worlds, {
		tint: 0x8affc0,
		rim: 0xf0ffd0,
		grain: 2.2,
		relief: 0.4,
	});
	const matrix = new Matrix4(),
		spin = new Matrix4();

	/** The ground breaks, and light climbs through the wood into the boughs. */
	function birth({ t }: Cast, { foot, crown }: WillowPlace, leave: number) {
		const show = step(t, 0.01, 0.12) * (1 - leave);
		seal({
			at: offset(foot, 0, 0.02),
			size: 2.7,
			strength: 0.95 * show * (1 - 0.6 * step(t, 0.5, 0.7)),
			age: step(t, 0, 0.2),
			color: jade,
		});
		cracks({
			at: offset(foot, 0, 0.012),
			size: 2.5,
			strength: 0.9 * show,
			age: 0.14 + 0.5 * step(t, 0.05, 0.6),
			color: ember,
		});
		// Soil is thrown up by the rising trunk.
		const age = t / 0.26;
		if (age < 1)
			for (let i = 0; i < 90; i++) {
				const f =
					Math.max(0, age - 0.35 * hash(i + 3)) / (1 - 0.35 * hash(i + 3));
				const y = (3.6 + 4.4 * hash(i + 5)) * f * (1 - f * 1.06);
				if (f <= 0 || y < 0) continue;
				const p = orbit(foot, i * 2.4, 0.45 + (0.7 + 1.7 * hash(i)) * f, y);
				const s = (0.05 + 0.12 * hash(i + 8)) * (1 - step(f, 0.75, 1));
				const b = i + f * 11;
				fx.segment(
					p,
					offset(p, s * cos(b), s * sin(b), s * 0.4),
					s * 0.6,
					i % 5 ? earth : jade,
				);
				if (i % 3 === 0)
					clouds.add(
						offset(p, 0, -0.1),
						0.3 + 0.5 * f,
						i % 2 ? 0x6d5a40 : 0x4f8a50,
						0.34 * sin(PI * f),
						{ seed: hash(i + 60), stretch: 0.85 },
					);
			}
		const climb = step(t, 0.04, 0.14) * (1 - step(t, 0.42, 0.52));
		for (let k = 0; k < 7; k++) {
			const line = Array.from({ length: 22 }, (_, i) => {
				const u = (i / 21) * step(t, 0.03, 0.26);
				const a = k * 0.9 + u * 5.2 + t * 5;
				const r = 0.85 - 0.3 * sin(PI * Math.min(1, u * 1.3)) + 1.5 * u ** 5;
				return offset(foot.clone().lerp(crown, u), r * cos(a), 0, r * sin(a));
			});
			streams.add(
				line,
				(u) => 0.1 * (1 - 0.5 * u),
				k % 2 ? jade : lime,
				0.75 * climb,
				k / 7,
			);
		}
	}
	/** The burnt half smokes and spits sparks. */
	function embers({ t }: Cast, { stump }: WillowPlace, leave: number) {
		const show = step(t, 0.1, 0.22) * (1 - leave);
		for (let i = 0; i < 20; i++) {
			const f = fract(hash(i + 90) + t * 1.7);
			const p = offset(
				stump,
				0.5 * (hash(i + 2) - 0.5) - 0.35 * f,
				-0.25 + 1.5 * f,
				0.4 * (hash(i + 5) - 0.5),
			);
			const fire = i % 3 === 0;
			clouds.add(
				p,
				fire ? 0.2 * (1 - 0.5 * f) : 0.2 + 0.42 * f,
				fire ? ember : 0x4a4648,
				(fire ? 0.9 : 0.3) * sin(PI * f) * show,
				{ fire: fire ? 1 : 0, seed: hash(i), spin: i, stretch: 1.2 },
			);
			if (i % 2) continue;
			const q = offset(
				p,
				0.2 * sin(t * 40 + i),
				0.5 * f,
				0.1 * cos(t * 31 + i),
			);
			fx.glow(q, offset(q, 0.03, 0.09), 0.026 * (1 - f), ember, 1.5 * show);
		}
	}
	/** Small worlds turn behind the crown, and rays stand between them. */
	function heaven(
		{ t, clock, opacity, dir }: Cast,
		{ crown }: WillowPlace,
		leave: number,
	) {
		const open = step(t, 0.2, 0.36) * (1 - leave);
		const at = offset(crown, -dir * 0.15, 0.35, -0.85);
		halo({
			at,
			size: 3.15,
			strength: 0.8 * open,
			age: step(t, 0.19, 0.36),
			spin: -t * 1.5,
			color: 0x8dffa0,
		});
		orbs.begin();
		const ring = 2.15 * (0.55 + 0.45 * open);
		const place = (a: number, r = ring) =>
			offset(at, r * cos(a), r * 0.94 * sin(a) + 0.1, 0.3 * sin(a * 2));
		for (let i = 0; i < worlds; i++) {
			const h = hash(i + 55);
			const born = step(t, 0.21 + 0.09 * h, 0.3 + 0.08 * h) * (1 - leave);
			if (born <= 0.01) continue;
			const r = ring * (i % 2 ? 1 : 0.84);
			const p = place((i / worlds) * PI * 2 + t * 1.1, r);
			const s = (0.085 + 0.085 * h) * born;
			matrix
				.makeRotationY(t * 7 + i)
				.multiply(spin.makeRotationZ(0.5 * (h - 0.5)))
				.scale(new Vector3(s, s, s))
				.setPosition(p);
			orbs.add(matrix);
			fx.glow(
				offset(p, 0, -0.01),
				offset(p, 0, 0.01),
				s * 2.4,
				jade,
				0.5 * born,
			);
		}
		orbs.show({ clock, form: 1, opacity, spirit: 0.25 });
		streams.add(
			Array.from({ length: 61 }, (_, i) => place((i / 60) * PI * 2)),
			() => 0.05,
			lime,
			0.6 * open,
			0.3,
		);
	}
	/** Catkins and leaves of light drift through the crown, then follow the blow. */
	function motes({ t, target, dir }: Cast, { crown }: WillowPlace) {
		for (let i = 0; i < 150; i++) {
			const h = hash(i + 200);
			const show = step(t, 0.2 + 0.12 * h, 0.3 + 0.12 * h);
			const fall = fract(hash(i + 7) + t * 0.9);
			const p = orbit(
				crown,
				i * 2.4 + 0.6 * sin(t * 6 + i),
				0.5 + 2.4 * Math.sqrt(hash(i + 9)),
				0.8 - 3.2 * fall,
			);
			p.x += 0.12 * sin(t * 26 + i);
			// Half of them are swept along with the chains.
			const go = i % 2 ? step(t, 0.43 + 0.08 * h, 0.66 + 0.02 * h) : 0;
			if (go > 0) {
				const a = i * 2.4 + go * 6;
				const r = 0.2 + 1.1 * sin(PI * go);
				p.lerp(offset(target, -dir * 0.1, r * cos(a), r * sin(a)), go);
			}
			const s =
				(0.022 + 0.03 * hash(i + 4)) *
				show *
				(1 - step(t, 0.66 + 0.2 * h, 0.76 + 0.2 * h));
			if (s < 0.002) continue;
			const a = t * 20 + i;
			fx.glow(
				p,
				offset(p, s * 2.6 * cos(a), s * 2.6 * sin(a), s),
				s,
				i % 4 ? lime : 0xffd9ec,
				1.1,
			);
		}
	}
	/** The bound enemy is lit from inside, and life runs out over the ground. */
	function strike({ t, target, foot }: Cast) {
		const after = Math.max(0, (t - 0.68) / 0.32);
		const spread = 1 - (1 - after) ** 3;
		wound({
			at: offset(foot, 0, 0.013),
			size: 2.3,
			strength: 1.1,
			age: after,
			color: jade,
		});
		grass({
			at: offset(foot, 0, 0.018),
			size: 2.9,
			strength: 1.15 * (1 - step(t, 0.9, 0.98)),
			age: after,
			color: 0x4dff86,
		});
		for (let k = 0; k < 4; k++) {
			const age = Math.max(0, after - 0.05 * k) / (1 - 0.05 * k);
			if (age <= 0) continue;
			const r = (3.4 - 0.45 * k) * (1 - (1 - age) ** 2.8);
			const lean = k === 3 ? 1.2 : 0.16 * k;
			streams.add(
				Array.from({ length: 53 }, (_, i) => {
					const a = (i / 52) * PI * 2;
					return offset(
						k === 3 ? target : foot,
						r * cos(a),
						0.12 + (k === 3 ? r * 0.5 : 0.3 * k * age) * sin(a) * sin(lean),
						r * sin(a) * cos(lean),
					);
				}),
				() => 0.26 * (1 - age) + 0.012,
				k % 2 ? lime : jade,
				1.05 * (1 - age) * (1 - step(t, 0.92, 0.98)),
				k,
			);
		}
		// Shafts of light leave through the wounds.
		const shine = step(t, 0.665, 0.685) * (1 - step(t, 0.74, 0.88));
		for (let k = 0; k < 16; k++) {
			const y = 1 - (2 * (k + 0.5)) / 16;
			const f = Math.sqrt(1 - y * y);
			const d = new Vector3(f * cos(k * 2.4), y, f * sin(k * 2.4));
			const long = (0.7 + 2.3 * hash(k + 3)) * (0.35 + 0.65 * spread);
			streams.add(
				Array.from({ length: 6 }, (_, i) =>
					target.clone().addScaledVector(d, 0.12 + long * (i / 5)),
				),
				(u) => 0.17 * (1 - 0.8 * u),
				k % 3 ? pale : jade,
				0.62 * shine,
				k / 16,
			);
		}
		for (let i = 0; i < 64; i++) {
			const a = i * 2.4;
			const r = (0.25 + 1.75 * hash(i + 14)) * spread;
			clouds.add(
				offset(
					target,
					r * cos(a),
					r * (hash(i + 33) * 1.7 - 0.8) + 1.1 * after * after,
					r * sin(a),
				),
				(0.26 + 0.36 * hash(i + 2)) * (0.6 + 0.8 * spread),
				i % 4 === 0 ? pale : i % 3 ? 0x3ed878 : 0xa6f08a,
				0.3 * (1 - step(after, 0.1, 0.55 + 0.35 * hash(i))),
				{ fire: i % 5 === 0 ? 0.4 : 0.85, seed: hash(i + 71), spin: a },
			);
		}
		// Petals settle slowly on the new grass.
		for (let i = 0; i < 80; i++) {
			const h = hash(i + 300);
			const f = step(after, 0, 0.25 + 0.4 * h);
			const y = 1.2 + 1.5 * h - (1.4 + 2.2 * hash(i + 6)) * after;
			if (y < -1.1) continue;
			const p = offset(
				target,
				(0.3 + 2.2 * hash(i + 11)) * f * cos(i * 2.4) + 0.1 * sin(t * 30 + i),
				y * f,
				(0.3 + 2.2 * hash(i + 11)) * f * sin(i * 2.4),
			);
			const s = 0.045 * (1 - step(after, 0.7, 1));
			const a = t * 24 + i;
			fx.glow(
				p,
				offset(p, s * 2 * cos(a), s * sin(a), s),
				s,
				i % 3 ? 0xffc8e4 : lime,
				1.2,
			);
		}
	}
	return {
		/** Light runs along one chain. */
		chain(
			{ t, contested }: Cast,
			line: readonly Vector3[],
			power: number,
			seed: number,
		) {
			const live =
				power * (1 - (contested ? step(t, 0.68, 0.76) : step(t, 0.72, 0.86)));
			streams.add(
				line,
				(u) => 0.055 + 0.05 * sin(u * 16 - t * 80 + seed * 9) ** 2,
				seed > 0.5 ? jade : lime,
				0.62 * live,
				seed,
			);
		},
		draw(cast: Cast, place: WillowPlace, leave: number) {
			birth(cast, place, leave);
			embers(cast, place, leave);
			heaven(cast, place, leave);
			motes(cast, place);
			const { t, foot, miss, contested } = cast;
			aim({
				at: offset(foot, 0, 0.016),
				size: 1.7,
				strength: contested
					? 0
					: 0.9 * step(t, 0.36, 0.5) * (1 - step(t, 0.68, 0.74)),
				age: step(t, 0.36, 0.52),
				spin: 2,
				color: lime,
			});
			if (!miss && !contested && t >= 0.68) strike(cast);
		},
	};
}
