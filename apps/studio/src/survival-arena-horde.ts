import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { creature } from "./survival-arena-creature";

export class Parts {
	private parts: T.BufferGeometry[] = [];
	add(
		geo: T.BufferGeometry,
		color: number,
		x: number,
		y: number,
		z: number,
		bone = 0,
	) {
		const g = geo.index ? geo.toNonIndexed() : geo;
		g.translate(x, y, z);
		const n = g.attributes.position.count;
		const c = new T.Color(color);
		const colors = new Float32Array(n * 3);
		for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
		g.setAttribute("color", new T.BufferAttribute(colors, 3));
		g.setAttribute(
			"bone",
			new T.BufferAttribute(new Float32Array(n).fill(bone), 1),
		);
		this.parts.push(g);
	}
	build() {
		const g = mergeGeometries(this.parts);
		this.parts.length = 0;
		return g;
	}
}

export type Enemy = { x: number; z: number; kind: number; hurt: number };
export function horde(scene: T.Scene, clock: T.IUniform<number>) {
	const bodies = [0, 1, 2].map((kind) => {
		const geo = creature(new Parts(), kind);
		geo.setAttribute(
			"injury",
			new T.InstancedBufferAttribute(new Float32Array(48), 1),
		);
		const mesh = new T.InstancedMesh(
			geo,
			new T.ShaderMaterial({
				side: T.DoubleSide,
				uniforms: { clock },
				defines: { TYPE: kind },
				vertexColors: true,
				vertexShader: `
 uniform float clock;
 attribute float bone,injury;
 varying vec3 tint;
 void main(){
 float t=clock*(TYPE==2?7.:12.)+float(gl_InstanceID)*2.4;
 vec3 v=position;
 float gait=sin(t)*sign(bone);
 vec3 localNormal=normal;
 #if TYPE == 1
 if(bone!=0.){
 float angle=bone*(.77*sin(t-.48*abs(v.x))-.12);
 mat2 turn=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
 vec2 shoulder=vec2(.112*bone,.661);
 v.xy=turn*(v.xy-shoulder)+shoulder;
 localNormal.xy=turn*normal.xy;
 }
 v.y+=.48+.115*sin(t-1.4);
 #else
 if(bone!=0.){
 bool leg=abs(bone)>1.5;
 float angle=gait*(leg? .55:.44);
 mat2 turn=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
 vec2 joint=vec2(leg?.405:.721,0.);
 v.yz=turn*(v.yz-joint)+joint;
 localNormal.yz=turn*normal.yz;
 if(leg)v.y+=max(0.,cos(t)*sign(bone))*.083;
 }
 v.y+=abs(sin(t))*.038;
 v.x+=v.y*.044*cos(t);
 #endif
 vec3 n=normalize(mat3(instanceMatrix)*localNormal);
 float rim=pow(1.-abs((mat3(viewMatrix)*n).z),3.);
 float key=max(dot(n,normalize(vec3(-.65,.86,.54))),0.);
 tint=color*(.54+1.21*key+.42*max(n.y,0.))+rim*vec3(.08,.15,.25);
 tint+=vec3(.07,.23,.3)*pow(max(-n.z,0.),4.);
 if(color.r>.92)tint+=color*1.6;
 tint=mix(tint,vec3(1.,.58,.52),injury);
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(v,1.);
 }`,
				fragmentShader: `varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);
 #include <colorspace_fragment>
 }`,
			}),
			48,
		);
		mesh.frustumCulled = false;
		scene.add(mesh);
		return mesh;
	});
	const shadow = new T.InstancedMesh(
		new T.PlaneGeometry(1.34, 1.1).rotateX(-Math.PI / 2),
		new T.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			vertexShader: `varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
			fragmentShader: `varying vec2 q;void main(){gl_FragColor=vec4(.016,.005,.05,.82*(1.-smoothstep(.0,1.,length(q))));}`,
		}),
		48,
	);
	shadow.frustumCulled = false;
	scene.add(shadow);
	const pose = new T.Object3D();
	return (enemies: readonly Enemy[], x: number, z: number) => {
		for (const body of bodies) body.count = 0;
		shadow.count = 0;
		for (const e of enemies) {
			if (shadow.count === 48) break;
			const body = bodies[e.kind];
			pose.rotation.y = Math.atan2(x - e.x, z - e.z);
			pose.scale.setScalar([1, 0.79, 1.51][e.kind]);
			pose.position.set(e.x, 0.009, e.z);
			pose.updateMatrix();
			shadow.setMatrixAt(shadow.count++, pose.matrix);
			body.geometry.attributes.injury.setX(body.count, e.hurt);
			body.setMatrixAt(body.count++, pose.matrix);
		}
		for (const body of bodies) {
			body.instanceMatrix.needsUpdate = true;
			body.geometry.attributes.injury.needsUpdate = true;
		}
		shadow.instanceMatrix.needsUpdate = true;
	};
}
