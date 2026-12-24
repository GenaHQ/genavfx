import * as T from "three";
import * as fx from "../../../../packages/three/src/duel-spell-shaders";
import { streak, streakVertex } from "./combat-shaders";

export function comboLayers(root: T.Group) {
	const uniforms = {
		tint: { value: new T.Color() },
		age: { value: 0 },
		clockTime: { value: 0 },
		kind: { value: 0 },
		size: { value: 0.76 },
		width: { value: 0.25 },
		bend: { value: 0 },
		startU: { value: 0 },
		endU: { value: 0 },
		source: { value: new T.Vector3() },
		target: { value: new T.Vector3() },
	};
	function layer(
		body: string,
		vertexShader = fx.billboard,
		geometry = new T.PlaneGeometry(2, 2),
		instances = 0,
	) {
		const opacity = { value: 0 };
		const material = new T.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			side: T.DoubleSide,
			forceSinglePass: true,
			blending: T.AdditiveBlending,
			uniforms: { ...uniforms, opacity },
			vertexShader,
			fragmentShader: `
    varying vec2 p;
    uniform float clockTime,age,opacity;
    uniform int kind;
    uniform vec3 tint;
    float stroke(float d,float w){
     float aa=max(.001,fwidth(d)*.65);
     return 1.-smoothstep(w-aa,w+aa,abs(d));
    }
    void emitLight(float light,float white){
     gl_FragColor=vec4(light*tint+vec3(white),opacity);
    }
    void main(){${body}}
   `,
		});
		const mesh = instances
			? new T.InstancedMesh(geometry, material, instances)
			: new T.Mesh(geometry, material);
		mesh.frustumCulled = false;
		root.add(mesh);
		return {
			mesh,
			show(point: T.Vector3, radius: number, power: number) {
				mesh.position.copy(point);
				mesh.scale.setScalar(radius);
				mesh.visible = power > 0.001;
				opacity.value = power;
			},
		};
	}
	const blade = layer(
		`
   float x=.5+.5*p.x;
   float edge=.5+.5*p.y;
   float heat=x*x*edge*edge;
   emitLight(heat*(.52+.23*sin(x*18.+p.y*6.-clockTime*22.)),heat*.11);
 `,
		fx.surface,
		new T.PlaneGeometry(2, 2, 32),
	);
	const edge = layer(streak, streakVertex, new T.PlaneGeometry(2, 2, 32));
	const tangent = new T.BufferAttribute(new Float32Array(66 * 3), 3);
	edge.mesh.geometry.setAttribute("tangentPath", tangent);
	const zero = new T.Vector3();
	const delta = new T.Vector3();
	function ribbon(
		samples: { base: T.Vector3; tip: T.Vector3 }[],
		power: number,
	) {
		const n = Math.min(samples.length, 33);
		if (n < 2 || power <= 0) return;
		const history = samples.slice(-n);
		for (const [i, sample] of history.entries()) {
			delta.subVectors(
				history[Math.min(i + 1, n - 1)].tip,
				history[Math.max(i - 1, 0)].tip,
			);
			for (const j of [i, i + 33]) {
				const v = j === i ? sample.tip : sample.base;
				blade.mesh.geometry.attributes.position.setXYZ(j, v.x, v.y, v.z);
				edge.mesh.geometry.attributes.position.setXYZ(
					j,
					sample.tip.x,
					sample.tip.y,
					sample.tip.z,
				);
				tangent.setXYZ(j, delta.x, delta.y, delta.z);
				for (const part of [edge, blade])
					part.mesh.geometry.attributes.uv.setX(j, i / (n - 1));
			}
		}
		tangent.needsUpdate = true;
		for (const part of [edge, blade]) {
			const g = part.mesh.geometry;
			g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true;
			g.setDrawRange(0, (n - 1) * 6);
			part.show(zero, 1, power);
		}
	}
	return { uniforms, layer, ribbon };
}

export const motionLines = `
 float x=p.x*.5+.5;
 float rays=0.;
 for(int i=0;i<8;i++){
  float k=float(i);
  float y=p.y+.84-.23*k+.07*sin(5.*x+k);
  float d=abs(x-.54-.09*sin(2.*k+clockTime*17.));
  rays+=stroke(y,.009+.008*cos(k))*max(0.,1.-d*2.8);
 }
 emitLight(rays*.63,rays*.23);
`;
