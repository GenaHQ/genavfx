import * as T from "three";
import { noise } from "./spirit-shader";

const capacity = 3072;

/** Streams of light along moving lines. Every ribbon turns its flat side to the camera. */
export function ribbons(parent: T.Object3D) {
	const geometry = new T.BufferGeometry();
	const attribute = (name: string, size: number) => {
		const values = new T.BufferAttribute(
			new Float32Array(capacity * 2 * size),
			size,
		).setUsage(T.DynamicDrawUsage);
		geometry.setAttribute(name, values);
		return values;
	};
	const position = attribute("position", 3),
		heading = attribute("heading", 3),
		tone = attribute("tone", 4),
		// Side, half-width, place along the line and seed.
		trait = attribute("trait", 4);
	const index = new T.BufferAttribute(new Uint32Array(capacity * 6), 1);
	index.setUsage(T.DynamicDrawUsage);
	geometry.setIndex(index);
	const uniforms = { clock: { value: 0 }, opacity: { value: 1 } };
	const mesh = new T.Mesh(
		geometry,
		new T.ShaderMaterial({
			uniforms,
			transparent: true,
			depthWrite: false,
			side: T.DoubleSide,
			forceSinglePass: true,
			blending: T.AdditiveBlending,
			vertexShader: `
attribute vec3 heading;attribute vec4 tone,trait;
varying vec4 vTone,vTrait;
void main(){
 vTone=tone;vTrait=trait;
 vec4 v=modelViewMatrix*vec4(position,1.);
 vec3 along=mat3(modelViewMatrix)*heading;
 vec3 side=cross(along,v.xyz);
 float l=length(side);
 v.xyz+=(l>.00001?side/l:vec3(0.))*trait.x*trait.y*length(modelMatrix[0].xyz);
 gl_Position=projectionMatrix*v;
}`,
			fragmentShader: `
varying vec4 vTone,vTrait;
uniform float clock,opacity;
${noise}
void main(){
 float d=abs(vTrait.x),u=vTrait.z;
 float n=noise3(vec3(u*7.-clock*2.6,vTrait.x*2.3+vTrait.w*19.,vTrait.w*7.));
 float veil=exp(-d*d*3.4)*smoothstep(1.,.7,d)*(.35+.9*n);
 float core=exp(-d*d*70.);
 float ends=smoothstep(0.,.1,u)*smoothstep(1.,.72,u);
 vec3 c=vTone.rgb*veil*.85+(vTone.rgb*.4+.6)*core*.75;
 gl_FragColor=vec4(c*ends*vTone.a,opacity);
}`,
		}),
	);
	mesh.frustumCulled = false;
	mesh.renderOrder = 7;
	parent.add(mesh);
	const rgb = new T.Color(),
		tangent = new T.Vector3();
	let points = 0,
		faces = 0;
	return {
		begin(clock: number, opacity: number) {
			points = faces = 0;
			geometry.setDrawRange(0, 0);
			uniforms.clock.value = clock;
			uniforms.opacity.value = opacity;
			for (const values of [position, heading, tone, trait, index])
				values.needsUpdate = true;
		},
		/** Draw a line through `line`. `width` is half the breadth at a place from 0 to 1. */
		add(
			line: readonly T.Vector3[],
			width: (u: number) => number,
			color: number,
			strength = 1,
			seed = 0,
		) {
			if (points + line.length > capacity || strength < 0.004) return;
			rgb.setHex(color, T.LinearSRGBColorSpace);
			for (const [i, p] of line.entries()) {
				const u = i / (line.length - 1);
				tangent
					.subVectors(
						line[Math.min(line.length - 1, i + 1)],
						line[Math.max(0, i - 1)],
					)
					.normalize();
				for (const side of [-1, 1]) {
					const k = 2 * (points + i) + (side > 0 ? 1 : 0);
					position.setXYZ(k, p.x, p.y, p.z);
					heading.setXYZ(k, tangent.x, tangent.y, tangent.z);
					tone.setXYZW(k, rgb.r, rgb.g, rgb.b, strength);
					trait.setXYZW(k, side, width(u), u, seed);
				}
				if (i === 0) continue;
				const a = 2 * (points + i - 1);
				for (const k of [a, a + 1, a + 2, a + 1, a + 3, a + 2])
					index.setX(faces++, k);
			}
			points += line.length;
			geometry.setDrawRange(0, faces);
		},
	};
}
export type Ribbons = ReturnType<typeof ribbons>;
