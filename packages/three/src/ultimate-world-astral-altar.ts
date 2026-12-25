import * as T from "three";
import { Masonry } from "./duel-set-geometry";
import {
	bracket,
	crumbled,
	facing,
	floatingRuin,
	hewn,
	runes,
} from "./ultimate-world-astral-stones";
import { drifters, strand } from "./ultimate-world-pieces";
import { weathered } from "./ultimate-world-stonework";

const { sin, cos, PI } = Math;
const slate = 0x8b8794,
	pale = 0xb9b2b4,
	bronze = 0xa87a34,
	verdigris = 0x3d8a86,
	frost = 0x7fdcff,
	star = 0xe4f6ff;
/** Where the standing stones are, as angles from the back of the altar. */
const seats = [-1.36, -1.04, -0.72, -0.42, 0.42, 0.72, 1.04, 1.36];
const ring = 10.6;

/** Standing stones with runes cut into the side that faces the fight. */
function monoliths(stone: Masonry, glow: Masonry) {
	const heights = [5.2, 7.6, 3.1, 8.8, 8.8, 7.6, 7.6, 4.4];
	for (const [i, seat] of seats.entries()) {
		const angle = -PI / 2 + seat,
			h = heights[i],
			broken = h < 5;
		facing(stone, hewn(2.7, 0.55, 2.1, i + 3), slate, angle, ring, 0.2);
		facing(stone, hewn(2.2, 0.4, 1.6, i + 9), slate, angle, ring, 0.62);
		facing(
			stone,
			hewn(1.62, h, 0.95, i * 1.7, broken ? 0.9 : 0.12, 0.74),
			slate,
			angle,
			ring,
			0.75 + h / 2,
		);
		// Bronze straps hold the taller stones together.
		if (!broken)
			for (const y of [0.24, 0.8])
				facing(
					stone,
					new T.BoxGeometry(1.7 - 0.45 * y, 0.15, 1.08 - 0.28 * y),
					bronze,
					angle,
					ring,
					0.75 + h * y,
				);
		facing(
			glow,
			runes(broken ? 3 : Math.round(h * 0.75), i),
			i % 3 ? frost : 0xa9a2ff,
			angle,
			ring - 0.53,
			0.75 + h * 0.5,
			0.85,
		);
	}
	// Two pairs still carry a lintel. A third one lies where it fell.
	for (const [a, b] of [
		[0, 1],
		[4, 5],
		[5, 6],
	]) {
		const angle = -PI / 2 + (seats[a] + seats[b]) / 2;
		const h = Math.min(heights[a], heights[b]);
		if (h < 6) continue;
		const wide = 2 * ring * sin((seats[b] - seats[a]) / 2) + 1.5;
		facing(
			stone,
			hewn(wide, 0.85, 1.05, a + 21, 0.1),
			pale,
			angle,
			ring * cos((seats[b] - seats[a]) / 2),
			1.1 + h,
		);
	}
	stone.add(
		hewn(3.6, 0.8, 1, 31, 0.5).rotateZ(0.16).rotateY(0.7),
		pale,
		-9.1,
		0.42,
		-5.6,
	);
	stone.add(
		hewn(1.5, 2.4, 0.9, 33, 0.7).rotateZ(1.32).rotateY(-0.4),
		slate,
		-7.4,
		0.5,
		-7.9,
	);
}

/** The kerb of the altar, with stones missing, and rubble along it. */
function kerb(stone: Masonry) {
	for (let i = 0; i < 46; i++) {
		const seat = (i / 45 - 0.5) * 3.7;
		const gone = stone.random();
		if (gone < 0.14) continue;
		const h = 0.34 + 0.16 * stone.random();
		facing(
			stone,
			hewn(0.74, h, 0.62, i, gone < 0.35 ? 0.6 : 0.16),
			i % 4 ? slate : pale,
			-PI / 2 + seat,
			9.55,
			h / 2 - 0.02,
		);
	}
	for (let i = 0; i < 90; i++) {
		const a = -PI / 2 + (stone.random() - 0.5) * 3.5,
			r = 8.9 + 2.6 * stone.random(),
			s = 0.06 + 0.22 * stone.random() ** 3;
		stone.add(crumbled(s, i), slate, r * cos(a), s * 0.45, r * sin(a), 0.9);
	}
}

