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

const azure = 0x4fb4ff,
	foam = 0xe4f8ff,
	navy = 0x1c4f9c,
	gold = 0xffc040,
	pale = 0xfff0bf;

/** A dark sea seen from above: a slow whirl, crests of foam and stars under the water. */
const sea = `
 float r=length(p);if(r>1.)discard;
 float edge=1.-smoothstep(.7,.97,r+.2*(fbm(vec3(p*3.,clock*.25))-.5));
 float open=smoothstep(r-.1,r+.08,age*1.15);
 vec2 q=turn(2.8*(1.-r)*(1.-r)+clock*.22)*p;
 float w=fbm(vec3(q*4.6,clock*.32));
 float line=1.-smoothstep(.02,.1,abs(fract(w*6.-clock*.12)-.5));
 float ring=pow(.5+.5*sin(r*36.-clock*7.),10.)*(1.-r);
 vec2 g=q*17.;
 float own=hash1(vec3(floor(g),3.));
 vec2 d=fract(g)-.5-.5*(vec2(own,fract(own*17.))-.5);
 float star=step(.86,own)*exp(-dot(d,d)*90.)*(.6+.4*sin(clock*6.+own*40.));
 vec3 deep=mix(vec3(.003,.012,.05),vec3(.012,.085,.24),w);
 emit(deep+tint*(line*.4+ring*.45)+vec3(.8,.95,1.)*(star*1.3+line*line*.3),edge*open*.95);
`;
/** Yin and yang, one half water and one half fire, inside a band of waves and flames. */
const taiji = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 const float R=.55;
 vec2 q=p/R;
 float upper=length(q-vec2(0.,.5)),lower=length(q+vec2(0.,.5));
 float yang=upper<.5?1.:lower<.5?0.:step(0.,q.x);
 if(upper<.15)yang=0.;
 if(lower<.15)yang=1.;
 float disc=1.-smoothstep(.985,1.,length(q));
 float curve=stroke(upper-.5,.012)*step(q.x,0.)+stroke(lower-.5,.012)*step(0.,q.x)+stroke(upper-.15,.012)+stroke(lower-.15,.012);
 float water=pow(.5+.5*sin(26.*(q.y+.12*sin(q.x*9.+clock*1.6))),5.);
 float fire=pow(fbm(vec3(q*4.5,clock*.7)),1.5)*1.7;
 vec3 blue=vec3(.1,.45,1.),red=vec3(1.,.62,.13);
 vec3 c=disc*mix(blue*(.18+.55*water),red*(.3+.8*fire),yang);
 float tooth=abs(fract(a/6.2831853*32.)-.5)*2.;
 float band=stroke(r-.72-.09*(tooth-.5),.007)+stroke(r-.77-.09*(tooth-.5),.005);
 float rims=stroke(r-R-.015,.007)+stroke(r-.63,.004)+stroke(r-.87,.005)+stroke(r-.95,.009);
 vec3 hue=mix(blue*1.3,red,smoothstep(-.25,.25,sin(a)));
 float drawn=smoothstep(r-.12,r+.02,age*1.15);
 emit(c+hue*(band+rims+exp(-abs(r-R)*16.)*.22)+vec3(1.,.98,.92)*(curve*disc*.8+rims*.3),drawn);
