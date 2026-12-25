import * as T from "three";

/** A tube through a few points, for ribs, rails and coils. */
export function strand(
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

/** Instanced billboards that a vertex shader moves from a seed and the clock. */
export function drifters(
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
