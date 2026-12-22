import * as T from "three";
import {
	cos,
	hash,
	offset,
	orbit,
	type Palette,
	PI,
	sin,
	step,
} from "./ultimate-palette";
import { auroraPrism, gravityLance } from "./ultimate-rays";
import { jadeCyclone, tidalSerpent } from "./ultimate-storms";

export function rangedUltimates(root: T.Group, fx: Palette) {
	const phase = { value: 0 };
	const sun = new T.Mesh(
		new T.SphereGeometry(1, 48, 32),
		new T.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			uniforms: { phase },
			vertexShader: `varying vec3 q; varying float edge;
 void main(){
 q=position;
 vec4 v=modelViewMatrix*vec4(position,1.);
 edge=1.-abs(dot(normalMatrix*normal*length(modelMatrix[0].xyz),normalize(v.xyz)));
 gl_Position=projectionMatrix*v;
 }`,
			fragmentShader: `varying vec3 q; varying float edge; uniform float phase;
 void main(){
 vec3 p=q*4.;
 for(int i=0;i<4;i++){
 float k=float(i)+1.;
 p+=sin(p.yzx*k+phase*5.+cos(p.zxy*k-.8*phase))/k;
 }
 float filament=abs(sin(2.*p.x+p.z)*cos(p.y*1.4)+.28*sin(8.*p.z));
 vec3 col=mix(vec3(.83,.097,.005),vec3(1.,.72,.025),smoothstep(.03,.89,filament));
 col+=vec3(1.,.83,.31)*(pow(max(0.,edge),2.)+.73*exp(-filament*12.));
 gl_FragColor=vec4(col,1.);
 }`,
		}),
	);
	root.add(sun);
	return (
		id: number,
		t: number,
		source: T.Vector3,
		target: T.Vector3,
		dir: number,
		fly: number,
	) => {
		const scale = step(t, 0, 0.35) * (1 - step(t, 0.68, 0.85));
		const head = source.clone().lerp(target, fly);
		if (id === 8 && scale > 0.001) {
			head.y += 1.09 * (1 - fly) * scale + 0.43 * sin(fly * PI);
			phase.value = t;
			sun.visible = true;
			sun.position.copy(head);
			sun.scale.setScalar(0.82 * scale);
			fx.aura(head, 2.43 * scale, 0.88 * scale);
			// Prominences form loops anchored to opposite latitudes of the surface.
			for (let i = 0; i < 16; i++) {
				const a = i * 2.4 + t * 0.82;
				const peak = 0.35 + 0.48 * hash(i) + 0.13 * cos(t * 19 + i);
				function arc(u: number) {
					const b = a + u * 0.84;
					const r = scale * (0.73 + peak * sin(u * PI));
					return offset(
						head,
						r * cos(b),
						r * sin(b),
						r * (hash(i + 6) - 0.5) * 1.1,
					);
				}
				let p = arc(0);
				for (let j = 1; j <= 19; j++) {
					const q = arc(j / 19);
					fx.glow(p, q, 0.154 * scale, 0xff3c06, 0.99);
					fx.glow(p, q, 0.047 * scale, 0xffb923, 0.87);
					p = q;
				}
			}
			for (let i = 0; i < 65; i++) {
				const a = i * 2.4 + t;
				const r = scale * (0.82 + 0.38 * hash(i));
				const p = offset(
					head,
					r * cos(a),
					r * sin(a),
					scale * (hash(i + 9) - 0.5),
				);
				const q = p.clone().lerp(head, -hash(i + 21) * 0.45);
				q.x -= dir * fly * scale * 1.59;
				fx.glow(p, q, 0.068 * scale, 0xff8f08, 0.68);
			}
		}
		if (id === 9) tidalSerpent(fx, t, source, target, dir, scale);
		if (id === 10) gravityLance(fx, t, head, dir, scale);
		if (id === 11) jadeCyclone(fx, t, head, scale, dir);
		if (id === 12) starfall(fx, t, source, target, dir, fly);
		if (id === 13) auroraPrism(fx, t, source, head, dir, scale);
	};
}

function starfall(
	fx: Palette,
	t: number,
	source: T.Vector3,
	target: T.Vector3,
	dir: number,
	fly: number,
) {
	const charge = step(t, 0, 0.36);
	// Spread the shower across depth, with the brightest meteor on the contact beat.
	for (let i = 0; i < 36; i++) {
		const delay = i === 0 ? 0 : 0.18 * hash(i);
		const u = i === 0 ? fly : step(t, 0.42 + delay, 0.68 + delay);
		const s =
			charge *
			(1 - step(t, 0.68 + delay, 0.77 + delay)) *
			(i === 0 ? 1 : 0.13 + 0.31 * hash(i + 4));
		const start = offset(
			source,
			dir * (hash(i + 47) - 0.5) * 3,
			1.21 + hash(i + 87) * 2.45,
			3.74 * (hash(i + 93) - 0.5),
		);
		const end =
			i === 0
				? target
				: orbit(target, 2.4 * i, hash(i + 11) * 1.68, hash(i + 81) - 0.84);
		const p = start.clone().lerp(end, u);
		p.y += sin(PI * u) * 0.52;
		const trail = p
			.clone()
			.addScaledVector(
				start.clone().sub(end).normalize(),
				s * (0.23 + 3.38 * u),
			);
		fx.segment(
			offset(p, 0, -0.32 * s),
			offset(p, 0, 0.32 * s),
			0.31 * s,
			0xffaddf,
		);
		fx.glow(p, trail, 0.6 * s, 0xff168b, 1.16);
		fx.glow(p, trail, 0.21 * s, 0xffcd8c, 1.31);
		for (let j = 0; j < 4; j++) {
			const a = t * 3 + j * PI * 0.5 + i;
			const tip = offset(p, s * cos(a) * 0.69, s * sin(a) * 0.69);
			fx.segment(p, tip, 0.086 * s, 0xffacd6);
			fx.glow(p, tip, 0.21 * s, 0xff49c2);
		}
		if (u > 0) {
			for (let j = 0; j < 6; j++) {
				const d = hash(j + i * 7);
				const ember = orbit(
					p.clone().lerp(trail, d),
					j * 2.4,
					0.47 * d * s,
					0.33 * s * cos(j),
				);
				fx.glow(
					ember,
					ember.clone().addScaledVector(trail.clone().sub(p), 0.13),
					0.114 * s,
					j % 2 ? 0xff70a5 : 0xffbc58,
				);
			}
		}
	}
}
