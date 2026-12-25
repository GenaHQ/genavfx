import { Matrix4, Vector3 } from "three";
import { cos, fract, hash, offset, PI, sin, step } from "../ultimate-palette";
import { sculpted, swarm } from "./figure";
import { starShape } from "./heavenly-tribulation-body";
import {
	type Lightning,
	nine,
	violet,
	white,
} from "./heavenly-tribulation-bolts";
import type { Cast, SummonStage } from "./stage";

/** Height of the vortex on the screen relative to its breadth: it is a ceiling seen from below. */
const slant = 0.4;

/** Eye of the storm seen from below: spiral arms, two rings of ancient signs and the opening. */
const eye = `
 vec2 q=vec2(p.x,p.y/${slant.toFixed(2)});
 float r=length(q);if(r>1.)discard;
 float a=atan(q.y,q.x);
 float open=smoothstep(age*1.2,age*1.2-.25,r);
 // Arms of cloud wind into the eye, lit along their edges.
 float wind=a+3.4*log(r+.06)+clock*.75;
 float n=fbm(vec3(cos(wind)*2.1,sin(wind)*2.1,r*4.-clock*.12));
 float arm=.5+.5*sin(wind*3.+n*4.);
 float edge=pow(arm,5.)*smoothstep(.24,.42,r)*smoothstep(1.,.62,r);
 vec3 c=tint*edge*(.25+.75*n);
 float sheet=pow(max(0.,noise3(vec3(q*2.4,floor(clock*7.)))-.42)*1.72,3.);
 c+=(tint+.25)*sheet*.9*smoothstep(1.,.4,r);
 // The opening burns white at its rim.
 c+=(tint*.8+.35)*exp(-abs(r-.26)*34.)*(.7+.3*sin(a*9.-clock*6.));
 c+=tint*.55*exp(-r*r*16.);
 for(int j=0;j<2;j++){
  float at=j==0?.43:.62,wide=j==0?.05:.062,count=j==0?18.:26.,way=j==0?-1.:1.;
  c+=(tint+.15)*(stroke(r-at+wide*1.35,.003)+stroke(r-at-wide*1.35,.003));
  float b=(a+way*clock*.22)*count/6.28318;
  float cell=mod(floor(b),count);
  vec2 g=vec2((fract(b)-.5)*2.*(at*3.1416/count)/wide,(r-at)/wide);
  float d=9.;
  for(int k=0;k<5;k++){
   float h=hash1(vec3(cell,float(k),float(j)+3.)),m=hash1(vec3(cell,float(k)+1.,float(j)+3.));
   vec2 s=vec2(mod(floor(h*9.),3.)-1.,floor(h*3.)-1.)*.72,e=vec2(mod(floor(m*9.),3.)-1.,floor(m*3.)-1.)*.72;
   vec2 w=e-s;
   d=min(d,length(g-s-w*clamp(dot(g-s,w)/max(dot(w,w),.001),0.,1.)));
  }
  float lit=.45+.55*pow(.5+.5*sin(cell*2.4-clock*5.),3.);
  c+=(tint*.7+.55)*(1.-smoothstep(.09,.2,d))*lit;
  c+=tint*.35*exp(-d*3.2)*lit*step(abs(g.y),1.4);
 }
 emit(c,open*smoothstep(1.,.86,r));
`;

