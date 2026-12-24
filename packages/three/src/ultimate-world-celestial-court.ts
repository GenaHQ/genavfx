import * as T from "three";
import type { Masonry } from "./duel-set-geometry";
import { courtyard, peaks } from "./ultimate-world-celestial-details";

const { sin, cos, PI, abs, max } = Math;
const lacquer = 0x9c2622,
	timber = 0x3a1d22,
	gold = 0xd99a34,
	jade = 0x1f6b62,
	marble = 0x9d95a6,
	bronze = 0x6d4a2c,
	lamp = 0xffb45c;

/** A tube through a few points, for ribs, rails and coils. */
function strand(
	points: T.Vector3[],
	radius: number,
	pieces: number,
	sides = 4,
) {
	return new T.TubeGeometry(
		new T.CatmullRomCurve3(points),
		pieces,
		radius,
		sides,
	);
}

/** Hipped roof with a concave slope, rows of tiles and corners that turn up. */
function roof(
	stone: Masonry,
	x: number,
	y: number,
	z: number,
	w: number,
	d: number,
	rise: number,
	tint = jade,
) {
	const slope = (u: number, v: number) =>
		rise * max(0, 1 - max(abs(u), abs(v))) ** 1.55 +
		0.42 * rise * abs(u * v) ** 3;
	const at = (u: number, v: number, lift = 0) =>
		new T.Vector3(u * w, slope(u, v) + lift, v * d);
	const tiles = new T.PlaneGeometry(2, 2, 14, 14).rotateX(-PI / 2);
	const p = tiles.getAttribute("position");
	for (let i = 0; i < p.count; i++) {
		const { x: X, y: Y, z: Z } = at(p.getX(i), p.getZ(i));
		p.setXYZ(i, X, Y, Z);
	}
	stone.add(tiles, tint, x, y, z);
	stone.box(timber, x, y - 0.06, z, 1.86 * w, 0.1, 1.86 * d);
	stone.box(gold, x, y - 0.14, z, 1.66 * w, 0.06, 1.66 * d);
	const rib = 0.019 + 0.008 * w;
	for (let side = 0; side < 4; side++) {
		for (let i = -6; i <= 6; i++) {
			const s = i / 6.6;
			const line = [0, 0.33, 0.67, 1].map((f) => {
				const m = abs(s) + (1 - abs(s)) * f;
				const [u, v] = side % 2 ? [side > 1 ? -m : m, s] : [s, side ? -m : m];
				return at(u, v, rib * 0.4);
			});
			stone.add(strand(line, rib, 4), tint, x, y, z, 0.72);
			// A round tile closes each row at the eave.
			stone.add(
				new T.SphereGeometry(rib * 1.7, 6, 4),
				gold,
				x + line[3].x,
				y + line[3].y,
				z + line[3].z,
			);
		}
		const [a, b] = [side % 2 ? 1 : -1, side > 1 ? 1 : -1];
		const hip = [0, 0.4, 0.75, 1, 1.07].map((m) =>
			at(a * m, b * m, 0.05 + (m > 1 ? 0.12 * rise : 0)),
		);
		stone.add(strand(hip, rib * 2, 8, 6), gold, x, y, z);
		stone.add(
			new T.ConeGeometry(rib * 2.4, rise * 0.24, 6),
			gold,
			x + hip[4].x,
			y + hip[4].y + 0.07 * rise,
			z + hip[4].z,
		);
	}
	stone.column(gold, x, y + rise, z, 0.05 * w, 0.2 * rise, 0.075 * w);
	stone.add(
		new T.SphereGeometry(0.075 * w, 10, 8),
		gold,
		x,
		y + rise * 1.16,
		z,
	);
}

