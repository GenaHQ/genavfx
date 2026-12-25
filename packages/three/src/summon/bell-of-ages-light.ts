import { Quaternion, Vector3 } from "three";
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

const tau = PI * 2;
const amber = 0xf0c878,
	pale = 0xfff0cc,
	sky = 0x9fd8ff;

/** Twelve signs for `glyph(cell, seed)`: strokes on a grid of three by three. */
const glyphs = `
 vec2 g=gp*1.5;float ink=0.;
 for(int i=0;i<5;i++){
  float h=hash1(vec3(gs,float(i),3.)),k=hash1(vec3(gs,float(i),7.));
  vec2 q=g-vec2(floor(h*3.)-1.,floor(k*3.)-1.)*.62;
  if(hash1(vec3(gs,float(i),11.))>.5)q=q.yx;
  ink=max(ink,step(abs(q.x),.62)*(1.-smoothstep(.09,.15,abs(q.y))));
 }
 ink*=step(max(abs(g.x),abs(g.y)),1.1);
`;

/**
 * The face of a sundial with twelve signs. With `kind` 1 only the outer rings are drawn, for the ring that
 * hangs round the bell. `age` opens it.
 */
const dial = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x),n=a*1.9098593+.5;
 float sect=floor(n);vec2 gp=vec2((fract(n)-.5)*3.6,(r-.845)*13.5);
 float gs=mod(sect+12.,12.)+kind*31.;
 ${glyphs}
 float line=stroke(r-.985,.006)+.7*stroke(r-.95,.003)+.9*stroke(r-.745,.004);
 float tick=abs(fract(a*9.5492966+.5)-.5)*r/9.5492966;
 line+=(1.-smoothstep(.0015,.004,tick))*smoothstep(.95,.955,r)*(1.-smoothstep(.98,.985,r));
 float edge=abs(fract(n)-.5);line+=.6*smoothstep(.485,.492,edge)*step(.745,r)*step(r,.95);
 float lit=.45+.55*step(.62,fract(sect*.0833+clock*.21));
 line+=ink*lit*1.3;
 if(kind<.5){
  // Rays, rings and a star of twelve points fill the middle.
  float star=abs(mod(a,.5235988)-.2617994);
  line+=.6*stroke(r-.36,.003)+.5*stroke(r*cos(star)-.62,.003)*step(r,.72);
  line+=.45*(1.-smoothstep(.003,.006,abs(star-.2617994)*r))*step(.36,r)*step(r,.62);
  line+=.5*stroke(fract(r*14.-clock*.8)-.5,.06)*step(r,.35)*r*2.;
 }
 float open=1.-smoothstep(age*1.15-.12,age*1.15,mix(r,fract(a/6.2831853+.25),.7*kind));
 float haze=.3*exp(-abs(r-.85)*9.)+.1*(1.-kind)*exp(-r*2.5);
 emit(tint*(line+haze)+.35*line*line,open*smoothstep(1.,.992,r));
`;

/** The shadow of the hand on a sundial. It turns with `spin`. */
const shadow = `
 float r=length(p);if(r>.8)discard;
 float a=atan(p.y,p.x),wide=.09/(r+.12);
 float hand=1.-smoothstep(wide*.55,wide,abs(a));
 // The hours that have passed stay a little darker behind the hand.
 float past=.42*smoothstep(-1.6,0.,a)*step(a,0.);
 emit(vec3(.02,.014,.03),max(hand,past)*smoothstep(.8,.7,r)*smoothstep(.02,.07,r));
`;

/** Shells of sound that run out from the bell. Their fronts tremble like a struck string. */
const toll = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x),wave=0.,veil=0.;
 for(int i=0;i<5;i++){
  float f=age*1.25-.15*float(i);
  if(f<0.||f>1.)continue;
  f=1.-pow(1.-f,1.7);
  float shake=.012*(1.-f)*sin(a*24.+float(i)*2.+clock*26.);
  float d=r-f-shake,live=(1.-f)*(1.-.12*float(i));
  wave+=live*(exp(-abs(d)*85.)+.5*exp(-abs(d+.02)*130.));
  // Fine threads follow behind every front.
  veil+=live*.32*(.5+.5*sin(d*330.))*exp(max(-20.,d*17.))*step(d,0.);
 }
 vec3 c=tint*(wave+veil)+vec3(.9,.95,1.)*wave*wave*.5;
 emit(c,smoothstep(1.,.9,r));
`;