/** Everything in the sky: the cloud decks, their inner fire, the thunder stars and the beasts. */
export function tribulationStorm(stage: SummonStage, bolts: Lightning) {
	const { mark, clouds, streams, fx, layer } = stage;
	const ring = mark(eye, { flat: false });
	const stars = swarm(layer, sculpted("thunder star", starShape), 9, {
		tint: 0x9fb0ff,
		rim: 0xffffff,
		grain: 2,
		relief: 0.2,
	});
	const [matrix, turn] = [new Matrix4(), new Matrix4()];
	const size = new Vector3();

	/** A point of the ceiling by angle and distance from the eye, `drop` below it. */
	const roof = (heart: Vector3, a: number, r: number, drop = 0) =>
		offset(heart, r * cos(a), r * slant * sin(a) - drop, r * 0.85 * sin(a));

	/** Three decks of cloud turn round the eye. The lower ones hang further out. */
	function decks({ t }: Cast, heart: Vector3, open: number, leave: number) {
		const tones = [0x1b1e42, 0x2c3063, 0x424892];
		for (let i = 0; i < 200; i++) {
			const deck = i % 3;
			const h = hash(i + 11);
			const born = step(open, 0.55 * h, 0.4 + 0.6 * h);
			if (born <= 0) continue;
			// Puffs sit on three arms and drift inwards.
			const r = 1.35 + 0.3 * deck + 3.9 * hash(i + 3) ** 1.15;
			const a =
				((i % 5) / 5) * 2 * PI +
				2.1 * Math.log(r) +
				0.9 * h +
				t * (5.2 / (0.6 + r));
			const wide = r * (1.35 - 0.35 * open + 0.5 * leave);
			const p = roof(heart, a, wide, 0.26 * deck - 0.95 + 0.3 * hash(i + 21));
			// Cloud between the viewer and the eye is thin, or it would hide the stars.
			const veil = step(sin(a), 0.05, 0.5) * (1 - step(r, 2.9, 4));
			const lit = bolts.flicker(t, i % 13, 26);
			clouds.add(
				p,
				(0.85 + 0.75 * hash(i + 5)) * (0.7 + 0.3 * born) * (1 - 0.16 * deck),
				lit > 0.8 ? 0x6468c8 : tones[(deck + (i % 2)) % 3],
				0.86 * born * (1 - leave) * (1 - 0.7 * veil),
				{ seed: h, spin: a + t, stretch: 0.72, roof: 0.9 },
			);
		}
		// Sheet lightning glows inside the cloud and makes its thickness visible.
		for (let i = 0; i < 34; i++) {
			const beat = Math.floor(t * 24 + hash(i) * 5);
			const n = i * 13 + beat;
			const glow = bolts.flicker(t, i, 48);
			if (hash(n) < 0.45) continue;
			const p = roof(
				heart,
				hash(n + 1) * 2 * PI,
				1.1 + 2.9 * hash(n + 2),
				0.25 * hash(n + 3),
			);
			clouds.add(
				p,
				0.45 + 0.75 * hash(n + 4),
				hash(n + 5) > 0.3 ? 0x5a5cff : 0x9a6bff,
				0.42 * glow * open * (1 - leave),
				{ fire: 0.95, seed: hash(n + 6), stretch: 0.7, roof: 0.6 },
			);
		}
		// Bolts leap from deck to deck.
		for (let k = 0; k < 5; k++) {
			const n = k * 29 + Math.floor(t * 30 + k * 0.4);
			const a = hash(n) * 2 * PI;
			const r = 1.3 + 2 * hash(n + 1);
			bolts.bolt(
				roof(heart, a, r, 0.2),
				roof(
					heart,
					a + 0.5 + 0.7 * hash(n + 2),
					r + 1.2 * hash(n + 3) - 0.4,
					0.55,
				),
				{
					width: 0.075,
					color: k % 2 ? violet : 0x6fa4ff,
					strength: 0.95 * bolts.flicker(t, k + 60) * open * (1 - leave),
					seed: n,
					forks: 1,
				},
			);
		}
	}

	/** Nine kinds of thunder gather into stars, circle the eye and follow the finger down. */
	function thunder(cast: Cast, heart: Vector3, tipAt: Vector3, leave: number) {
		const { t, clock, opacity, target, contested } = cast;
		stars.begin();
		const dive = step(t, 0.45, 0.665);
		for (const [i, color] of nine.entries()) {
			const start = 0.1 + 0.016 * i;
			const born = step(t, start, start + 0.09);
			if (born <= 0) continue;
			const way = (time: number) => {
				const f = step(time, 0.45, 0.665);
				const a = (i / 9) * 2 * PI + time * 7.5 + 9 * f * f;
				const r =
					2.35 * (1 - 0.18 * step(time, 0.3, 0.42)) * (1 - f) + 0.62 * f;
				const p = roof(heart, a, r, 0.85 + 0.12 * sin(time * 20 + i * 2));
				// On the way down the circle lies level around the finger.
				const low = offset(
					tipAt,
					r * cos(a),
					0.5 + 1.6 * (i / 9) + 0.25 * r * sin(a),
					r * sin(a),
				);
				return p.lerp(low, f);
			};
			const at = way(t);
			const after = contested ? 0 : step(t, 0.675, 0.7);
			if (after > 0) at.lerp(target, after);
			const live = born * (1 - after) * (1 - leave);
			const s = (0.2 + 0.035 * (i % 3)) * live * (1 - 0.3 * dive);
			matrix
				.makeRotationY(t * 11 + i)
				.multiply(turn.makeRotationX(t * 8 + i * 2))
				.scale(size.set(s, s, s))
				.setPosition(at);
			if (s > 0.004) stars.add(matrix);
			fx.glow(
				offset(at, -0.012, 0),
				offset(at, 0.012, 0),
				0.52 * live,
				color,
				1.5,
			);
			clouds.add(at, 0.46 * live, color, 0.8 * live, {
				fire: 1,
				seed: hash(i),
				spin: t * 9,
			});
			// Its colour trails behind it.
			streams.add(
				Array.from({ length: 13 }, (_, k) =>
					k ? way(Math.max(start, t - k * 0.0062)) : at,
				),
				(u) => 0.12 * (1 - u) + 0.01,
				color,
				1.1 * live,
				i / 9,
			);
			// Lightning condenses into the star while it is born, and jumps between them later.
			const n = i * 41 + Math.floor(t * 40);
			if (born < 1)
				for (let k = 0; k < 2; k++)
					bolts.bolt(
						roof(heart, hash(n + k) * 2 * PI, 2.2 + 1.6 * hash(n + k + 4), 0),
						at,
						{
							width: 0.07,
							color,
							strength: 1.1 * sin(PI * born),
							seed: n + k,
							forks: 1,
							strikes: true,
						},
					);
			else if (hash(n) > 0.62 && live > 0.1) {
				const next = ((i + 1) / 9) * 2 * PI + 0;
				bolts.bolt(
					at,
					dive > 0.02
						? tipAt.clone().add(new Vector3(0, 0.6 * hash(n + 3), 0))
						: roof(heart, next + t * 7.5, 2.3, 0.62),
					{
						width: 0.045,
						color,
						strength: 0.75 * live,
						seed: n,
						detail: 3,
						forks: 0,
						strikes: true,
					},
				);
			}
		}
		stars.show({
			clock,
			form: 1,
			opacity,
			spirit: 0.12,
			heat: 0.3 * dive,
			flash: 0.3 * step(t, 0.4, 0.43) * (1 - step(t, 0.45, 0.52)),
		});
	}

	/** Shapes that show for a moment when the cloud lights up. */
	function visions({ t, dir }: Cast, heart: Vector3) {
		const seen = (from: number, to: number) =>
			t < from || t > to
				? 0
				: Math.min(1, 1.6 * sin((PI * (t - from)) / (to - from))) *
					bolts.flicker(t, 7, 70);
		const look = (strength: number, color: number) => ({
			width: 0.07,
			color,
			strength: 1.25 * strength,
			seed: Math.floor(t * 45),
		});
		const serpent = seen(0.19, 0.31);
		if (serpent > 0)
			bolts.serpent(
				roof(heart, 3.35, 2.5, 1.25),
				dir,
				1.05,
				look(serpent, 0x6f8cff),
				t * 30,
			);
		const bird = seen(0.26, 0.39);
		if (bird > 0)
			bolts.bird(
				roof(heart, -0.5, 1.9, 1.35),
				-dir,
				0.95,
				look(bird, 0xb07bff),
				t * 40,
			);
		for (let k = 0; k < 3; k++) {
			const arms = seen(0.33 + 0.018 * k, 0.42 + 0.018 * k);
			if (arms > 0)
				bolts.halberd(
					roof(heart, 3.6 + k * 1.15, 2.15, 1.05),
					k % 2 ? 1 : -1,
					0.72,
					look(arms, k % 2 ? 0x57c8ff : white),
				);
		}
		const last = seen(0.44, 0.53);
		if (last > 0) {
			bolts.serpent(
				roof(heart, -0.35, 2.2, 1.5),
				-dir,
				0.95,
				look(last, 0x59d0ff),
				t * 30,
			);
			bolts.bird(
				roof(heart, 3.4, 2.5, 1.4),
				dir,
				0.8,
				look(last, 0x8f7bff),
				t * 40,
			);
		}
	}
	/** Curtains of rain fall under the storm. */
	function rain(
		{ t, foot }: Cast,
		heart: Vector3,
		open: number,
		leave: number,
	) {
		for (let i = 0; i < 90; i++) {
			const f = fract(hash(i + 5) + t * 5.5);
			const a = i * 2.4;
			const r = 0.9 + 3 * hash(i + 8);
			const top = heart.y - 0.7;
			const p = offset(heart, r * cos(a), 0, 0.85 * r * sin(a));
			p.y = top - (top - foot.y) * f;
			fx.glow(
				p,
				offset(p, 0.02, 0.22 + 0.2 * hash(i)),
				0.007,
				0x93a4e8,
				0.55 * open * (1 - leave) * sin(PI * f),
			);
		}
	}
	return (cast: Cast, heart: Vector3, tipAt: Vector3, leave: number) => {
		const { t } = cast;
		const open = step(t, 0, 0.2);
		ring({
			// Behind the arm, which would drown in its light.
			at: offset(heart, 0, -0.1, -0.7),
			size: 3.7 * (0.9 + 0.1 * open + 0.12 * leave),
			strength: 1.05 * open * (1 - leave),
			age: open * (1 - 0.4 * leave),
			color: 0x6a6cff,
		});
		decks(cast, heart, open, leave);
		thunder(cast, heart, tipAt, leave);
		visions(cast, heart);
		rain(cast, heart, open, leave);
	};
}