/** Red pillar on a marble drum, wound by a gilded dragon. */
function pillar(
	stone: Masonry,
	glow: Masonry,
	x: number,
	z: number,
	h: number,
	turn: number,
) {
	stone.column(marble, x, 0.17, z, 0.62, 0.34, 0.56);
	stone.column(marble, x, 0.43, z, 0.5, 0.18, 0.4);
	stone.column(lacquer, x, h / 2 + 0.4, z, 0.34, h, 0.3);
	for (const y of [0.62, 0.86, h - 0.08, h + 0.22])
		stone.column(gold, x, y, z, 0.375, 0.09);
	const coil = (u: number, grow = 0) => {
		const a = turn + u * PI * 5.2;
		const r = 0.43 + grow + 0.07 * sin(u * 31);
		return new T.Vector3(r * cos(a), 1.05 + u * (h - 1.75), r * sin(a));
	};
	const spine = Array.from({ length: 48 }, (_, i) => coil(i / 47));
	stone.add(strand(spine, 0.092, 150, 7), gold, x, 0, z);
	for (let i = 2; i < 46; i++) {
		const { x: X, y: Y, z: Z } = coil(i / 47, 0.1);
		const a = turn + (i / 47) * PI * 5.2;
		stone.add(
			new T.ConeGeometry(0.045, 0.17, 4).rotateZ(-PI / 2).rotateY(-a),
			bronze,
			x + X,
			Y,
			z + Z,
			1.5,
		);
	}
	const head = coil(1.012, 0.13);
	const face = turn + PI * 5.2;
	stone.add(
		new T.SphereGeometry(0.17, 9, 7).scale(1.5, 0.9, 0.95).rotateY(-face),
		gold,
		x + head.x,
		head.y,
		z + head.z,
	);
	for (const s of [-1, 1])
		stone.add(
			new T.ConeGeometry(0.035, 0.42, 5)
				.rotateZ(0.9)
				.rotateX(s * 0.4)
				.rotateY(-face),
			gold,
			x + head.x * 0.86,
			head.y + 0.21,
			z + head.z * 0.86 + 0.09 * s,
		);
	stone.column(marble, x, h + 0.5, z, 0.36, 0.2, 0.52);
	for (let i = 0; i < 5; i++)
		glow.add(
			new T.OctahedronGeometry(0.2 - 0.024 * i).scale(0.8, 1.5, 0.8),
			i > 2 ? 0xffe6a8 : 0xff8b2c,
			x,
			h + 0.74 + i * 0.17,
			z,
			0.75 + 0.1 * i,
		);
}

function pagoda(stone: Masonry, glow: Masonry, x: number, z: number) {
	stone.box(marble, x, 0.3, z, 6.6, 0.6, 6.6);
	stone.box(marble, x, 0.72, z, 5.9, 0.26, 5.9, 0, 1.15);
	let y = 0.84;
	for (let k = 0; k < 6; k++) {
		const w = 2.05 * 0.86 ** k,
			h = 1.72 * 0.93 ** k;
		stone.box(lacquer, x, y + h / 2, z, 1.72 * w, h, 1.72 * w, 0, 0.72);
		for (const a of [-1, 0, 1])
			for (const b of [-1, 0, 1]) {
				if (!a && !b) continue;
				stone.column(
					lacquer,
					x + a * w * 0.9,
					y + h / 2,
					z + b * w * 0.9,
					0.1,
					h,
				);
				stone.box(
					gold,
					x + a * w * 0.9,
					y + h - 0.14,
					z + b * w * 0.9,
					0.36,
					0.12,
					0.36,
				);
			}
		// Lattice windows light the two faces the camera can see.
		for (const s of [-0.5, 0.5]) {
			glow.box(
				lamp,
				x + s * w * 0.86,
				y + h * 0.47,
				z + w * 0.87,
				0.52 * w,
				h * 0.5,
				0.03,
				0,
				0.62,
			);
			glow.box(
				lamp,
				x - Math.sign(x) * w * 0.87,
				y + h * 0.47,
				z + s * w * 0.86,
				0.03,
				h * 0.5,
				0.52 * w,
				0,
				0.55,
			);
			for (let i = -2; i <= 2; i++) {
				stone.box(
					timber,
					x + s * w * 0.86 + i * 0.11 * w,
					y + h * 0.47,
					z + w * 0.89,
					0.028,
					h * 0.52,
					0.03,
				);
				stone.box(
					timber,
					x + s * w * 0.86,
					y + h * (0.47 + 0.1 * i),
					z + w * 0.89,
					0.54 * w,
					0.026,
					0.03,
				);
			}
		}
		stone.box(gold, x, y + 0.06, z, 2.02 * w, 0.07, 2.02 * w);
		roof(stone, x, y + h + 0.1, z, w * 1.52, w * 1.52, 0.78 * w ** 0.7);
		for (const a of [-1, 1])
			for (const b of [-1, 1])
				glow.column(
					0xff7a34,
					x + a * w * 1.5,
					y + h - 0.1,
					z + b * w * 1.5,
					0.085,
					0.2,
					0.07,
				);
		y += h + 0.5 * w ** 0.7;
	}
	for (let i = 0; i < 7; i++)
		stone.column(gold, x, y + 0.5 + i * 0.2, z, 0.24 - 0.026 * i, 0.07);
	stone.column(gold, x, y + 1.1, z, 0.05, 2.1, 0.02);
	glow.add(new T.OctahedronGeometry(0.17), 0xffe9ae, x, y + 2.2, z);
}

