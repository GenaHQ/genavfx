import * as T from "three";
import type { Masonry } from "./duel-set-geometry";

const { sin, cos, PI, abs, sqrt } = Math;
const gold = 0xd99a34,
	marble = 0x9d95a6,
	lacquer = 0x9c2622,
	timber = 0x3a1d22;

/** Smooth noise from a few waves. It repeats too rarely to notice on one mountain. */
const waves = (x: number, y: number, z: number) =>
	sin(x * 1.7 + 2.1 * sin(y * 1.3)) * cos(z * 1.9 + 1.4 * sin(x * 0.9)) +
	0.5 * sin(y * 3.1 + 1.7 * cos(z * 2.7)) * cos(x * 3.7) +
	0.25 * sin(x * 7.3 + y * 5.1) * cos(z * 6.7 - y * 2.3);

/** One limestone tower with ledges, a green cap and streaks where water ran down. */
function karst(
	stone: Masonry,
	x: number,
	z: number,
	h: number,
	r: number,
	seed: number,
) {
	const rock = new T.CylinderGeometry(1, 1, 1, 22, 26, false);
	const p = rock.getAttribute("position");
	const tones = new Float32Array(p.count * 3);
	const bare = new T.Color(0x6a5a7c),
		dark = new T.Color(0x3a3050),
		green = new T.Color(0x3f7a5c),
		tone = new T.Color();
	for (let i = 0; i < p.count; i++) {
		const [X, Y, Z] = [p.getX(i), p.getY(i) + 0.5, p.getZ(i)];
		const flat = sqrt(X * X + Z * Z);
		const a = Math.atan2(Z, X);
		const [c, d] = [cos(a), sin(a)];
		const rough = waves(c * 1.6 + seed, Y * h * 0.42 + seed, d * 1.6 - seed);
		// Upright walls, ledges and a round head.
		const ledge = 0.09 * sin(Y * h * 1.5 + rough + seed);
		const head = sqrt(Math.max(0, 1 - Math.max(0, (Y - 0.72) / 0.29) ** 2));
		const wide =
			r *
			(1.35 - 0.62 * Y ** 0.7) *
			(1 + 0.24 * rough + ledge + 0.1 * sin(a * 5 + seed * 3)) *
			head *
			flat;
		p.setXYZ(i, wide * c, Y * h - 1.2, wide * d);
		const streak = 0.5 + 0.5 * sin(a * 23 + 4 * rough);
		const moss = Math.max(
			0,
			Math.min(1, 1.6 * Y - 0.75 + 0.7 * rough + 5 * Math.max(0, ledge)),
		);
		tone
			.copy(dark)
			.lerp(bare, 0.35 + 0.45 * streak + 0.2 * rough)
			.lerp(green, 0.85 * moss);
		tone.toArray(tones, 3 * i);
	}
	rock.setAttribute("color", new T.BufferAttribute(tones, 3));
	stone.add(rock, 0xffffff, x, 0, z);
	// Pines lean out from the head and the upper ledges.
	for (let i = 0; i < 9; i++) {
		const a = i * 2.4 + seed,
			f = 0.55 + 0.43 * ((i * 0.618) % 1);
		const reach = r * (1.3 - 0.62 * f ** 0.7) * (f > 0.9 ? 0.45 : 0.98);
		const [X, Y, Z] = [x + reach * cos(a), f * h - 1.2, z + reach * sin(a)];
		const s = 0.35 + 0.3 * abs(sin(i * 5 + seed));
		for (let k = 0; k < 3; k++)
			stone.add(
				new T.IcosahedronGeometry(s * (1 - 0.2 * k), 1).scale(1.25, 0.42, 1.1),
				0x2d6a50,
				X + 0.3 * s * cos(a + k),
				Y + s * 0.55 * (k + 0.6),
				Z + 0.3 * s * sin(a + k),
				0.6 + 0.3 * k,
			);
	}
}

