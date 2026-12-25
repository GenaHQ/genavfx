import * as T from "three";
import { noise } from "./spirit-shader";

const capacity = 420;

/** How a puff mixes with the scene: 0 covers it like cloud, 1 adds light like fire. */
export interface Puff {
	fire?: number;
	seed?: number;
	/** Turn in radians and height relative to the width. */
	spin?: number;
	stretch?: number;
	/** How far it thins out, from 0 to 1, for a viewer who looks down on it. A ceiling must not hide the ground. */
	roof?: number;
}

/** Soft billboards of cloud, smoke and fire. Clear the pool, then add this frame's puffs. */
export function vapour(parent: T.Object3D) {
	const geometry = new T.InstancedBufferGeometry();
	const plane = new T.PlaneGeometry(2, 2);
	geometry.setIndex(plane.getIndex());
	geometry.setAttribute("position", plane.getAttribute("position"));
	const [place, tone, trait] = ["place", "tone", "trait"].map((name) => {
		const attribute = new T.InstancedBufferAttribute(
			new Float32Array(capacity * 4),
			4,
		).setUsage(T.DynamicDrawUsage);
		geometry.setAttribute(name, attribute);
		return attribute;
	});
	const cover = new T.InstancedBufferAttribute(
		new Float32Array(capacity),
		1,
	).setUsage(T.DynamicDrawUsage);
	geometry.setAttribute("cover", cover);
	const uniforms = { clock: { value: 0 }, opacity: { value: 1 } };
	const mesh = new T.Mesh(
		geometry,
		new T.ShaderMaterial({
			uniforms,
			transparent: true,
			depthWrite: false,
			blending: T.CustomBlending,
			blendSrc: T.OneFactor,
			blendDst: T.OneMinusSrcAlphaFactor,
			vertexShader: `
attribute vec4 place,tone,trait;attribute float cover;
varying vec2 p;varying vec4 vTone,vTrait;
void main(){
 p=position.xy;vTone=tone;vTrait=trait;
 // The view-space depth of world up is the sine of the angle at which the camera looks down.
 vTone.a*=1.-cover*smoothstep(.45,.75,viewMatrix[1].z);
 float c=cos(trait.z),s=sin(trait.z);
 vec2 q=vec2(p.x,p.y*trait.w)*place.w;
 vec4 v=modelViewMatrix*vec4(place.xyz,1.);
 v.xy+=vec2(c*q.x-s*q.y,s*q.x+c*q.y)*length(modelMatrix[0].xyz);
 gl_Position=projectionMatrix*v;
}`,
			fragmentShader: `
varying vec2 p;varying vec4 vTone,vTrait;
uniform float clock,opacity;
${noise}
void main(){
 float r=length(p);if(r>1.)discard;
 float fire=vTrait.x,seed=vTrait.y*37.;
 vec2 q=p*mix(1.5,1.9,fire);
 q.y-=fire*clock*.55;
 float n=.62*noise3(vec3(q,seed+clock*.16))+.38*noise3(vec3(q*2.3+4.,seed-clock*.22));
 float body=1.-r*r;
 float a=smoothstep(.34,.92,body*.72+n*.62);
 a*=smoothstep(1.,.62,r);
 // The upper edge of a cloud catches the light. Fire burns brightest where it is dense.
 float top=.62+.5*smoothstep(-.7,.8,p.y+(n-.5)*1.4);
 vec3 cool=vTone.rgb*top;
 vec3 hot=mix(vTone.rgb*.8,mix(vTone.rgb,vec3(1.,.93,.7),.5),smoothstep(.5,1.1,a*n*1.6));
 vec3 color=mix(cool,hot*1.25,fire);
 float alpha=a*vTone.a*opacity;
 gl_FragColor=vec4(color*alpha,alpha*(1.-fire*.92));
}`,
		}),
	);
	mesh.frustumCulled = false;
	mesh.renderOrder = 7;
	parent.add(mesh);
	const rgb = new T.Color();
	let count = 0;
	return {
		begin(clock: number, opacity: number) {
			count = geometry.instanceCount = 0;
			uniforms.clock.value = clock;
			uniforms.opacity.value = opacity;
			for (const attribute of [place, tone, trait, cover])
				attribute.needsUpdate = true;
		},
		add(
			at: T.Vector3,
			size: number,
			color: number,
			strength: number,
			{ fire = 0, seed = 0, spin = 0, stretch = 1, roof = 0 }: Puff = {},
		) {
			if (count === capacity || size < 0.001 || strength < 0.004) return;
			rgb.setHex(color, T.LinearSRGBColorSpace);
			place.setXYZW(count, at.x, at.y, at.z, size);
			tone.setXYZW(count, rgb.r, rgb.g, rgb.b, strength);
			trait.setXYZW(count, fire, seed, spin, stretch);
			cover.setX(count, roof);
			geometry.instanceCount = ++count;
		},
	};
}
export type Vapour = ReturnType<typeof vapour>;