/** Triple gate that frames the setting sun. */
function gate(stone: Masonry, glow: Masonry, z: number) {
	for (const s of [-1, 1]) {
		for (const [x, h] of [
			[2.5, 6.9],
			[5.3, 5.2],
		]) {
			stone.box(marble, s * x, 0.4, z, 1.15, 0.8, 1.5);
			stone.box(marble, s * x, 0.88, z, 0.92, 0.18, 1.2, 0, 1.2);
			stone.column(lacquer, s * x, h / 2 + 0.8, z, 0.29, h, 0.26);
			for (const y of [1.1, h * 0.55, h + 0.55])
				stone.column(gold, s * x, y, z, 0.33, 0.12);
		}
		stone.box(lacquer, s * 3.9, 4.75, z, 2.9, 0.3, 0.34);
		stone.box(jade, s * 3.9, 5.12, z, 2.7, 0.42, 0.2);
		stone.box(lacquer, s * 3.9, 5.5, z, 3.1, 0.28, 0.4);
		roof(stone, s * 4.15, 5.85, z, 1.85, 0.85, 0.85);
		for (let i = 0; i < 5; i++)
			stone.box(
				gold,
				s * (2.95 + 0.48 * i),
				5.12,
				z + 0.12,
				0.2,
				0.2,
				0.04,
				PI / 4,
			);
		glow.column(0xff5a2c, s * 3.9, 4.02, z + 0.1, 0.26, 0.5, 0.26);
		stone.column(gold, s * 3.9, 4.32, z + 0.1, 0.2, 0.09);
		stone.column(gold, s * 3.9, 3.72, z + 0.1, 0.2, 0.09);
	}
	stone.box(lacquer, 0, 6.1, z, 5.6, 0.34, 0.4);
	stone.box(jade, 0, 6.62, z, 5, 0.6, 0.24);
	stone.box(lacquer, 0, 7.12, z, 5.9, 0.32, 0.46);
	for (let i = -3; i <= 3; i++)
		stone.box(gold, i * 0.68, 6.62, z + 0.14, 0.26, 0.26, 0.05, PI / 4);
	stone.box(0x14234a, 0, 6.62, z + 0.2, 1.55, 0.86, 0.1);
	stone.box(gold, 0, 7.07, z + 0.24, 1.75, 0.09, 0.12);
	stone.box(gold, 0, 6.17, z + 0.24, 1.75, 0.09, 0.12);
	glow.add(
		new T.TorusGeometry(0.24, 0.032, 6, 28),
		0xffd27a,
		0,
		6.62,
		z + 0.28,
	);
	glow.add(new T.OctahedronGeometry(0.11), 0xffeec2, 0, 6.62, z + 0.28);
	roof(stone, 0, 7.5, z, 3.55, 1.15, 1.35, 0xb2752a);
}

/** Bronze tripod that burns incense in front of the gate. */
function burner(stone: Masonry, glow: Masonry, z: number) {
	stone.column(marble, 0, 0.16, z, 1.5, 0.32, 1.4);
	for (let i = 0; i < 3; i++) {
		const a = i * 2.094 + 0.52;
		stone.column(
			bronze,
			0.55 * cos(a),
			0.62,
			z + 0.55 * sin(a),
			0.1,
			0.7,
			0.14,
		);
	}
	stone.add(
		new T.SphereGeometry(0.92, 20, 10, 0, PI * 2, PI * 0.42, PI * 0.5),
		bronze,
		0,
		1.75,
		z,
		1.3,
	);
	stone.add(
		new T.TorusGeometry(0.92, 0.09, 8, 30).rotateX(PI / 2),
		gold,
		0,
		1.92,
		z,
	);
	for (const s of [-1, 1])
		stone.add(new T.TorusGeometry(0.25, 0.05, 6, 14), gold, s * 1.02, 2.12, z);
	glow.add(
		new T.CylinderGeometry(0.78, 0.78, 0.05, 24),
		0xff7a2a,
		0,
		1.86,
		z,
		0.8,
	);
	for (let i = 0; i < 9; i++) {
		const a = i * 2.4,
			r = 0.55 * Math.sqrt(i / 9);
		stone.column(0x5c2c1e, r * cos(a), 2.18, z + r * sin(a), 0.018, 0.62);
		glow.add(
			new T.OctahedronGeometry(0.035),
			0xffd08a,
			r * cos(a),
			2.5,
			z + r * sin(a),
		);
	}
}

