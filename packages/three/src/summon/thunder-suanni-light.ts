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
import type { SuanniRig } from "./thunder-suanni-body";

const gold = 0xffc23a,
	pale = 0xfff3c4,
	azure = 0x5ab4ff,
	storm = 0x2c2a48;

/** A band of square spirals, the old sign for thunder, round eight forked bolts. */
const thunderSeal = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 float l=stroke(r-.965,.009)+stroke(r-.74,.006)+stroke(r-.7,.004)+stroke(r-.29,.007);
 float n=26.;
 vec2 q=vec2(fract((a+clock*.05)/6.2831853*n)-.5,(r-.852)/.205);
 float box=max(abs(q.x),abs(q.y));
 float coil=fract(box*4.4-(atan(q.y,q.x*sign(fract((a+clock*.05)/6.2831853*n*.5)-.5)))/6.2831853);
 l+=(1.-smoothstep(.13,.2,abs(coil-.5)))*step(box,.46)*step(.05,box);
 float turnA=a-clock*.09;
 float cell=(fract(turnA/6.2831853*8.)-.5)*.7854;
 float zig=.13*(abs(fract(r*7.5)-.5)*4.-1.)*(1.-smoothstep(.3,.7,r)*.5);
 float bolt=abs(cell-zig)*r;
 float inside=smoothstep(.3,.33,r)*(1.-smoothstep(.66,.69,r));
 l+=(1.-smoothstep(.014,.024,bolt))*inside+exp(-bolt*38.)*.4*inside;
 float swirl=fract((a+clock*.5+4.2*r)/6.2831853*3.);
 l+=(1.-smoothstep(.12,.2,abs(swirl-.5)))*(1.-smoothstep(.2,.26,r))*smoothstep(.02,.07,r);
 float drawn=smoothstep(r-.12,r+.02,age*1.15);
 float hum=.75+.25*sin(clock*21.+r*9.);
 emit((tint*(l*1.05+exp(-abs(r-.74)*9.)*.12)+l*l*.13)*hum,drawn);
`;
/** A ball of plasma: a white heart, a thin shell and threads that jump between them. */
const plasma = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 float beat=floor(clock*11.);
 float churn=fbm(vec3(p*3.4,clock*2.1));
 float heart=exp(-r*r*26.)*1.6+exp(-r*r*7.)*.5;
 float shell=exp(-abs(r-.6-.1*(churn-.5))*17.);
 float threads=0.;
 for(int i=0;i<7;i++){
  float f=float(i);
  float c=6.2831853*hash1(vec3(f,beat,2.))+1.5*(noise3(vec3(r*5.,f*4.,beat))-.5);
  float d=abs(mod(a-c+3.1415927,6.2831853)-3.1415927)*max(r,.05);
  threads+=exp(-d*58.)*(1.-smoothstep(.55,.92,r));
 }
 float halo=exp(-r*4.)*.55*(1.-smoothstep(.7,1.,r));
 vec3 blue=vec3(.35,.68,1.);
 emit(tint*(shell*(.5+churn)+halo)+blue*threads*.9+vec3(1.,.97,.86)*(heart+threads*threads*.55),1.);
`;
/** Forks that shoot out of the point of contact. */
const discharge = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 float beat=floor(clock*10.);
 float open=min(1.,age*7.);
 float l=0.;
 for(int i=0;i<13;i++){
  float f=float(i);
  float c=(f+.8*hash1(vec3(f,2.,1.)))*.4833;
  float j=.9*(noise3(vec3(r*6.,f*3.,beat))-.5)+.35*(noise3(vec3(r*19.,f*5.,beat))-.5);
  float d=abs(mod(a-c-j+3.1415927,6.2831853)-3.1415927)*max(r,.03);
  float reach=(.4+.58*hash1(vec3(f,5.,beat)))*open;
  l+=(exp(-d*95.)+.3*exp(-d*22.))*(1.-smoothstep(reach*.5,reach,r));
 }
 float heart=exp(-r*r*(34.+60.*age))*(1.-smoothstep(.1,.5,age))*1.1;
 float ring=exp(-abs(r-open*.8)*22.)*(1.-smoothstep(.05,.3,age));
 emit(tint*(l*1.15+ring*.8)+vec3(1.,.97,.88)*(heart+l*l*.35),1.-smoothstep(.3,.85,age));