/** Stone lamps along the edge. Their blue fire is drawn by `flames`. */
const lamps = [-1.2, -0.88, -0.57, 0.57, 0.88, 1.2];
function braziers(stone: Masonry, glow: Masonry) {
	for (const seat of lamps) {
		const a = -PI / 2 + seat;
		const [x, z] = [8.75 * cos(a), 8.75 * sin(a)];
		stone.add(hewn(0.84, 0.26, 0.84, seat * 9), slate, x, 0.13, z);
		stone.column(slate, x, 0.62, z, 0.2, 0.8, 0.13);
		stone.column(bronze, x, 1.04, z, 0.17, 0.08, 0.2);
		stone.add(
			new T.LatheGeometry(
				[
					[0.05, 0],
					[0.24, 0.05],
					[0.4, 0.22],
					[0.43, 0.36],
					[0.37, 0.33],
					[0.3, 0.2],
				].map(([r, y]) => new T.Vector2(r, y)),
				18,
			),
			bronze,
			x,
			1.06,
			z,
		);
		for (let k = 0; k < 3; k++) {
			const b = (k * PI * 2) / 3;
			stone.add(
				bracket(0.3).rotateY(-b),
				bronze,
				x + 0.36 * cos(b),
				1.16,
				z + 0.36 * sin(b),
			);
		}
		glow.column(0x2f9dff, x, 1.32, z, 0.29, 0.04, 0.33);
	}
}

/** One bronze hoop of the sphere, with a scale of ticks and small lit gems. */
function hoop(radius: number, thick: number, ticks: number) {
	const metal = new Masonry(),
		light = new Masonry();
	for (const [grow, width, tint] of [
		[0, 1, bronze],
		[-0.6, 0.42, verdigris],
		[0.6, 0.42, verdigris],
	])
		metal.add(
			new T.TorusGeometry(radius + grow * thick, thick * width, 8, 110).scale(
				1,
				1,
				1.7,
			),
			tint,
			0,
			0,
			0,
		);
	for (let i = 0; i < ticks; i++) {
		const a = (i / ticks) * PI * 2,
			long = i % 5 === 0;
		const at = (r: number) => [r * cos(a), r * sin(a)] as const;
		metal.add(
			new T.BoxGeometry(thick * (long ? 2.6 : 1.5), 0.035, thick * 3.9).rotateZ(
				a,
			),
			long ? 0xc89a4a : bronze,
			...at(radius - thick),
			0,
			1.2,
		);
		if (long)
			for (const side of [-1, 1])
				light.add(
					new T.OctahedronGeometry(thick * 0.62),
					frost,
					...at(radius),
					side * thick * 1.95,
				);
	}
	const group = new T.Group();
	const body = metal.mesh(false);
	weathered(body.material as T.MeshPhongMaterial, "night");
	group.add(body, light.mesh(true));
	return group;
}

/** A sphere of turning hoops over a stepped base, with a small star inside. */
function armillary(
	scene: T.Scene,
	stone: Masonry,
	glow: Masonry,
	clock: T.IUniform<number>,
) {
	const [x, y, z] = [0, 6.7, -15.6];
	for (const [r, at, h] of [
		[4.7, 0.3, 0.6],
		[3.9, 0.85, 0.5],
		[3.1, 1.3, 0.4],
	]) {
		stone.add(new T.CylinderGeometry(r * 0.96, r, h, 8, 3), slate, x, at, z);
		stone.add(
			new T.CylinderGeometry(r * 0.99, r * 0.99, 0.08, 8),
			bronze,
			x,
			at + h / 2 - 0.06,
			z,
		);
	}
	for (let i = 0; i < 4; i++) {
		// Curved legs rise from the base and hold the outer hoop.
		const a = PI / 4 + (i * PI) / 2;
		const leg = [
			[2.6, 1.4],
			[3.7, 2.4],
			[3.5, 3.6],
			[2.7, 4.1],
			[3.0, 4.5],
		].map(([r, h]) => new T.Vector3(r * cos(a), h, r * sin(a) * 0.55));
		stone.add(strand(leg, 0.2, 26, 8), bronze, x, 0, z);
		stone.add(strand(leg, 0.09, 26, 6), verdigris, x, 0.17, z + 0.12);
		stone.add(new T.SphereGeometry(0.3, 12, 9), bronze, x + leg[4].x, 4.55, z);
	}
	const hoops = [hoop(4.6, 0.16, 90), hoop(3.8, 0.13, 70), hoop(3, 0.1, 50)];
	for (const h of hoops) {
		h.position.set(x, y, z);
		scene.add(h);
	}
	glow.add(new T.IcosahedronGeometry(0.62, 3), star, x, y, z);
	for (let i = 0; i < 14; i++) {
		// Thin needles of light around the star.
		const direction = new T.Vector3(sin(i * 2.4), cos(i * 1.7), cos(i * 2.4));
		glow.add(
			new T.ConeGeometry(0.07, 0.85, 4)
				.translate(0, 0.95, 0)
				.applyQuaternion(
					new T.Quaternion().setFromUnitVectors(
						new T.Vector3(0, 1, 0),
						direction.normalize(),
					),
				),
			frost,
			x,
			y,
			z,
		);
	}
	// Chains run from the standing stones to the outer hoop.
	for (const [seat, h] of [
		[-1.04, 7.9],
		[-0.42, 9.1],
		[0.42, 9.6],
		[1.04, 8.6],
	]) {
		const a = -PI / 2 + seat;
		const from = new T.Vector3(ring * cos(a), h, ring * sin(a));
		const to = new T.Vector3(x + Math.sign(seat) * 3.6, y + 2.9, z);
		const count = Math.round(from.distanceTo(to) / 0.23);
		for (let i = 0; i <= count; i++) {
			const f = i / count;
			const p = from.clone().lerp(to, f);
			p.y -= 1.5 * sin(PI * f);
			const link = new T.TorusGeometry(0.13, 0.035, 5, 10).scale(1.35, 1, 1);
			if (i % 2) link.rotateX(PI / 2);
			stone.add(
				link.rotateY(-Math.atan2(to.z - from.z, to.x - from.x)),
				bronze,
				p.x,
				p.y,
				p.z,
			);
		}
	}
	return () => {
		const t = clock.value;
		hoops[0].rotation.set(0.32, 0.5 * sin(t * 0.09) + 0.3, 0.05 * t);
		hoops[1].rotation.set(1.1 + 0.12 * t, 0.35, -0.08 * t);
		hoops[2].rotation.set(0.4, 0.6 + 0.19 * t, 0.7);
	};
}

