import * as T from "three";
import { billboard, seal, surface } from "./duel-spell-shaders";
import {
	atmosphere,
	dial,
	fracture,
	frost,
	moon,
	vortex,
	wave,
} from "./ultimate-shaders";

export const V = T.Vector3;
export const { sin, cos, PI } = Math;
export const step = T.MathUtils.smoothstep;
export const fract = (v: number) => v - Math.floor(v);
export const hash = (i: number) => fract(sin(172.13 * i + 6.2) * 471.5);
export const offset = (p: T.Vector3, x: number, y: number, z = 0) =>
	new V(p.x + x, p.y + y, p.z + z);
export const orbit = (p: T.Vector3, a: number, r: number, y: number) =>
	offset(p, r * cos(a), y, r * sin(a));

export function palette(root: T.Group) {
	const temp = new T.Object3D(),
		axis = new V(0, 1, 0),
		dir = new V(),
		rgb = new T.Color();
	const fade = { value: 1 },
		clockTime = { value: 0 },
		tint = { value: new T.Color() };
	function batch(soft: boolean) {
		const geo = soft ? new T.PlaneGeometry(2, 2) : new T.OctahedronGeometry(1);
		const material = new T.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			blending: soft ? T.AdditiveBlending : T.NormalBlending,
			uniforms: { fade },
			vertexShader: `
 varying vec3 col;
 varying vec2 p;
 void main(){
  col=instanceColor;p=position.xy;
  mat4 m=modelViewMatrix*instanceMatrix;
  ${
		soft
			? `
  vec2 delta=m[1].xy;
  vec2 side=normalize(vec2(delta.y,-delta.x)+vec2(.00001));
  vec4 v=m[3]+m[1]*position.y;
  v.xy+=side*position.x*length(m[0].xyz);
  gl_Position=projectionMatrix*v;`
			: `
  vec3 n=normalize(mat3(m)*normal);
  col*=.57+.65*abs(dot(n,vec3(.31,.86,.4)));
  col+=.26*pow(1.-abs(n.z),4.);
  gl_Position=projectionMatrix*m*vec4(position,1.);`
	}
 }`,
			fragmentShader: `varying vec3 col; varying vec2 p; uniform float fade;
 void main(){
 ${
		soft
			? `
 float d=abs(p.x);
 float a=1.-.78*pow(abs(p.y),5.);
 float glow=(exp(-d*4.)*.47+exp(-d*d*128.))*a;
 gl_FragColor=vec4(col*glow,fade);`
			: `gl_FragColor=vec4(col,fade); `
 }
 }`,
		});
		const mesh = new T.InstancedMesh(geo, material, 1536);
		// Either pool can be empty on the first frame after a seek.
		mesh.setColorAt(0, rgb);
		mesh.frustumCulled = false;
		mesh.renderOrder = soft ? 8 : 6;
		mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
		mesh.instanceColor?.setUsage(T.DynamicDrawUsage);
		root.add(mesh);
		return mesh;
	}
	const solid = batch(false),
		light = batch(true);
	function segment(
		a: T.Vector3,
		b: T.Vector3,
		width: number,
		color: number,
		strength = 1,
		soft = false,
	) {
		if (width < 0.0001 || strength <= 0) return;
		const mesh = soft ? light : solid;
		dir.subVectors(b, a);
		const h = dir.length() * 0.5;
		if (h < 0.0001) return;
		temp.position.lerpVectors(a, b, 0.5);
		temp.quaternion.setFromUnitVectors(axis, dir.normalize());
		temp.scale.set(width, h, width);
		temp.updateMatrix();
		mesh.setMatrixAt(mesh.count, temp.matrix);
		mesh.setColorAt(
			mesh.count++,
			rgb
				.setHex(color, T.SRGBColorSpace)
				.convertLinearToSRGB()
				.multiplyScalar(strength),
		);
	}
	function glow(a: T.Vector3, b: T.Vector3, w: number, c: number, s = 1) {
		segment(a, b, w, c, s, true);
	}
	function disk(code: string, flat = false, additive = flat) {
		const strength = { value: 1 },
			frame = { value: new T.FramebufferTexture(1, 1) };
		const mesh = new T.Mesh(
			new T.PlaneGeometry(2, 2),
			new T.ShaderMaterial({
				uniforms: { strength, clockTime, tint, frame },
				transparent: true,
				depthWrite: false,
				side: T.DoubleSide,
				forceSinglePass: true,
				blending: additive ? T.AdditiveBlending : T.NormalBlending,
				vertexShader: flat ? surface : billboard,
				fragmentShader: `varying vec2 p;
 uniform vec3 tint;uniform float strength,clockTime;
 uniform sampler2D frame;
 float stroke(float d,float w){float aa=max(.001,.6*fwidth(d));return 1.-smoothstep(w-aa,w+aa,abs(d));}
 void emitLight(float l,float w){gl_FragColor=vec4(tint*l+w,strength);}
 void main(){${code}}`,
			}),
		);
		if (flat) mesh.rotation.x = -PI / 2;
		if (code === vortex) {
			const size = new T.Vector2();
			mesh.onBeforeRender = (renderer) => {
				const target = renderer.getRenderTarget();
				if (target) size.set(target.width, target.height);
				else renderer.getDrawingBufferSize(size);
				const tex = frame.value;
				if (tex.image.width !== size.x || tex.image.height !== size.y) {
					tex.dispose();
					frame.value = new T.FramebufferTexture(size.x, size.y);
				}
				renderer.copyFramebufferToTexture(frame.value);
			};
			mesh.material.addEventListener("dispose", () => frame.value.dispose());
		}
		root.add(mesh);
		return (p: T.Vector3, r: number, s: number) => {
			mesh.visible = s > 0.001 && r > 0.001;
			mesh.position.copy(p);
			mesh.scale.setScalar(r);
			strength.value = s;
		};
	}
	const glyph = disk(seal, true),
		hole = disk(vortex),
		blood = disk(moon),
		gate = disk(fracture),
		clock = disk(dial, false, true),
		snow = disk(frost, true),
		aura = disk(atmosphere, false, true),
		smash = disk(atmosphere, false, true),
		ripple = disk(wave, true),
		halo = disk(wave, false, true);
	function reset(t: number, opacity: number, color: number) {
		solid.count = light.count = 0;
		fade.value = opacity;
		clockTime.value = t * 6;
		tint.value.setHex(color).convertLinearToSRGB();
		for (const mesh of [solid, light]) {
			mesh.instanceMatrix.needsUpdate = true;
			if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
		}
		for (const child of root.children)
			if (!(child instanceof T.InstancedMesh)) child.visible = false;
	}
	return {
		segment,
		glow,
		glyph,
		hole,
		blood,
		gate,
		clock,
		snow,
		aura,
		smash,
		ripple,
		halo,
		reset,
	};
}
export type Palette = ReturnType<typeof palette>;