`;
const sun = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 float disc=1.-smoothstep(.41,.43,r);
 float boil=fbm(vec3(p*7.,clock*.5));
 float tongue=fbm(vec3(cos(a)*3.2,sin(a)*3.2,r*3.4-clock*1.2));
 float out_=max(0.,r-.42);
 float corona=(1.-smoothstep(0.,.5*tongue+.05,out_))*step(.42,r);
 float rays=pow(.5+.5*cos(a*16.+clock*.5),8.)*exp(-out_*7.)*step(.42,r);
 emit(vec3(1.,.52,.09)*(disc*(.4+.9*boil)+corona*.8+rays*.6)+vec3(1.,.92,.66)*(disc*boil*boil*.75+stroke(r-.42,.011)),1.-smoothstep(.86,1.,r));
`;
const moon = `
 float r=length(p);if(r>1.)discard;
 float disc=1.-smoothstep(.41,.43,r);
 float maria=fbm(vec3(p*5.5,4.));
 float lit=smoothstep(.12,.52,length(p-vec2(.2,.14)));
 float out_=max(0.,r-.42);
 float a=atan(p.y,p.x);
 float beads=(1.-smoothstep(.014,.022,length(vec2((fract(a/6.2831853*28.)-.5)*.139,r-.62))));
 float halo=exp(-out_*8.)*.5*step(.42,r)+stroke(r-.56,.004)*.6+beads*.8;
 emit(vec3(.3,.62,1.)*(disc*(.2+.7*maria)*(.35+lit)+halo)+vec3(.88,.96,1.)*(disc*lit*(.25+.65*maria)+stroke(r-.42,.009)),1.-smoothstep(.86,1.,r));
`;
/** Light that bursts open where one shape turns into the other. */
const dawn = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 float open=min(1.,age*1.5);
 float rays=pow(.5+.5*sin(a*18.+3.*noise3(vec3(cos(a)*2.,sin(a)*2.,1.))),5.)*(1.-smoothstep(open*.4,open,r));
 float ring=exp(-abs(r-open*.86)*26.);
 float heart=exp(-r*r*(9.+44.*age))*(1.-smoothstep(.12,.42,age));
 vec3 hue=mix(vec3(.25,.62,1.),vec3(1.,.72,.25),smoothstep(-.4,.4,sin(a+r*3.)));
 emit(hue*(rays*.75+ring*.8)+vec3(1.,.98,.94)*heart,1.-smoothstep(.35,1.,age));