function lights(scene: T.Scene, clock: T.IUniform<number>, rand: () => number) {
	// Banks of blue mist wash round the altar. None drifts in front of the camera.
	drifters(scene, clock, rand, 90, {
		order: -2,
		vertex: `float a=-1.5708+(seed.x*2.-1.)*1.85;float r=12.8+24.*seed.y*seed.y;
 a+=.02*sin(clock*.11+seed.z*6.3);
 center=vec3(r*cos(a),-.5+1.3*seed.z*seed.z+.12*sin(clock*.3+seed.w*9.),r*sin(a));
 size=vec2(7.+6.*seed.w,2.1+1.5*seed.z);`,
		fragment: `float n=.6*grain(xy*2.3+tone*31.+clock*.05)+.4*grain(xy*5.1+tone*17.-clock*.04);
 float a=smoothstep(.12,.62,(1.-length(xy*vec2(1.,1.12)))*.95+n*.55-.28);
 vec3 c=mix(vec3(.05,.06,.2),mix(vec3(.24,.42,.86),vec3(.5,.3,.82),tone),smoothstep(-.7,.8,xy.y+n*.7));
 gl_FragColor=vec4(c,a*.5);`,
	});
	// Blue fire in the stone lamps.
	drifters(scene, clock, rand, 96, {
		vertex: `float own=floor(seed.x*6.),f=fract(seed.y+clock*(.9+.5*seed.w));
 float seat=own<.5?-1.2:own<1.5?-.88:own<2.5?-.57:own<3.5?.57:own<4.5?.88:1.2;
 float a=-1.5708+seat;tone=f;
 center=vec3(8.75*cos(a)+.13*sin(seed.z*40.)*(1.-f)+.07*sin(clock*3.+seed.w*30.)*f,1.36+.85*f,
  8.75*sin(a)+.13*cos(seed.z*40.)*(1.-f));
 size=vec2(.34,.5)*(1.-.75*f);`,
		fragment: `float body=smoothstep(1.,.1,length(xy*vec2(1.,.8+.3*xy.y)));
 gl_FragColor=vec4(mix(vec3(.75,.97,1.),vec3(.12,.38,1.),smoothstep(.0,.55,tone+.35*length(xy))),body*(1.-tone)*.75);`,
	});
	// Motes of light rise from the floor.
	drifters(scene, clock, rand, 300, {
		vertex: `float t=clock+seed.z*50.,f=fract(seed.y+clock*(.02+.03*seed.w));
 center=vec3(26.*(seed.x-.5)+.5*sin(t*.7),9.*f,18.*seed.z-14.+.4*sin(t*.5));
 size=vec2(.035+.05*seed.w*seed.w)*sin(3.14159*f);`,
		fragment: `float a=exp(-dot(xy,xy)*4.)*smoothstep(1.,.6,length(xy));
 gl_FragColor=vec4(mix(vec3(.5,.86,1.),vec3(.8,.7,1.),tone),a*(.6+.4*sin(clock*4.+tone*60.)));`,
	});
	// Halo of the star inside the sphere.
	drifters(scene, clock, rand, 1, {
		vertex: "center=vec3(0.,6.7,-15.6);size=vec2(9.);",
		fragment: `float d=length(xy),ray=pow(abs(cos(atan(xy.y,xy.x)*4.+clock*.1)),24.);
 float a=.09/(d+.07)*smoothstep(1.,.2,d)+.16*ray*smoothstep(.75,.05,d);
 gl_FragColor=vec4(mix(vec3(.38,.68,1.),vec3(.95,1.,1.),smoothstep(.4,.0,d)),a*.62*(.92+.08*sin(clock*2.)));`,
	});
	// Falling stars cross the sky, one after another.
	drifters(scene, clock, rand, 9, {
		order: -8,
		vertex: `float n=clock*.13+seed.x*7.,f=fract(n),k=floor(n);
 float own=fract(sin(k*12.9+seed.y*78.2)*43758.5);tone=f;
 center=vec3((own-.5)*70.+26.*f,30.-14.*f+12.*seed.z,-62.+8.*seed.w);
 size=vec2(5.5,.09)*step(f,.35)*sin(3.14159*clamp(f/.35,0.,1.));turn=-.49;`,
		fragment: `float x=.5+.5*xy.x;
 gl_FragColor=vec4(mix(vec3(.4,.65,1.),vec3(1.),x),x*x*(1.-abs(xy.y)));`,
	});
	// Starlight pours off the islands.
	drifters(scene, clock, rand, 130, {
		vertex: `float own=floor(seed.x*5.),f=fract(seed.y+clock*(.09+.03*seed.w));
 float a=-1.5708+(own-2.)*.48+.17;float r=23.+3.*mod(own*3.,4.);tone=f;
 center=vec3(r*cos(a)+.35*sin(seed.z*30.)*(1.+f),6.+mod(own*2.3,4.)-9.*f*f-1.*f,r*sin(a));
 size=vec2(.1+.12*seed.w,.7+1.1*f);`,
		fragment: `float a=smoothstep(1.,.0,abs(xy.x))*smoothstep(1.,.2,abs(xy.y));
 gl_FragColor=vec4(mix(vec3(.85,.97,1.),vec3(.35,.45,1.),tone),a*.5*(1.-tone));`,
	});
}

