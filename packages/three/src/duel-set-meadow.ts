import * as THREE from "three";
import type { Masonry } from "./duel-set-geometry";

/**
 * Add the sunset meadow to the lit and glowing batches and its sky and grass meshes to the group.
 * The caller builds the batch meshes.
 */
export function buildMeadow(group: THREE.Group, stone: Masonry, glow: Masonry) {
	const sky = new THREE.Mesh(
		new THREE.SphereGeometry(56, 48, 24),
		new THREE.ShaderMaterial({
			side: THREE.BackSide,
			depthWrite: false,
			vertexShader: `varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w;
      }`,
			fragmentShader: `varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        float sun=distance(d,normalize(vec3(-.165,.105,-1.)));
        vec3 sky=mix(vec3(1.,.49,.18),vec3(.39,.18,.36),smoothstep(.0,.25,d.y));
        sky=mix(sky,vec3(.058,.104,.27),smoothstep(.18,.65,d.y));
        sky+=vec3(1.,.62,.24)*(.038/(sun+.009)+3.*(1.-smoothstep(.035,.037,sun)));
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
		}),
	);
	group.add(sky);
	const rand = () => stone.random();
	stone.column(0x778449, 0, -0.31, 0, 31, 0.6);
	for (let i = 0; i < 68; i++) {
		const a = i * 2.4;
		const r = 23 + rand() * 10;
		const h = 5 + rand() * 9;
		stone.add(
			new THREE.DodecahedronGeometry(1).scale(5 + rand() * 4, h, 5),
			0x886278,
			r * Math.cos(a),
			-6,
			r * Math.sin(a),
		);
	}
	// Partial arches end in exposed voussoirs above the collapsed span.
	const ashlar = 0xaf947d;
	for (let i = -3; i <= 3; i++) {
		const x = i * 6.4;
		const z = -13;
		const broken = i === -1;
		for (let k = 0; k < (broken ? 3 : 7); k++) {
			stone.box(
				ashlar,
				x,
				k * 0.6 + 0.3,
				z,
				1.3,
				0.591,
				1.68,
				0,
				0.65 + rand() * 0.45,
			);
		}
		if (!broken) stone.box(0xc2a587, x, 4.26, z, 1.7, 0.24, 1.88);
		if (i === -3) continue;
		for (let k = 0; k < 22; k++) {
			if ((broken && k < 16) || (i === 0 && k > 3)) continue;
			const a = ((k + 0.5) * Math.PI) / 22;
			const cx = x - 3.2 + 2.84 * Math.cos(a);
			const y = 4.35 + 2.84 * Math.sin(a);
			stone.box(ashlar, cx, y, z, 0.72, 0.438, 1.64, a, 0.74 + rand() * 0.35);
		}
		if (i > 0 || i === -2) {
			stone.box(ashlar, x - 3.2, 7.72, z, 6.39, 0.47, 1.73);
			stone.box(0x8b894b, x - 3.2, 8, z, 6.39, 0.14, 1.87);
		}
	}
	for (let i = 0; i < 110; i++) {
		const a = rand() * 6.28;
		// Keep the foreground clear throughout the directed camera path.
		const r = Math.sin(a) > 0 ? 17 + rand() * 6 : 10 + rand() * 11;
		const x = r * Math.cos(a),
			z = r * Math.sin(a);
		const h = 1 + rand() * 3.8;
		stone.column(0x513e3c, x, h / 3, z, 0.15, h * 0.66);
		for (let j = 0; j < 3; j++) {
			stone.column(
				j === 2 ? 0x69753f : 0x43573e,
				x,
				h * (0.51 + j * 0.145),
				z,
				h * (0.24 - j * 0.038),
				h * 0.52,
				0,
			);
		}
	}
	for (let i = 0; i < 170; i++) {
		const x = rand() * 30 - 15,
			z = rand() * 20 - 11;
		if (Math.abs(x) < 6 && Math.abs(z) < 5) continue;
		const size = rand() ** 2;
		stone.add(
			new THREE.DodecahedronGeometry(size).scale(1, 0.7, 1.26),
			0x897563,
			x,
			0,
			z,
		);
	}
	const grass: number[] = [];
	const tints: number[] = [];
	const shade = new THREE.Color(),
		tip = new THREE.Color();
	for (let i = 0; i < 29000; i++) {
		const x = rand() * 25 - 12.5,
			z = rand() * 18 - 11;
		const verge = Math.min(
			1,
			Math.max(0, (Math.abs(z) - 0.8) * 0.63, (Math.abs(x) - 4.9) * 0.8),
		);
		const h = 0.024 + rand() * (0.05 + verge * 0.43);
		const dx = rand() * 0.065 + 0.017,
			dz = rand() * 0.08 - 0.04;
		grass.push(
			x - dx,
			-0.01,
			z - dz,
			x + dx,
			-0.01,
			z + dz,
			x + h * 0.33,
			h,
			z + 0.03,
		);
		shade.setHex(0x475429).multiplyScalar(0.66 + rand() * 0.8);
		tip
			.setHex(rand() > 0.8 ? 0xe4bf59 : 0xafb749)
			.multiplyScalar(0.45 + rand() * 0.66);
		tints.push(
			shade.r,
			shade.g,
			shade.b,
			shade.r,
			shade.g,
			shade.b,
			tip.r,
			tip.g,
			tip.b,
		);
		if (verge > 0.6 && rand() < 0.033)
			glow.add(
				new THREE.OctahedronGeometry(0.032 + rand() * 0.045).scale(1, 0.54, 1),
				rand() > 0.5 ? 0xffcf62 : 0xffebc9,
				x + h * 0.33,
				h,
				z,
			);
	}
	const blades = new THREE.BufferGeometry();
	blades.setAttribute("position", new THREE.Float32BufferAttribute(grass, 3));
	blades.setAttribute("color", new THREE.Float32BufferAttribute(tints, 3));
	group.add(
		new THREE.Mesh(
			blades,
			new THREE.MeshBasicMaterial({
				vertexColors: true,
				side: THREE.DoubleSide,
			}),
		),
	);
}