`;

interface Fork {
	seed: number;
	width: number;
	strength: number;
	color?: number;
	/** How far the line strays, as a share of its length. */
	stray?: number;
	parts?: number;
	forks?: number;
}

/** Storm, seal and lightning of the thunder lion. */
export function suanniLight({ mark, clouds, streams, fx }: SummonStage) {
	const seal = mark(thunderSeal),
		dent = mark(fissure),
		cracks = mark(fissure);
	const ball = mark(plasma, { flat: false }),
		burst = mark(discharge, { flat: false });
	const side = new Vector3(),
		rise = new Vector3(),
		line = new Vector3();

	/** A jagged bolt that jumps to a new path some twenty times a second. */
	function bolt(t: number, a: Vector3, b: Vector3, fork: Fork) {
		const { seed, width, strength, color = gold } = fork;
		const { stray = 0.13, parts = 11, forks = 0 } = fork;
		if (strength < 0.02) return;
		const beat = Math.floor(t * 58) * 7.7 + seed * 91.7;
		line.subVectors(b, a);
		const long = line.length();
		if (long < 0.001) return;
		side.set(-line.z, 0, line.x);
		if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
		side.normalize();
		rise.crossVectors(side, line).normalize();
		const [u1, u2] = [side.clone(), rise.clone()];
		const path = Array.from({ length: parts + 1 }, (_, i) => {
			const u = i / parts;
			// Both ends stay fixed while the middle wanders.
			const loose = long * stray * Math.min(1, 3.2 * sin(PI * u));
			return a
				.clone()
				.lerp(b, u)
				.addScaledVector(u1, loose * (hash(beat + i * 3.1) - 0.5))
				.addScaledVector(u2, loose * (hash(beat + i * 5.3 + 40) - 0.5));
		});
		for (let i = 0; i < parts; i++) {
			const thin = width * (1 - (0.45 * i) / parts);
			fx.glow(path[i], path[i + 1], thin * 4, color, 0.5 * strength);
			fx.glow(path[i], path[i + 1], thin * 1.3, 0xfffbea, 1.15 * strength);
		}
		for (let k = 0; k < forks; k++) {
			const i = 1 + Math.floor(hash(beat + k * 9.1) * (parts - 2));
			const tip = path[i]
				.clone()
				.addScaledVector(line.clone().normalize(), long * 0.16)
				.addScaledVector(u1, long * 0.36 * (hash(beat + k * 2.3) - 0.5))
				.addScaledVector(u2, long * 0.36 * (hash(beat + k * 4.9) - 0.5));
			bolt(t, path[i], tip, {
				seed: seed + 11 + k,
				width: width * 0.5,
				strength: strength * 0.75,
				color,
				parts: 5,
				stray: 0.3,
			});
		}
	}

	/** Storm clouds gather, and one great bolt carries the beast to the ground. */
	function descend({ t, dir, caster }: Cast) {
		const den = offset(caster, -dir * 1.5, 0.02, -1.35);
		const breast = offset(den, dir * 0.4, 0);
		seal({
			at: breast,
			size: 2.75,
			strength: step(t, 0, 0.08) * (1 - step(t, 0.46, 0.62)),
			age: step(t, 0, 0.15),
			color: gold,
		});
		const cloud = step(t, 0, 0.07) * (1 - step(t, 0.2, 0.36));
		for (let i = 0; i < 30; i++) {
			const h = hash(i + 12);
			const lit = hash(i + Math.floor(t * 50) * 3) > 0.82 ? 0.5 : 0;
			clouds.add(
				orbit(
					breast,
					i * 2.4 + t * 2.2,
					2.1 * Math.sqrt(i / 30),
					3.95 + 0.45 * h,
				),
				0.72 + 0.5 * h,
				lit ? 0xffd98a : storm,
				0.55 * cloud,
				{ seed: h, stretch: 0.62, fire: lit },
			);
		}
		const fall = step(t, 0.05, 0.08) * (1 - step(t, 0.18, 0.24));
		for (let k = 0; k < 4; k++) {
			const a = k * 1.7 + 0.5;
			bolt(
				t,
				orbit(breast, a, 0.7 + 0.5 * hash(k), 4.1),
				orbit(breast, a + 0.6, 0.35 + 0.75 * hash(k + 5), 0.02),
				{
					seed: k,
					width: 0.05 + 0.02 * hash(k + 2),
					strength: fall * (hash(k + Math.floor(t * 58)) > 0.3 ? 1 : 0.25),
					color: k % 2 ? azure : gold,
					forks: 2,
				},
			);
		}
		const after = Math.max(0, Math.min(1, (t - 0.162) / 0.26));
		if (after <= 0 || after >= 1) return;
		const spread = 1 - (1 - after) ** 3;
		dent({
			at: offset(breast, 0, 0.006),
			size: 2.5,
			strength: 0.75,
			age: after,
			color: gold,
		});
		for (let k = 0; k < 2; k++) {
			const r = (1.1 + 2.1 * spread) * (1 - 0.22 * k);
			streams.add(
				Array.from({ length: 49 }, (_, i) =>
					orbit(breast, (i / 48) * PI * 2, r, 0.08 + 0.1 * k),
				),
				() => 0.2 * (1 - after) + 0.02,
				k ? pale : gold,
				1.1 * (1 - after),
				k,
			);
		}
		for (let i = 0; i < 34; i++)
			clouds.add(
				orbit(
					breast,
					i * 2.4,
					(0.9 + 2.1 * hash(i)) * spread,
					0.16 + 0.4 * after,
				),
				(0.36 + 0.3 * hash(i + 2)) * (0.6 + 0.7 * spread),
				i % 3 ? 0xb8945a : 0xffe2a0,
				0.4 * (1 - after),
				{ seed: hash(i + 31), stretch: 0.62 },
			);
	}

	/** Rings of thunder leave the open mouth. */
	function roar({ t, dir }: Cast, mouth: Vector3) {
		for (let k = 0; k < 5; k++) {
			const f = (t - 0.222 - k * 0.022) / 0.1;
			if (f <= 0 || f >= 1) continue;
			const r = 0.16 + 1.5 * f;
			const beat = Math.floor(t * 58) + k * 13;
			const ring = Array.from({ length: 61 }, (_, i) => {
				const a = (i / 60) * PI * 2;
				const jag = 0.07 * f * (hash((i % 60) + beat * 1.7) - 0.5);
				return offset(
					mouth,
					dir * (0.1 + 1.9 * f + 2.4 * jag),
					(r + jag) * cos(a) + 0.3 * f,
					(r + jag) * sin(a),
				);
			});
			streams.add(
				ring,
				() => 0.17 * (1 - f) + 0.035,
				k % 2 ? pale : gold,
				1.25 * (1 - f),
				k,
			);
		}
	}

	/** Sparks run through the mane all the while, and jump from the paws in the charge. */
	function crackle({ t }: Cast, beast: SuanniRig, share: number) {
		const live = share * step(t, 0.12, 0.2);
		if (live <= 0) return;
		const beat = Math.floor(t * 46);
		const wild = 0.55 + 0.45 * step(t, 0.33, 0.42) * (1 - step(t, 0.72, 0.86));
		const spot = (seed: number) => {
			const a = PI * 2 * hash(seed);
			const back = hash(seed + 7);
			return beast.locate(
				back > 0.5 ? "neck" : "head",
				1.38 - 0.6 * back + 0.2 * back * -cos(a),
				1.63 - 0.28 * back + (0.46 + 0.07 * back) * cos(a),
				(0.5 + 0.06 * back) * sin(a),
			);
		};
		for (let k = 0; k < 9; k++) {
			const seed = beat * 5.3 + k * 17;
			if (hash(seed + 3) > wild) continue;
			bolt(t, spot(seed), spot(seed + 1.37), {
				seed: k + 30,
				width: 0.013,
				strength: 0.85 * live,
				color: k % 3 ? azure : gold,
				parts: 6,
				stray: 0.34,
			});
		}
		const run = share * step(t, 0.41, 0.45) * (1 - step(t, 0.7, 0.8));
		if (run <= 0) return;
		for (const [k, [name, x, z]] of (
			[
				["pawR", 0.8, 0.38],
				["pawL", 0.8, -0.38],
				["footR", -0.7, 0.31],
				["footL", -0.7, -0.31],
			] as const
		).entries()) {
			const p = beast.locate(name, x, 0.05, z);
			const low = 1 - step(p.y, 0.15, 0.6);
			for (let i = 0; i < 2; i++) {
				const a = PI * 2 * hash(beat + k * 9 + i * 31);
				bolt(t, p, orbit(p, a, 0.5 + 0.4 * hash(beat + i), 0.02 - p.y), {
					seed: k * 3 + i + 60,
					width: 0.016,
					strength: run * low,
					color: i ? azure : gold,
					parts: 6,
					stray: 0.3,
				});
			}
		}
	}

	/** Thunder gathers between the jaws, rides there through the charge, then flies. */
	function gather(cast: Cast, mouth: Vector3, jaws: Vector3) {
		const { t, target: goal, dir, miss, contested } = cast;
		const grown = step(t, 0.325, 0.42);
		if (grown <= 0) return;
		const f = Math.max(0, (t - 0.645) / 0.035);
		const p = jaws.clone();
		if (f > 0) p.lerp(goal, Math.min(1, f));
		// A shot that misses carries on past the enemy and dies.
		if (miss && !contested && f > 1) p.x += dir * 1.1 * (f - 1);
		const fade =
			miss && !contested ? 1 - step(t, 0.68, 0.74) : 1 - step(t, 0.675, 0.7);
		const beat = 0.94 + 0.06 * sin(t * 190);
		ball({
			at: p,
			size: (0.62 * grown + 0.34 * Math.min(1, f)) * beat,
			strength: grown * fade,
			color: gold,
		});
		const pull = grown * (1 - step(t, 0.4, 0.45));
		for (let i = 0; i < 30; i++) {
			const u = fract(hash(i) + t * 9);
			const a = i * 2.4,
				tilt = PI * (hash(i + 9) - 0.5);
			const r = 1.7 * (1 - u) ** 1.5 + 0.1;
			const out = new Vector3(
				cos(a) * cos(tilt),
				sin(tilt),
				sin(a) * cos(tilt),
			);
			const from = jaws.clone().addScaledVector(out, r);
			fx.glow(
				from,
				jaws.clone().addScaledVector(out, r * 0.78),
				0.03,
				i % 3 ? gold : azure,
				pull * sin(PI * u),
			);
		}
		// The shot leaves a broken trail behind it.
		if (f > 0)
			for (let k = 0; k < 2; k++)
				bolt(t, mouth, p, {
					seed: k + 80,
					width: 0.045,
					strength: fade,
					color: k ? azure : gold,
					forks: 2,
				});
	}

	/** Chain lightning: jaws to enemy, enemy to ground, and from each strike to the next. */
	function strike({ t, target: goal, foot, contested }: Cast, mouth: Vector3) {
		const after = Math.max(0, (t - 0.675) / 0.31);
		const flow = 1 - step(t, 0.79, 0.86);
		const beam = contested ? 1 - step(t, 0.69, 0.75) : flow;
		for (let k = 0; k < 3; k++)
			bolt(t, mouth, goal, {
				seed: k + 100,
				width: k ? 0.024 : 0.04,
				strength: 0.8 * beam * (0.75 + 0.25 * sin(t * 140 + k * 2)),
				color: k === 1 ? azure : gold,
				stray: 0.16 + 0.1 * k,
				forks: k ? 1 : 3,
			});
		// The sky answers with three strikes, one after another.
		for (let k = 0; k < 3; k++) {
			const own = (t - 0.676 - k * 0.04) / 0.085;
			if (own <= 0 || own >= 1) continue;
			const top = offset(goal, 1.3 * (hash(k + 3) - 0.5), 5.2, -0.6 * hash(k));
			bolt(t, top, offset(goal, 0, 0.1), {
				seed: k + 120,
				width: 0.075 * (1 - 0.5 * own),
				strength: 1.15 * (1 - own * own),
				color: k % 2 ? azure : gold,
				parts: 15,
				forks: 4,
			});
		}
		const links = 7;
		const node = (i: number) =>
			orbit(
				foot,
				i * ((PI * 2) / links) + 0.4,
				1.35 + 0.95 * hash((i % links) + 21),
				0.05,
			);
		for (let i = 0; i < links; i++) {
			const own = step(t, 0.68 + i * 0.009, 0.69 + i * 0.009) * flow;
			const lit = hash(i * 3 + Math.floor(t * 40)) > 0.35 ? 1 : 0.2;
			bolt(t, goal, node(i), {
				seed: i + 140,
				width: 0.026,
				strength: own * lit,
				color: i % 2 ? azure : gold,
				parts: 9,
				stray: 0.2,
			});
			bolt(t, node(i), node(i + 1), {
				seed: i + 160,
				width: 0.022,
				strength: own * (1.2 - lit),
				color: i % 2 ? gold : azure,
				parts: 8,
				stray: 0.22,
			});
		}
		burst({
			at: offset(goal, 0, 0, 0.3),
			size: 2.3,
			strength: 1,
			age: after,
			color: gold,
		});
		cracks({
			at: offset(foot, 0, 0.012),
			size: 2.7,
			strength: 0.95,
			age: after,
			color: gold,
		});
		debris(goal, foot, after);
	}
	function debris(goal: Vector3, foot: Vector3, after: number) {
		const spread = 1 - (1 - after) ** 3;
		for (let i = 0; i < 46; i++)
			clouds.add(
				orbit(
					foot,
					i * 2.4,
					(0.6 + 2.1 * hash(i)) * spread,
					0.2 + 0.8 * hash(i + 4) * spread,
				),
				(0.36 + 0.36 * hash(i + 2)) * (0.6 + 0.8 * spread),
				i % 4 === 0 ? 0xffe6a8 : i % 4 === 1 ? 0x8a7a92 : 0x5c5064,
				0.46 * (1 - step(after, 0.15, 0.8)),
				{ seed: hash(i + 31), stretch: 0.72, fire: i % 4 ? 0 : 0.6 },
			);
		// Splinters of stone fly up, and sparks hop after them.
		for (let i = 0; i < 90; i++) {
			const a = i * 2.4;
			const far = (0.5 + 2.7 * hash(i + 3)) * spread;
			const p = orbit(
				goal,
				a,
				far,
				(hash(i + 8) * 2.6 - 0.3) * spread - 2.4 * after * after,
			);
			if (p.y < foot.y + 0.02) continue;
			const long = 0.05 + 0.16 * hash(i + 9);
			const q = offset(
				p,
				long * cos(a + after * 9),
				long * sin(a + after * 9),
				long * 0.4,
			);
			if (i % 2) fx.segment(p, q, 0.032 * (1 - after), i % 3 ? 0x7a6242 : pale);
			else fx.glow(p, q, 0.05 * (1 - after), i % 3 ? gold : azure, 1);
		}
	}

	return (cast: Cast, beast: SuanniRig, share: number) => {
		const { t } = cast;
		const mouth = beast.locate("head", 1.68, 1.4, 0);
		const jaws = beast.locate("head", 1.86, 1.36, 0);
		descend(cast);
		roar(cast, mouth);
		crackle(cast, beast, share);
		gather(cast, mouth, jaws);
		if (!cast.miss && t >= 0.675) strike(cast, mouth);
	};
}