`;

export interface Flight {
	/** Middle of the shape that is in sight, and the way it moves. */
	at: Vector3;
	ahead: Vector3;
	/** Place of the fish and of the bird at any phase. */
	fish: (t: number) => Vector3;
	bird: (t: number) => Vector3;
	/** Tips of the wings: the blue one, then the golden one. */
	tips: readonly [Vector3, Vector3];
}

/** Sea, seal, sun and moon round the great fish and the great bird. */
export function kunPengLight({ mark, clouds, streams, fx }: SummonStage) {
	const water = mark(sea, { additive: false }),
		seal = mark(taiji),
		crater = mark(taiji),
		cracks = mark(fissure);
	const day = mark(sun, { flat: false }),
		night = mark(moon, { flat: false }),
		turning = mark(dawn, { flat: false }),
		blow = mark(dawn, { flat: false });

	/** Jets of water leap from a ring and fall back, with drops round them. */
	function splash(at: Vector3, age: number, wide: number, high: number) {
		if (age <= 0 || age >= 1) return;
		const fade = 1 - step(age, 0.55, 1);
		for (let i = 0; i < 22; i++) {
			const a = (i / 22) * PI * 2 + 0.2 * hash(i);
			const tall = high * (0.55 + 0.65 * hash(i + 3));
			const out = wide * (0.35 + 0.5 * hash(i + 6));
			const line = Array.from({ length: 11 }, (_, k) => {
				// The foot of the jet leaves the surface later than its crown.
				const s = Math.max(0, age * 1.25 - 0.3 * (1 - k / 10));
				return orbit(
					at,
					a + 0.12 * s,
					wide * 0.3 + 1.5 * out * s,
					Math.max(0, tall * 4 * s * (1 - s)),
				);
			});
			streams.add(
				line,
				(u) => 0.014 + 0.05 * sin(PI * u),
				i % 5 === 0 ? gold : i % 4 === 1 ? foam : azure,
				0.3 * fade,
				hash(i),
			);
		}
		for (let i = 0; i < 90; i++) {
			const a = i * 2.4;
			const s = Math.min(1, age * (0.8 + 0.5 * hash(i + 12)));
			const y = high * (0.7 + 1.1 * hash(i + 2)) * 4 * s * (1 - s);
			if (y < 0.02) continue;
			const p = orbit(at, a, wide * (0.4 + 1.1 * hash(i + 5) * s), y);
			const size = 0.022 + 0.035 * hash(i + 8);
			fx.glow(p, offset(p, 0, size * 2.4), size, i % 3 ? azure : foam, fade);
		}
		for (let i = 0; i < 30; i++)
			clouds.add(
				orbit(
					at,
					i * 2.4,
					wide * (0.3 + 0.9 * hash(i)) * (0.5 + 0.7 * age),
					0.15 + high * 0.45 * hash(i + 4) * sin(PI * Math.min(1, age * 1.1)),
				),
				(0.34 + 0.34 * hash(i + 2)) * (0.7 + 0.6 * age),
				i % 3 ? 0x5f9fd0 : 0xb8dcf0,
				0.3 * fade,
				{ seed: hash(i + 31), stretch: 0.8 },
			);
	}

	/** The dark sea opens behind the caster and the fish breaks its surface. */
	function breach({ t, dir, caster }: Cast, { fish, at }: Flight) {
		const den = offset(caster, -dir * 1.75, 0.03, -1.5);
		const calm = 1 - step(t, 0.42, 0.56);
		water({
			at: den,
			size: 3.3,
			strength: step(t, 0, 0.06) * calm,
			age: step(t, 0, 0.13),
			color: azure,
		});
		splash(den, (t - 0.085) / 0.25, 1.5, 2.3);
		splash(offset(den, dir * 0.3, 0), (t - 0.235) / 0.21, 1.1, 1.3);
		for (let k = 0; k < 4; k++) {
			const f = (t - 0.07 - k * 0.055) / 0.2;
			if (f <= 0 || f >= 1) continue;
			streams.add(
				Array.from({ length: 57 }, (_, i) =>
					orbit(
						den,
						(i / 56) * PI * 2,
						0.8 + 2.3 * f,
						0.06 + 0.05 * sin(i * 0.9 + k * 2),
					),
				),
				() => 0.12 * (1 - f) + 0.02,
				k % 2 ? foam : azure,
				0.95 * sin(PI * Math.min(1, f + 0.15)),
				k,
			);
		}
		// Water runs off the body and falls behind it.
		const wet = step(t, 0.09, 0.14) * (1 - step(t, 0.34, 0.44));
		if (wet <= 0) return;
		for (let i = 0; i < 130; i++) {
			const old = fract(hash(i) + t * 8) * 0.12;
			const born = t - old;
			if (born < 0.08) continue;
			const p = fish(born);
			const a = i * 2.4;
			p.x += dir * 1.9 * (hash(i + 7) - 0.65);
			p.y += 0.5 * cos(a) - 150 * old * old - 0.4;
			p.z += 0.62 * sin(a) * (1 + old * 5);
			if (p.y < den.y) continue;
			fx.glow(
				p,
				offset(p, 0, 0.05 + old * 2.2),
				0.02 + 0.016 * hash(i + 3),
				i % 4 ? azure : foam,
				wet * (1 - old / 0.13),
			);
		}
		for (let i = 0; i < 22; i++) {
			const f = fract(hash(i + 60) + t * 3.1);
			clouds.add(
				offset(
					at,
					(hash(i + 1) - 0.5) * 3.2,
					-0.6 - 1.9 * f,
					(hash(i + 5) - 0.5) * 1.5,
				),
				0.4 + 0.4 * f,
				i % 2 ? 0x7fb8e6 : navy,
				0.26 * wet * sin(PI * f),
				{ seed: hash(i), stretch: 1.3 },
			);
		}
	}

	/** Scales fly off as feathers, while the sun and the moon rise on both sides. */
	function change(cast: Cast, flight: Flight) {
		const { t, caster, dir, target: goal } = cast;
		const f = (t - 0.27) / 0.17;
		const { at, ahead, bird } = flight;
		if (f > 0 && f < 1) {
			turning({
				at: offset(at, 0, 0, 0.4),
				size: 1.3 + 2.6 * f,
				strength: 0.9 * step(f, 0, 0.2),
				age: f,
				color: azure,
			});
			for (let i = 0; i < 130; i++) {
				const h = hash(i);
				const a = i * 2.4 + 3.4 * f;
				const r = 0.55 + (0.8 + 1.9 * h) * f;
				const x = 3.4 * (hash(i + 5) - 0.5) * (1 - 0.35 * f);
				const p = offset(at, x, r * cos(a) + 0.4 * f, r * sin(a));
				const long = 0.09 + 0.1 * hash(i + 9);
				const q = offset(p, -0.3 * long, -long * sin(a), long * cos(a));
				const live = sin(PI * f);
				const color = sin(a) > 0 ? azure : gold;
				fx.segment(p, q, 0.034 * live, color);
				if (i % 2) fx.glow(p, q, 0.06 * live, color, 0.8);
			}
		}
		const open = step(t, 0.31, 0.41);
		seal({
			at: offset(caster, dir * 0.1, 0.035, -0.9),
			size: 2.7,
			strength: open * (1 - step(t, 0.52, 0.64)),
			age: step(t, 0.3, 0.42),
			spin: t * 5,
			color: gold,
		});
		if (open <= 0) return;
		// Both lights hang behind the bird, then wind round its path and meet at the enemy.
		const dive = step(t, 0.43, 0.52);
		const close = 1 - step(t, 0.55, 0.676);
		const end = cast.miss ? 1 - step(t, 0.66, 0.72) : t < 0.683 ? 1 : 0;
		const flat = new Vector3(-ahead.y, ahead.x, 0).normalize();
		if (flat.y < 0) flat.negate();
		const heart = at.clone();
		if (close < 0.35 && !cast.miss) heart.lerp(goal, 1 - close / 0.35);
		for (const [show, s, color] of [
			[night, 1, azure],
			[day, -1, gold],
		] as const) {
			const a = 3 * PI * step(t, 0.44, 0.68) + (s > 0 ? 0 : PI);
			const hang = offset(at, dir * s * 2.15, 1.15 * open, -1.25);
			const wind = heart
				.clone()
				.addScaledVector(flat, 1.45 * close * cos(a))
				.add(new Vector3(0, 0, 1.45 * close * sin(a)));
			const p = hang.lerp(wind, dive);
			show({
				at: p,
				size: (1.55 * open - 0.65 * dive) * (0.65 + 0.35 * close),
				strength: open * end,
				color,
			});
			if (dive <= 0 || end <= 0) continue;
			const trail = Array.from({ length: 26 }, (_, i) => {
				const past = t - i * 0.0024;
				const then = 1 - step(past, 0.55, 0.676);
				const b = 3 * PI * step(past, 0.44, 0.68) + (s > 0 ? 0 : PI);
				return bird(past)
					.addScaledVector(flat, 1.45 * then * cos(b))
					.add(new Vector3(0, 0, 1.45 * then * sin(b)));
			});
			trail[0].copy(p);
			streams.add(
				trail,
				(u) => 0.09 * (1 - u) + 0.008,
				color,
				0.9 * dive * end,
				s,
			);
		}
	}

	/** Rings of broken sound, wind and light behind the stoop. */
	function wake({ t, miss, contested }: Cast, { bird, tips, at }: Flight) {
		const fly = step(t, 0.44, 0.52) * (1 - step(t, 0.7, 0.82));
		if (fly <= 0) return;
		const last = miss && !contested ? 9 : 7;
		for (let k = 0; k < last; k++) {
			const born = 0.5 + k * 0.026;
			const f = (t - born) / 0.12;
			if (f <= 0 || f >= 1) continue;
			const p = bird(born);
			const way = bird(born + 0.006)
				.sub(p)
				.normalize();
			const side = new Vector3(-way.z, 0, way.x).normalize();
			const up = new Vector3().crossVectors(side, way);
			const r = 0.35 + 1.75 * Math.sqrt(f);
			streams.add(
				Array.from({ length: 45 }, (_, i) => {
					const a = (i / 44) * PI * 2;
					return p
						.clone()
						.addScaledVector(side, r * cos(a))
						.addScaledVector(up, r * sin(a));
				}),
				() => 0.06 * (1 - f) + 0.014,
				k % 2 ? pale : azure,
				0.8 * (1 - f) * fly,
				k,
			);
		}
		for (let k = 0; k < 18; k++) {
			const a = k * 2.4;
			const r = 0.5 + 1.7 * hash(k + 3);
			const slide = fract(hash(k + 21) + t * 6);
			streams.add(
				Array.from({ length: 13 }, (_, i) => {
					const past = t + 0.012 - 0.035 * slide - (i / 12) * 0.055;
					return offset(bird(past), 0, r * cos(a), r * sin(a));
				}),
				(u) => 0.045 * (1 - 0.6 * u),
				k % 2 ? azure : gold,
				0.9 * fly * sin(PI * slide),
				k / 18,
			);
		}
		// Each wing tip draws a line in its own colour.
		for (const [k, tip] of tips.entries()) {
			const lag = tip.clone().sub(at);
			streams.add(
				Array.from({ length: 24 }, (_, i) =>
					bird(t - i * 0.0042).addScaledVector(lag, 1 - 0.012 * i),
				),
				(u) => 0.075 * (1 - u) + 0.008,
				k ? gold : azure,
				1.1 * fly,
				k,
			);
		}
		for (let i = 0; i < 36; i++) {
			const f = fract(hash(i) + t * 5);
			const p = bird(t - 0.012 - 0.07 * f);
			clouds.add(
				offset(
					p,
					0,
					(hash(i + 3) - 0.5) * 1.6 * (0.5 + f),
					(hash(i + 6) - 0.5) * 1.6 * (0.5 + f),
				),
				0.24 + 0.4 * f,
				i % 2 ? 0x9fd6ff : 0xffdc9a,
				0.24 * fly * sin(PI * f),
				{ seed: hash(i + 9), fire: 0.4 },
			);
		}
	}

	function strike({ t, target: goal, foot, contested }: Cast) {
		const after = Math.max(0, (t - 0.676) / 0.305);
		const spread = 1 - (1 - after) ** 3;
		blow({
			at: offset(goal, 0, 0.05, 0.4),
			size: 1.2 + 2.1 * spread,
			strength: 0.6,
			age: Math.min(1, 0.12 + after * 1.25),
			color: gold,
		});
		crater({
			at: offset(foot, 0, 0.03),
			size: 1.1 + 1.8 * spread,
			strength: 1 - step(after, 0.5, 0.98),
			age: step(after, 0, 0.12),
			spin: -after * 5,
			color: gold,
		});
		cracks({
			at: offset(foot, 0, 0.014),
			size: 2.9,
			strength: 0.7,
			age: after,
			color: azure,
		});
		splash(offset(foot, 0, 0.02), after * 1.02, 1.7, contested ? 1.6 : 2.5);
		for (let k = 0; k < 4; k++) {
			const f = (after - k * 0.07) / 0.6;
			if (f <= 0 || f >= 1) continue;
			streams.add(
				Array.from({ length: 57 }, (_, i) =>
					orbit(foot, (i / 56) * PI * 2, 0.5 + 2.9 * f, 0.08 + 0.12 * k * f),
				),
				() => 0.13 * (1 - f) + 0.015,
				k % 2 ? gold : azure,
				0.95 * (1 - f),
				k,
			);
		}
		// Torn feathers of both colours whirl away from the blow.
		for (let i = 0; i < 90; i++) {
			const a = i * 2.4 + 1.6 * spread;
			const r = (0.4 + 2.4 * hash(i + 3)) * spread;
			const p = orbit(
				goal,
				a,
				r,
				(hash(i + 8) * 2.2 - 0.5) * spread - 1.1 * after * after,
			);
			if (p.y < foot.y + 0.03) continue;
			const long = 0.11 + 0.13 * hash(i + 9);
			const b = a + after * 7 + i;
			const q = offset(
				p,
				long * cos(b),
				long * 0.5 * sin(b * 1.3),
				long * sin(b),
			);
			const live = 1 - step(after, 0.45, 0.98);
			const color = i % 2 ? azure : gold;
			fx.segment(p, q, 0.034 * live, color);
			if (i % 3 === 0) fx.glow(p, q, 0.07 * live, color, 0.8);
		}
	}

	return (cast: Cast, flight: Flight) => {
		breach(cast, flight);
		change(cast, flight);
		wake(cast, flight);
		if (!cast.miss && cast.t >= 0.676) strike(cast);
	};
}