/** Towers of rock stand in the sea of clouds. Water falls from some of them. */
export function peaks(
	scene: T.Scene,
	stone: Masonry,
	clock: T.IUniform<number>,
) {
	const rand = () => stone.random();
	const water = new T.ShaderMaterial({
		uniforms: { clock },
		transparent: true,
		depthWrite: false,
		vertexShader: `varying vec2 at;varying float own;
 void main(){at=uv;own=modelMatrix[3].x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
		fragmentShader: `varying vec2 at;varying float own;uniform float clock;
 float hash(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
 float grain(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
  return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);}
 void main(){
 // The water spreads into threads and spray as it falls.
 float down=1.-at.y,x=(at.x-.5)*2.+.12*(grain(vec2(down*4.,own))-.5);
 float streak=.6*grain(vec2(x*7.+own,down*9.-clock*1.7))+.4*grain(vec2(x*17.,down*21.-clock*2.6));
 float body=smoothstep(.34+.6*down,.1*down,abs(x))*smoothstep(.22+.3*down,.75,streak+.25*(1.-down));
 float a=body*smoothstep(0.,.05,down)*smoothstep(1.,.6,down);
 gl_FragColor=vec4(mix(vec3(.78,.5,.44),vec3(1.,.86,.76),streak),a*.8);
 #include <colorspace_fragment>
 }`,
	});
	for (let i = 0; i < 34; i++) {
		const a = -PI / 2 + ((i + 0.5 * rand()) / 33.5 - 0.5) * 3.5;
		const d = 25 + rand() * 30;
		const h = 7 + rand() * 13 * (0.45 + 0.55 * abs(sin(i * 1.7)));
		const r = 1.5 + rand() * 1.5 + h * 0.05;
		const [x, z] = [d * cos(a), d * sin(a)];
		karst(stone, x, z, h, r, rand() * 40);
		if (i % 5 !== 1) continue;
		// The fall faces the court.
		const fall = new T.Mesh(new T.PlaneGeometry(1.5, h * 0.74), water);
		const front = 1.32 * r;
		fall.position.set(x - front * cos(a), h * 0.36, z - front * sin(a));
		fall.rotation.y = -a - PI / 2;
		scene.add(fall);
	}
}

function lantern(
	stone: Masonry,
	glow: Masonry,
	x: number,
	y: number,
	z: number,
	s: number,
) {
	glow.add(
		new T.SphereGeometry(0.27 * s, 14, 9).scale(1, 0.82, 1),
		0xff5a24,
		x,
		y,
		z,
		0.95,
	);
	// A brighter heart and dark ribs give the paper some depth.
	glow.add(
		new T.SphereGeometry(
			0.274 * s,
			14,
			4,
			0,
			PI * 2,
			PI * 0.42,
			PI * 0.2,
		).scale(1, 0.82, 1),
		0xffb25a,
		x,
		y,
		z,
	);
	for (let i = 0; i < 6; i++)
		stone.add(
			new T.TorusGeometry(0.276 * s, 0.007 * s, 3, 18)
				.scale(1, 0.82, 1)
				.rotateY((i * PI) / 6),
			lacquer,
			x,
			y,
			z,
		);
	for (const side of [-1, 1])
		stone.column(gold, x, y + side * 0.22 * s, z, 0.13 * s, 0.05 * s);
	stone.column(lacquer, x, y - 0.42 * s, z, 0.012 * s, 0.36 * s, 0.045 * s);
	stone.add(new T.SphereGeometry(0.035 * s, 6, 5), gold, x, y - 0.26 * s, z);
}

/** Lanterns hang on ropes from pillar to pillar and on to the gate. */
function garlands(stone: Masonry, glow: Masonry) {
	for (const s of [-1, 1]) {
		const posts = [
			[8.35, 5.9, -1.4],
			[7.73, 5.9, -4.6],
			[7.11, 5.9, -7.4],
			[5.3, 6.1, -14.3],
		].map(([x, y, z]) => new T.Vector3(s * x, y, z));
		for (let i = 0; i < posts.length - 1; i++) {
			const [a, b] = [posts[i], posts[i + 1]];
			const slack = 0.16 * a.distanceTo(b);
			const at = (u: number) => {
				const p = a.clone().lerp(b, u);
				p.y -= slack * 4 * u * (1 - u);
				return p;
			};
			stone.add(
				new T.TubeGeometry(
					new T.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(at)),
					24,
					0.018,
					4,
				),
				timber,
				0,
				0,
				0,
			);
			const count = i === 2 ? 5 : 3;
			for (let k = 0; k < count; k++) {
				const p = at((k + 1) / (count + 1));
				lantern(stone, glow, p.x, p.y - 0.34, p.z, k % 2 ? 0.85 : 1.05);
			}
		}
	}
}

/** Long silk banners stream beside the gate. */
function banners(stone: Masonry, glow: Masonry) {
	for (const s of [-1, 1])
		for (const [i, x] of [6.75, 8.6].entries()) {
			const z = -11.6 + 1.5 * i;
			stone.column(timber, s * x, 3.3, z, 0.06, 6.6, 0.05);
			stone.add(new T.OctahedronGeometry(0.15), gold, s * x, 6.75, z);
			stone.box(gold, s * (x - 0.42), 6.3, z, 1.06, 0.06, 0.06);
			const cloth = new T.PlaneGeometry(0.86, 4.1, 16, 30);
			const p = cloth.getAttribute("position");
			const tones = new Float32Array(p.count * 3);
			for (let k = 0; k < p.count; k++) {
				const [X, Y] = [p.getX(k), p.getY(k)];
				const fall = (2.05 - Y) / 4.1;
				const wave = 0.16 * fall * sin(Y * 2.6 + i * 2 + X * 1.6);
				// A swallow tail at the foot.
				const tail = fall > 0.92 ? 0.45 * (0.43 - abs(X)) : 0;
				p.setXYZ(k, X + 0.12 * fall * sin(Y * 1.7), Y + tail, wave);
				const hem = abs(X) > 0.36 || fall < 0.05;
				const tone = new T.Color(hem ? gold : i ? 0x1d5f6d : lacquer);
				tone
					.multiplyScalar(1.05 + 0.45 * cos(Y * 2.6 + i * 2 + X * 1.6))
					.toArray(tones, 3 * k);
			}
			cloth.setAttribute("color", new T.BufferAttribute(tones, 3));
			stone.add(cloth, 0xffffff, s * (x - 0.42), 4.2, z + 0.05);
			for (let k = 0; k < 3; k++) {
				const y = 5.3 - k * 1.1;
				const f = (6.25 - y) / 4.1;
				const at = [
					s * (x - 0.42),
					y,
					z + 0.09 + 0.16 * f * sin((y - 4.2) * 2.6 + i * 2),
				] as const;
				glow.add(new T.TorusGeometry(0.22, 0.02, 4, 26), 0xffc766, ...at, 0.8);
				glow.add(
					new T.OctahedronGeometry(0.11).scale(1, 1.4, 0.3),
					0xffd98c,
					...at,
				);
			}
		}
}

/** Small stone lamps with hipped roofs mark the way to the gate. */
function lamps(stone: Masonry, glow: Masonry) {
	for (const s of [-1, 1])
		for (const z of [-9.1, -11.4, -13]) {
			const x = s * 3.05;
			stone.column(marble, x, 0.09, z, 0.36, 0.18, 0.3);
			stone.column(marble, x, 0.55, z, 0.12, 0.8, 0.1);
			stone.column(marble, x, 1.0, z, 0.16, 0.14, 0.3);
			glow.box(0xffa545, x, 1.24, z, 0.3, 0.32, 0.3, 0, 0.9);
			for (const a of [-1, 1])
				for (const b of [-1, 1])
					stone.box(marble, x + a * 0.17, 1.24, z + b * 0.17, 0.06, 0.36, 0.06);
			stone.box(timber, x, 1.24, z, 0.32, 0.03, 0.32);
			stone.add(
				new T.ConeGeometry(0.46, 0.3, 4, 3).rotateY(PI / 4),
				marble,
				x,
				1.56,
				z,
				0.9,
			);
			stone.add(new T.SphereGeometry(0.07, 8, 6), marble, x, 1.75, z);
		}
}

export function courtyard(stone: Masonry, glow: Masonry) {
	garlands(stone, glow);
	banners(stone, glow);
	lamps(stone, glow);
}

/** Give a plain vertex-coloured material grain, polish and a rim of evening light. */
export function weathered(material: T.MeshPhongMaterial) {
	material.onBeforeCompile = (shader) => {
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", "#include <common>\nvarying vec3 spot;")
			.replace(
				"#include <project_vertex>",
				"#include <project_vertex>\nspot=(modelMatrix*vec4(transformed,1.)).xyz;",
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				"#include <common>",
				`#include <common>
varying vec3 spot;
float chip(vec3 p){p=fract(p*vec3(.1031,.1103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float worn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(chip(i),chip(i+vec3(1,0,0)),f.x),mix(chip(i+vec3(0,1,0)),chip(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(chip(i+vec3(0,0,1)),chip(i+vec3(1,0,1)),f.x),mix(chip(i+vec3(0,1,1)),chip(i+1.),f.x),f.y),f.z);}
float gilt,lacquer;`,
			)
			.replace(
				"#include <color_fragment>",
				`#include <color_fragment>
 vec3 paint=diffuseColor.rgb;
 // Paint tells the materials apart: gold is yellow, lacquer red and marble grey.
 gilt=smoothstep(.12,.3,paint.g-paint.b)*step(paint.b,paint.r*.45);
 lacquer=smoothstep(.12,.25,paint.r-paint.g)*(1.-gilt);
 float near=1.-smoothstep(12.,42.,length(spot-cameraPosition));
 float coarse=worn(spot*1.7),fine=worn(spot*vec3(11.,4.,11.));
 float vein=abs(worn(spot*2.3+3.*coarse)-.5);
 diffuseColor.rgb*=mix(1.,.62+.42*coarse+.34*fine,mix(.45,1.,near));
 diffuseColor.rgb+=paint*(1.-gilt)*(1.-lacquer)*.55*smoothstep(.05,.0,vein)*near;
 // Dust gathers low down.
 diffuseColor.rgb*=.66+.34*smoothstep(-.1,1.1,spot.y);`,
			)
			.replace(
				"#include <normal_fragment_maps>",
				`#include <normal_fragment_maps>
 {float height=.012*worn(spot*vec3(9.,4.,9.))*near;
 vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);
 float det=dot(dx,r1);
 normal=normalize(abs(det)*normal-sign(det)*(dFdx(height)*r1+dFdy(height)*r2));}`,
			)
			.replace(
				"#include <specularmap_fragment>",
				"float specularStrength=1.2+16.*gilt+5.*lacquer;",
			)
			.replace(
				"#include <lights_fragment_end>",
				`#include <lights_fragment_end>
 float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
 vec3 upward=(vec4(normal,0.)*viewMatrix).xyz;
 reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.5,.62,.34)*edge*(.5+gilt)
  +paint*gilt*vec3(1.1,.62,.3)*smoothstep(-.5,.6,upward.y+.4*upward.z)*.5;`,
			);
	};
}
