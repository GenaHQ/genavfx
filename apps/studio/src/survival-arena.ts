import * as T from "three";
import { horde, Parts } from "./survival-arena-horde";
import { celestialSurfaces } from "./survival-arena-surfaces";

function shrine(scene: T.Scene, clock: T.IUniform<number>) {
	const stone = new Parts(),
		light = new Parts();
	const { sin, cos, PI } = Math;
	const slate = 0x41475e,
		bronze = 0xc18544;
	const fire: T.Vector3[] = [];
	function pillar(
		x: number,
		y: number,
		z: number,
		r: number,
		h: number,
		c = slate,
		top = r,
	) {
		stone.add(
			new T.CylinderGeometry(top, r, h, r > 10 ? 128 : 8),
			c,
			x,
			y + h * 0.5,
			z,
		);
	}
	for (let i = 0; i < 72; i++) {
		const a = i * 2.4,
			d = 31 + 15 * sin(i * 19) ** 2;
		const h = 6 + 11 * cos(i * 47) ** 2;
		stone.add(
			new T.ConeGeometry(7, h, 6).rotateZ(0.17 * sin(i)),
			0x183042,
			d * cos(a),
			h * 0.5 - 10,
			d * sin(a),
		);
	}
	pillar(0, -2, 0, 14.54, 1.99);
	for (let i = 0; i < 12; i++) {
		const a = (i * PI) / 6,
			x = 14 * cos(a),
			z = 14 * sin(a);
		const h = z > 1 ? 0.23 : 1.24;
		pillar(x, 0, z, 0.42, h, slate, 0.23);
		pillar(x, h, z, 0.24, 0.21, bronze, 0.46);
		pillar(x, 0, z, 0.56, 0.087, slate, 0.49);
		pillar(x, h * 0.81, z, 0.311, 0.065, bronze);
		pillar(x, h + 0.19, z, 0.476, 0.054, 0xe2ac69);
		for (let j = 0; j < 8; j++) {
			const b = (j * PI) / 4;
			stone.add(
				new T.ConeGeometry(0.071, 0.325, 5),
				bronze,
				x + 0.415 * cos(b),
				h + 0.302,
				z + 0.415 * sin(b),
			);
			light.add(
				new T.ConeGeometry(0.102, 0.389 + 0.147 * sin(i + j), 5).rotateZ(
					0.44 * cos(j),
				),
				0xff872e,
				x + 0.205 * cos(b),
				h + 0.371,
				z + 0.205 * sin(b),
			);
		}
		fire.push(new T.Vector3(x, h + 0.32, z));
		light.add(
			new T.OctahedronGeometry(0.23).scale(0.74, 1.86, 0.74),
			0xffd575,
			x,
			h + 0.36,
			z,
		);
		for (let j = 0; j < 5; j++) {
			const b = a + j * 0.087;
			stone.add(
				new T.DodecahedronGeometry(0.46).scale(
					1.7,
					0.64 + 0.27 * sin(i + j),
					1,
				),
				slate,
				14.71 * cos(b),
				-0.01,
				14.71 * sin(b),
			);
		}
	}
	// Broken arcades only along the far side of the court.
	for (let i = -4; i <= 4; i++) {
		const x = 5.8 * i,
			z = -16.5 + 0.016 * x * x;
		const high = i !== 0 && i !== 2;
		const h = high ? 5.2 : 0.87;
		pillar(x, 0, z, 0.9, 0.44);
		pillar(x, 0.44, z, 0.69, 0.16, bronze);
		pillar(x, 0.6, z, 0.54, h, slate, 0.47);
		pillar(x, h + 0.61, z, 0.7, 0.16, bronze);
		pillar(x, h + 0.77, z, 0.81, 0.29);
		if (!high) continue;
		// Fluted shafts, gilded capitals and openwork crystal settings.
		pillar(x, 0.63, z, 0.654, 0.312, slate, 0.542);
		pillar(x, h + 0.26, z, 0.517, 0.331, slate, 0.68);
		for (let j = 0; j < 8; j++) {
			const b = ((j + 0.5) * PI) / 4;
			pillar(
				x + 0.48 * cos(b),
				1.08,
				z + 0.48 * sin(b),
				0.075,
				h - 0.84,
				0x606777,
				0.051,
			);
			pillar(
				x + 0.634 * cos(b),
				h + 1.055,
				z + 0.634 * sin(b),
				0.112,
				0.43,
				bronze,
				0.002,
			);
		}
		for (const y of [1.22, 3.672, 4.98])
			pillar(x, y, z, 0.563, 0.038, 0xb7b2a3);
		stone.add(
			new T.TorusGeometry(0.347, 0.036, 6, 8).scale(1, 1.71, 1),
			bronze,
			x,
			4.45,
			z + 0.527,
		);
		light.add(
			new T.TorusGeometry(0.293, 0.013, 5, 8).scale(1, 1.74, 1),
			0x37b8b7,
			x,
			4.45,
			z + 0.551,
		);
		for (const s of [-1, 1]) {
			const next = i + s;
			const broken = next === 0 || next === 2 || Math.abs(next) > 4;
			for (let k = 0; k < (broken ? 2 : 8); k++) {
				const b = ((k + 0.5) * PI) / 16;
				const u = x + s * 2.9 * (1 - cos(b));
				for (const radius of [2.532, 3.258]) {
					const edgeX = x + s * (2.9 - radius * cos(b));
					stone.add(
						new T.BoxGeometry(0.089, radius * 0.195, 1.109).rotateZ(-s * b),
						bronze,
						edgeX,
						h + 1.06 + radius * sin(b),
						-16.5 + 0.016 * edgeX * edgeX,
					);
				}
				if (k % 2 === 0)
					light.add(
						new T.OctahedronGeometry(0.101).scale(1, 1.68, 1).rotateZ(-s * b),
						0x63c9c1,
						u,
						h + 1.06 + 2.9 * sin(b),
						-15.98 + 0.016 * u * u,
					);
				stone.add(
					new T.BoxGeometry(0.73, 0.553, 1.02).rotateZ(-s * b),
					k === 7 ? bronze : slate,
					u,
					h + 1.06 + 2.9 * sin(b),
					-16.5 + 0.016 * u * u,
				);
			}
		}
		light.add(
			new T.OctahedronGeometry(0.21).scale(1, 2.2, 0.7),
			0x5ddfe1,
			x,
			4.45,
			z + 0.56,
		);
		for (const y of [1.02, 3.8, 5.1]) pillar(x, y, z, 0.574, 0.074, bronze);
	}
	for (const [batch, mat] of [
		[
			stone,
			new T.MeshPhongMaterial({ vertexColors: true, specular: 0x464245 }),
		],
		[light, new T.MeshBasicMaterial({ vertexColors: true })],
	] as const)
		scene.add(new T.Mesh(batch.build(), mat));
	const count = 380;
	const mesh = new T.InstancedMesh(
		new T.PlaneGeometry(2, 2),
		new T.ShaderMaterial({
			uniforms: { clock },
			transparent: true,
			depthWrite: false,
			blending: T.AdditiveBlending,
			vertexShader: `
 uniform float clock;
 varying vec2 q;
 varying vec3 colorOut;
 void main(){
 q=position.xy;
 float i=float(gl_InstanceID);
 bool flame=i<12.;
 vec3 c=instanceMatrix[3].xyz;
 float t=clock+i*7.;
 if(i>=12. && i<108.){
 float age=fract(t*.72+i*.39);
 c+=vec3(.22*sin(t*4.),age*(1.+.47*sin(i)),.18*cos(t*5.));
 }else if(!flame)c+=vec3(.53*sin(t),.67*cos(.79*t),.22*cos(t));
 vec4 eye=viewMatrix*vec4(c,1.);
 float size=flame?1.54+.16*sin(t*7.):.047+.022*cos(t*1.2);
 if(i>=12. && i<108.)size*=1.-fract(t*.72+i*.39);
 eye.xy+=q*size;
 colorOut=i<108.?vec3(1.6,.49,.055):mix(vec3(.08,.72,.85),vec3(1.,.68,.17),step(0.,sin(i*4.)));
 gl_Position=projectionMatrix*eye;
 }`,
			fragmentShader: `varying vec2 q;varying vec3 colorOut;void main(){
 float r=length(q);gl_FragColor=vec4(colorOut,exp(-r*4.)*(1.-smoothstep(.72,1.,r)));
 }`,
		}),
		count,
	);
	const m = new T.Matrix4();
	for (let i = 0; i < count; i++) {
		const a = i * 2.4,
			r = 2 + 12 * Math.abs(sin(i * 59));
		const c =
			(i < 108 ? fire[i % 12] : undefined) ??
			new T.Vector3(r * cos(a), 0.14 + 4 * sin(i * 96) ** 2, r * sin(a));
		mesh.setMatrixAt(i, m.makeTranslation(c));
	}
	mesh.frustumCulled = false;
	scene.add(mesh);
}

export function survivalArena(scene: T.Scene) {
	const clock = { value: 0 };
	scene.background = new T.Color(0x16354a);
	scene.fog = new T.FogExp2(0x246376, 0.026);
	const rim = new T.DirectionalLight(0x6bfaff, 3.4);
	rim.position.set(3, 6, -8);
	const key = new T.DirectionalLight(0xffd8aa, 1.69);
	key.position.set(-5, 6, 5);
	scene.add(key, rim, new T.HemisphereLight(0xbcdfff, 0x58415d, 1.21));
	celestialSurfaces(scene, clock);
	shrine(scene, clock);
	const draw = horde(scene, clock);
	return (time: number, ...args: Parameters<typeof draw>) => {
		clock.value = time;
		draw(...args);
	};
}