function balustrade(stone: Masonry) {
	const r = 9.45;
	for (let i = -23; i <= 23; i++) {
		// Open towards the camera and at the stairs below the gate.
		if (abs(i) < 3) continue;
		const a = -PI / 2 + i * 0.094;
		const [x, z] = [r * cos(a), r * sin(a)];
		stone.column(marble, x, 0.5, z, 0.11, 1, 0.1);
		stone.column(marble, x, 1.06, z, 0.09, 0.14, 0.15);
		stone.add(
			new T.SphereGeometry(0.13, 8, 6).scale(1, 1.25, 1),
			marble,
			x,
			1.24,
			z,
			1.3,
		);
		// Rails join a post to the one before it.
		if (i === -23 || i === 3) continue;
		const b = a - 0.047;
		for (const [y, h, t] of [
			[0.86, 0.09, 0.13],
			[0.2, 0.12, 0.13],
			[0.52, 0.4, 0.05],
		])
			stone.add(
				new T.BoxGeometry(t, h, r * 0.094).rotateY(-b),
				marble,
				r * cos(b),
				y,
				r * sin(b),
				t < 0.1 ? 0.72 : 1.1,
			);
	}
}

/** Instanced billboards that a vertex shader moves from a seed and the clock. */
function drifters(
	scene: T.Scene,
	clock: T.IUniform<number>,
	random: () => number,
	count: number,
	{
		vertex,
		fragment,
		order = 0,
	}: {
		vertex: string;
		fragment: string;
		order?: number;
	},
) {
	const plane = new T.PlaneGeometry(1, 1);
	const geometry = new T.InstancedBufferGeometry();
	geometry.setIndex(plane.index);
	geometry.setAttribute("position", plane.attributes.position);
	geometry.setAttribute("uv", plane.attributes.uv);
	geometry.instanceCount = count;
	geometry.setAttribute(
		"seed",
		new T.InstancedBufferAttribute(
			Float32Array.from({ length: count * 4 }, random),
			4,
		),
	);
	const mesh = new T.Mesh(
		geometry,
		new T.ShaderMaterial({
			uniforms: { clock },
			transparent: true,
			depthWrite: false,
			side: T.DoubleSide,
			vertexShader: `attribute vec4 seed;uniform float clock;varying vec2 xy;varying float tone;
 void main(){xy=uv*2.-1.;tone=seed.w;vec3 center;vec2 size;float turn=0.;
 ${vertex}
 vec4 eye=viewMatrix*vec4(center,1.);float c=cos(turn),s=sin(turn);
 eye.xy+=mat2(c,s,-s,c)*(position.xy*size);gl_Position=projectionMatrix*eye;}`,
			fragmentShader: `varying vec2 xy;varying float tone;uniform float clock;
 float hash(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
 float grain(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
  return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);}
 void main(){${fragment}
 #include <colorspace_fragment>
 }`,
		}),
	);
	mesh.frustumCulled = false;
	mesh.renderOrder = order;
	scene.add(mesh);
}