/** Ruined altar that floats among the stars, for forms several times the height of a fighter. */
export function astralAltar(
	scene: T.Scene,
	stone: Masonry,
	glow: Masonry,
	clock: T.IUniform<number>,
) {
	const random = () => stone.random();
	monoliths(stone, glow);
	kerb(stone);
	braziers(stone, glow);
	const turn = armillary(scene, stone, glow, clock);
	// The five islands that the light pours from, then smaller ones further out.
	for (let i = 0; i < 26; i++) {
		const near = i < 5;
		const a = near
			? -PI / 2 + (i - 2) * 0.48 + 0.17
			: -PI / 2 + (random() - 0.5) * 3.6;
		const r = near ? 23 + 3 * ((i * 3) % 4) : 27 + 26 * random();
		const y = near ? 6 + ((i * 2.3) % 4) : random() * 19 - 1;
		const size = near ? 2.6 : 0.9 + 2.7 * random();
		floatingRuin(stone, glow, r * cos(a), y, r * sin(a), size, i);
	}
	// Loose blocks hang in the air round the altar.
	const loose = new Masonry();
	for (let i = 0; i < 70; i++) {
		const a = -PI / 2 + (random() - 0.5) * 3.3,
			r = 11.8 + 7 * random(),
			s = 0.1 + 0.5 * random() ** 2;
		const piece =
			i % 4
				? crumbled(s, i)
				: hewn(s * 2.4, s * 1.1, s * 1.3, i, 0.5)
						.rotateZ(i)
						.rotateY(i * 2);
		loose.add(
			piece,
			i % 3 ? slate : pale,
			r * cos(a),
			0.8 + 9 * random(),
			r * sin(a),
		);
	}
	const debris = loose.mesh(false);
	weathered(debris.material as T.MeshPhongMaterial, "night");
	scene.add(debris);
	lights(scene, clock, random);
	return () => {
		turn();
		debris.position.y = 0.22 * sin(clock.value * 0.4);
		debris.rotation.y = 0.05 * sin(clock.value * 0.11);
	};
}
