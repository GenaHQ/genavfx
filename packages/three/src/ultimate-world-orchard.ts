import * as T from "three";
import type { Masonry } from "./duel-set-geometry";

export function orchard(
	scene: T.Scene,
	stone: Masonry,
	glow: Masonry,
	clock: T.IUniform<number>,
) {
	const rand = () => stone.random();
	for (const side of [-1, 1]) {
		for (let i = 0; i < 8; i++) {
			const x = side * (5.4 + rand() * 4),
				z = -4 - i * 2.6;
			const trunk = 0x341e31;
			stone.column(trunk, x, 1.15, z, 0.3, 2.3, 0.14);
			for (let j = 0; j < 8; j++) {
				const tilt = rand() * 2.4 - 1.2;
				const h = 1.3 + rand() * 1.9;
				const X = x - h * Math.sin(tilt),
					Y = 1.8 + h * Math.cos(tilt);
				stone.add(
					new T.CylinderGeometry(0.04, 0.14, h, 6).rotateZ(tilt),
					trunk,
					(x + X) / 2,
					0.5 * Y + 0.9,
					z,
				);
				for (let k = 0; k < 9; k++) {
					stone.add(
						new T.DodecahedronGeometry(0.5 + rand() * 0.55).scale(1, 0.57, 1),
						k % 3 ? 0xe974a6 : 0xffb6c5,
						X + rand() * 1.6 - 0.8,
						Y + rand() * 0.95,
						z + rand() * 2 - 1,
						0.53 + rand() * 0.6,
					);
				}
			}
		}
		// Lacquered gate and lanterns
		stone.column(0xa32127, side * 2.8, 2.7, -12, 0.25, 5.4, 0.19);
		stone.column(0x20172a, side * 2.8, 0.45, -12, 0.3, 0.9);
		for (let i = 0; i < 5; i++) {
			const x = side * 4.35,
				z = -5 - i * 3;
			stone.column(0x301b30, x, 0.59, z, 0.105, 1.18);
			glow.column(0xff934a, x, 1.37, z, 0.24, 0.48);
			stone.column(0x291e31, x, 1.73, z, 0.45, 0.28, 0.07);
		}
	}
	stone.box(0xb52b29, 0, 4.3, -12, 7.4, 0.24, 0.31);
	stone.box(0xb52b29, 0, 5.2, -12, 8.5, 0.32, 0.52);
	stone.box(0x211d2a, 0, 5.51, -12, 9, 0.32, 0.68);
	stone.box(0x291a22, 0, 4.76, -11.85, 0.55, 0.75, 0.18);
	for (let i = 0; i < 430; i++) {
		glow.add(
			new T.PlaneGeometry(0.085, 0.044)
				.rotateX(-Math.PI / 2)
				.rotateY(rand() * 6),
			0xf397aa,
			rand() * 16 - 8,
			0.008,
			rand() * 13 - 9,
			rand() * 0.55 + 0.14,
		);
	}

	for (const rain of [true, false]) {
		const count = rain ? 1450 : 220;
		const plane = new T.PlaneGeometry(1, 1);
		const geo = new T.InstancedBufferGeometry();
		geo.setIndex(plane.index);
		geo.setAttribute("position", plane.attributes.position);
		geo.setAttribute("uv", plane.attributes.uv);
		geo.instanceCount = count;
		const seed = Float32Array.from({ length: count * 3 }, rand);
		geo.setAttribute("seed", new T.InstancedBufferAttribute(seed, 3));
		const mesh = new T.Mesh(
			geo,
			new T.ShaderMaterial({
				uniforms: { clock },
				transparent: true,
				depthWrite: false,
				side: T.DoubleSide,
				vertexShader: `
 attribute vec3 seed;
 uniform float clock;
 varying vec2 xy;
 void main(){
 xy=uv*2.-1.;
 float t=clock+seed.z*50.;
 vec3 center=vec3(22.*(seed.x-.5),9.*fract(seed.y-clock*${rain ? "1.35" : ".105"}),18.*seed.z-12.);
 vec2 offset=position.xy;
 ${
		rain
			? `
 center.x+=.19*center.y;
 offset*=vec2(.017,.39);
 offset.x+=offset.y*.19;
 `
			: `
 center.x+=sin(t*1.7)*.92;
 center.z+=sin(t*.81);
 offset*=vec2(.11,.065*cos(3.*t));
 offset=mat2(cos(t),sin(t),-sin(t),cos(t))*offset;
 `
 }
 vec4 eye=viewMatrix*vec4(center,1.);
 eye.xy+=offset;
 gl_Position=projectionMatrix*eye;
 }`,
				fragmentShader: `varying vec2 xy;
 void main(){gl_FragColor=vec4(${rain ? "0.72,.82,1.,.32" : "1.,.65,.78,.94"}*(1.-smoothstep(.55,1.,length(xy))));}`,
			}),
		);
		mesh.frustumCulled = false;
		scene.add(mesh);
	}
}