/** The ground rings: waves run through it, and signs light up where they pass. */
const quake = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x),front=1.-(1.-age)*(1.-age);
 float rings=0.;
 for(int i=0;i<4;i++){float f=front-.13*float(i);if(f>0.)rings+=exp(-abs(r-f)*48.)*(1.-.2*float(i));}
 float ripple=pow(.5+.5*sin((r-front)*120.),3.)*exp(min(0.,(r-front)*7.))*step(r,front);
 float row=floor(r*9.),n=a*(6.+row*2.)/3.1415927+row*.5;
 vec2 gp=vec2((fract(n)-.5)*2.6,(fract(r*9.)-.5)*2.6);float gs=floor(n)+row*17.;
 ${glyphs}
 float lit=ink*exp(-abs(r-front+.12)*7.)*step(.2,r);
 emit(tint*(rings+.4*ripple+1.1*lit)+.4*rings*rings,(1.-age)*smoothstep(1.,.85,r));
`;

/** The bell in one frame. */
export interface Bell {
	/** Middle of the mouth. */
	mouth: Vector3;
	turn: Quaternion;
	size: number;
	/** How much of it has come together, and how much has gone again. */
	whole: number;
	gone: number;
}

export function bellLight({ layer, mark, clouds, streams, fx }: SummonStage) {
	const face = mark(dial),
		hand = mark(shadow, { additive: false }),
		cracks = mark(fissure),
		ground = mark(quake),
		shells = mark(toll, { flat: false }),
		echo = mark(toll, { flat: false });
	const hours = mark(dial);
	const ring = layer.children[layer.children.length - 1];
	// It hangs in the air, so what stands behind it must be drawn first.
	ring.renderOrder = 5;
	const flat = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -PI / 2);
	const lean = new Quaternion(),
		axis = new Vector3(1, 0, 0);

	/** Sand runs out of the mouth, narrows to a thread and spreads over the ground. */
	function sand({ t, foot }: Cast, { mouth }: Bell, live: number) {
		if (live < 0.02) return;
		const high = Math.max(0.05, mouth.y - foot.y);
		for (let i = 0; i < 110; i++) {
			const [h, k] = [hash(i), hash(i + 300)];
			const f = fract(h + t * (2.1 + 0.5 * k));
			const y = 1 - f * f;
			const neck = 0.07 + 0.95 * Math.abs(2 * y - 1) ** 1.7;
			const r = neck * (0.35 + 0.65 * Math.sqrt(k)) * 0.9;
			const a = i * 2.4 + 5 * f + 6 * t;
			const u = 0.5 + 0.5 * y;
			const at = new Vector3(
				foot.x + (mouth.x - foot.x) * u + r * cos(a),
				foot.y + 0.03 + high * y,
				foot.z + (mouth.z - foot.z) * u + r * sin(a),
			);
			const glint =
				(0.5 + 0.8 * hash(i + 77)) * live * sin(Math.min(1, f * 5) * PI * 0.5);
			fx.glow(
				at,
				offset(at, 0, 0.03 + 0.11 * f, 0),
				0.018 + 0.018 * k,
				i % 5 ? amber : pale,
				1.4 * glint,
			);
		}
	}

	/** Threads of light wind up round the bell while it takes shape. */
	function thread({ t }: Cast, { mouth, size }: Bell, live: number) {
		if (live < 0.02) return;
		for (let i = 0; i < 5; i++)
			streams.add(
				Array.from({ length: 34 }, (_, k) => {
					const u = k / 33;
					const r = size * (0.62 + 0.75 * (1 - u) ** 2 + 0.1 * sin(u * 7 + i));
					return orbit(
						mouth,
						i * (tau / 5) + 4.2 * u + 9 * t,
						r,
						size * (1.55 * u - 0.25),
					);
				}),
				(u) => 0.075 * sin(u * PI),
				i % 2 ? amber : sky,
				0.7 * live,
				i / 5,
			);
	}

	function impact({ t, target, foot }: Cast, { mouth, size }: Bell) {
		const after = Math.max(0, Math.min(1, (t - 0.68) / 0.3));
		const middle = offset(mouth, 0, size * 0.62, 0);
		shells({
			at: middle,
			size: 4.4,
			strength: 0.95,
			age: after,
			color: amber,
		});
		echo({
			at: middle,
			size: 3.1,
			strength: 0.5,
			age: Math.max(0, after * 1.15 - 0.2),
			color: sky,
		});
		ground({
			at: offset(foot, 0, 0.02),
			size: 4.2,
			strength: 1,
			age: after,
			color: amber,
		});
		cracks({
			at: offset(foot, 0, 0.012),
			size: 2.9,
			strength: 0.85,
			age: after,
			color: 0xffb84a,
		});
		// Hoops of sound leave the wall at three heights.
		for (let i = 0; i < 6; i++) {
			const f = after * 1.5 - 0.11 * (i >> 1) - 0.03 * (i % 2);
			if (f <= 0 || f >= 1) continue;
			const spread = 1 - (1 - f) ** 2.2;
			const y = [0.22, 0.6, 1][i % 3] * size;
			const r = size * 0.56 + 2.7 * spread;
			streams.add(
				Array.from({ length: 81 }, (_, k) => {
					const a = (k / 80) * tau;
					const tremble = 0.06 * (1 - f) * sin(8 * a + i + t * 160);
					return orbit(
						mouth,
						a,
						r,
						Math.max(0.05, y + (y - 0.5 * size) * 0.7 * spread + tremble),
					);
				}),
				() => 0.12 * (1 - f) + 0.015,
				i % 2 ? pale : amber,
				0.85 * (1 - f) ** 1.3,
				0,
			);
		}
		// Dust is pressed out from under the rim.
		for (let i = 0; i < 40; i++) {
			const a = i * 2.4;
			const out = 1 - (1 - after) ** 2.4;
			const r = size * 0.6 + (0.5 + 2 * hash(i + 5)) * out;
			clouds.add(
				orbit(foot, a, r, 0.12 + 0.55 * hash(i + 9) * out),
				0.3 + 0.55 * out,
				i % 4 ? 0xb99a68 : amber,
				0.2 * (1 - step(after, 0.15, 0.75)),
				{ seed: hash(i), spin: a, fire: i % 4 ? 0 : 0.6, stretch: 1.5 },
			);
		}
		fx.aura(target, 0.7 * (1 - after), 0.35 * (1 - after));
	}

	return (cast: Cast, bell: Bell) => {
		const { t, foot, dir, contested, miss } = cast;
		const { mouth, size, turn, whole, gone } = bell;
		const base = offset(foot, contested ? -dir * 1.3 : 0, 0.025, 0);
		const down = step(t, 0.45, 0.66);
		const stay = contested ? 1 - step(t, 0.68, 0.76) : 1 - step(t, 0.74, 0.92);
		face({
			at: base,
			size: contested ? 1.3 : 2.35,
			strength: 0.85 * step(t, 0.02, 0.1) * stay,
			age: step(t, 0.02, 0.24),
			spin: 0.6 * t,
			color: amber,
		});
		// A day runs out while the bell takes shape.
		hand({
			at: offset(base, 0, 0.004),
			size: contested ? 1.25 : 2.2,
			strength: 0.75 * step(t, 0.1, 0.2) * stay,
			spin: dir * (1.2 + 9.4 * step(t, 0.1, 0.68)),
		});
		// The ring of hours swings round the bell and opens when it is struck.
		const struck = step(t, 0.68, 0.86);
		const wide = contested
			? 1.25
			: size * (0.86 + 0.16 * (1 - whole)) + 1.6 * struck;
		hours({
			at: offset(mouth, 0, size * (0.5 - 0.12 * down), 0),
			size: wide,
			strength:
				0.8 * step(t, 0.12, 0.24) * (1 - step(t, 0.7, contested ? 0.76 : 0.86)),
			age: step(t, 0.12, 0.4),
			spin: -5 * t,
			kind: 1,
			color: 0xffdc9a,
		});
		ring.quaternion
			.copy(turn)
			.multiply(lean.setFromAxisAngle(axis, 0.55 * (1 - down)))
			.multiply(flat);
		sand(cast, bell, step(t, 0.16, 0.28) * (1 - step(t, 0.56, 0.64)));
		thread(cast, bell, step(t, 0.05, 0.16) * (1 - step(t, 0.38, 0.5)));
		for (let i = 0; i < 14; i++) {
			const a = i * 2.4 + t * 5;
			clouds.add(
				orbit(
					offset(mouth, 0, size * 0.55, 0),
					a,
					size * (0.5 + 0.35 * hash(i)),
					size * (hash(i + 6) - 0.5),
				),
				size * 0.42,
				i % 3 ? amber : sky,
				0.1 * step(t, 0.05, 0.2) * (1 - 0.7 * whole) * (1 - gone) * (1 - down),
				{ seed: hash(i), spin: a, fire: 0.4 },
			);
		}
		if (!miss && !contested && t >= 0.68) impact(cast, bell);
	};
}