/** Marble court above the clouds at dusk, for forms several times the height of a fighter. */
export function celestialCourt(
	scene: T.Scene,
	stone: Masonry,
	glow: Masonry,
	clock: T.IUniform<number>,
) {
	const random = () => stone.random();
	gate(stone, glow, -14.5);
	burner(stone, glow, -10.4);
	for (const s of [-1, 1]) {
		pagoda(stone, glow, s * 12.6, -15.5);
		for (const [i, z] of [-1.4, -4.6, -7.4].entries())
			pillar(stone, glow, s * (8.35 - 0.62 * i), z, 5.6, s > 0 ? 0 : PI);
	}
	balustrade(stone);
	courtyard(stone, glow);
	peaks(scene, stone, clock);
	// Banks of cloud wash round the terrace. None drifts in front of the camera.
	drifters(scene, clock, random, 110, {
		order: -2,
		vertex: `float a=-1.5708+(seed.x*2.-1.)*1.85;float r=12.5+22.*seed.y*seed.y;
 a+=.02*sin(clock*.12+seed.z*6.3);
 center=vec3(r*cos(a),-.35+1.5*seed.z*seed.z+.12*sin(clock*.3+seed.w*9.),r*sin(a));
 size=vec2(7.+6.*seed.w,2.3+1.6*seed.z);`,
		fragment: `float n=.6*grain(xy*2.3+tone*31.+clock*.05)+.4*grain(xy*5.1+tone*17.-clock*.04);
 float body=1.-length(xy*vec2(1.,1.12));
 float a=smoothstep(.12,.62,body*.95+n*.55-.28);
 vec3 c=mix(vec3(.30,.13,.22),vec3(.95,.52,.32),smoothstep(-.7,.8,xy.y+n*.7));
 gl_FragColor=vec4(c,a*.62);`,
	});
	// Paper lanterns climb behind the court.
	drifters(scene, clock, random, 90, {
		vertex: `float rise=fract(seed.y+clock*(.006+.006*seed.w));
 center=vec3((seed.x-.5)*46.+.7*sin(clock*.4+seed.z*20.),.6+17.*rise,-12.-24.*seed.z);
 size=vec2(.34,.46)*(.7+.6*seed.w);`,
		fragment: `float edge=max(abs(xy.x)/(.62+.2*xy.y),abs(xy.y)/.86);
 if(edge>1.)discard;
 float light=exp(-dot(xy-vec2(0.,-.45),xy-vec2(0.,-.45))*1.7);
 gl_FragColor=vec4(mix(vec3(.62,.09,.03),vec3(1.,.62,.2),light)*(.8+.35*sin(clock*3.+tone*40.)*.3),1.);`,
	});
	// Gold leaf and petals fall across the court.
	drifters(scene, clock, random, 260, {
		vertex: `float t=clock+seed.z*50.;
 center=vec3(24.*(seed.x-.5)+sin(t*.9),10.*fract(seed.y-clock*(.035+.03*seed.w)),16.*seed.z-12.);
 center.z+=.7*sin(t*.6);size=vec2(.1,.06*cos(2.6*t));turn=t;`,
		fragment: `float a=1.-smoothstep(.6,1.,length(xy));
 gl_FragColor=vec4(mix(vec3(1.,.55,.14),vec3(1.,.42,.5),step(.55,tone)),a*.9);`,
	});
	// Cranes circle in front of the mountains.
	drifters(scene, clock, random, 16, {
		vertex: `float a=-1.5708+1.5*sin(clock*(.03+.02*seed.x)+seed.y*6.3);float r=20.+13.*seed.z;
 center=vec3(r*cos(a),6.5+6.*seed.w+.5*sin(clock*.5+seed.x*9.),r*sin(a));
 size=vec2(1.5,1.)*(.7+.5*seed.x);`,
		fragment: `float beat=sin(clock*(3.+tone)+tone*40.),x=abs(xy.x);
 float wing=.55*beat*x*(1.6-x)-.1+.2*x*x;
 float a=smoothstep(.07*(1.05-x)+.02,.0,abs(xy.y-wing))*step(x,.95);
 a=max(a,smoothstep(1.,.6,length((xy-vec2(0.,-.1))*vec2(9.,4.5))));
 if(a<.05)discard;
 gl_FragColor=vec4(mix(vec3(1.,.9,.84),vec3(.12,.08,.14),smoothstep(.62,.8,x)),a*.9);`,
	});
	// Incense
	drifters(scene, clock, random, 26, {
		vertex: `float f=fract(seed.x+clock*.09);
 center=vec3(.5*sin(f*5.+seed.y*6.)*f,2.4+4.4*f,-10.4+.3*seed.z);
 size=vec2(.45+1.5*f);turn=seed.w*6.+clock*.2;`,
		fragment: `float n=grain(xy*2.2+tone*20.);
 gl_FragColor=vec4(vec3(.8,.52,.46),.13*n*smoothstep(1.,.1,length(xy)));`,
	});
}
