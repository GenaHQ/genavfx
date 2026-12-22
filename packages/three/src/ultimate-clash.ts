import * as T from "three";
import { billboard, surface } from "./duel-spell-shaders";
import { ultimateColors } from "./ultimate-effects";
import { PI, step, V } from "./ultimate-palette";

// Both sides use the same longitudinal coordinate, increasing towards contact.
const streamVertex = `
uniform vec3 tip,center;
uniform float reach,pressure;
varying vec2 q;
void main(){
 vec4 a=viewMatrix*vec4(tip,1.);
 vec4 b=viewMatrix*vec4(center,1.);
 vec2 axis=normalize(b.xy*a.z-a.xy*b.z+vec2(.0001));
 vec2 normal=vec2(-axis.y,axis.x);
 vec4 v=mix(a,b,uv.x*reach);
 v.xy+=normal*position.y*(.36+.21*pressure)*(.48+.52*sin(uv.x*2.2));
 gl_Position=projectionMatrix*v;
 q=vec2(uv.x,position.y);
}`;

const streamFragment = `
uniform float phase,power,pressure;
uniform vec3 tint;
varying vec2 q;
void main(){
 float x=q.x;
 float t=phase*95.;
 float twist=15.*x-t+.36*sin(x*10.+t);
 float envelope=sin(3.14159*x);
 float y=q.y+.04*sin(x*29.-t)*envelope;
 float offset=(.38+.12*pressure)*envelope*sin(twist);
 float thread=abs(abs(y)-abs(offset));
 float flare=exp(-abs(y)*4.)+.6*exp(-thread*21.);
 float spark=pow(max(0.,cos(22.*x-t*2.)),7.);
 float arc=exp(-thread*90.)*(1.+spark);
 float white=exp(-abs(y)*25.)*(.84+.4*spark);
 float head=exp(-length(vec2(9.*(x-1.),y))*7.);
 gl_FragColor=vec4(tint*(flare+arc)+white+head,power);
}`;

// Split the corona along the projected combat axis so orbiting the camera
// keeps each rim on the same side as its corresponding beam.
const corona = `
uniform vec3 first,second,axis;
uniform float phase,pressure,flash,power;
varying vec2 p;
void main(){
 vec2 dir=normalize((mat3(viewMatrix)*axis).xy+vec2(.0001));
 float r=length(p);
 float a=atan(p.y,p.x+.00001);
 float t=(phase-.55)*17.;
 float spin=a+3.*t;
 float swirl=.016*sin(8.*spin)+.008*sin(19.*a-t*11.)+.005*cos(31.*spin);
 float pulse=.28+.038*sin(t*9.)+.07*pressure;
 float shell=r-pulse+swirl;
 float orbit=r-pulse-.13-.086*cos(3.*a+t*6.)-swirl;
 float arcs=exp(-abs(orbit)*84.)*smoothstep(-.6,.46,sin(6.*a-t*5.));
 float ring=exp(-abs(shell)*42.);
 float flame=.64+.22*cos(7.*a-t*4.+r*23.)+.14*cos(15.*a+5.*t-r*17.);
 float rays=pow(max(0.,cos(a*23.+1.3*sin(a*13.)-t)),12.);
 float star=exp(-abs(p.y)*110.)+.4*exp(-abs(p.x)*94.);
 vec3 c=mix(second,first,smoothstep(-.11,.11,dot(p,dir)+.053*sin(r*24.-5.*t)));
 float glow=exp(-r*3.)*(1.13+flash+flame+.91*rays);
 float white=exp(-r*r*43.)+ring*.18+star*(.22+flash);
 gl_FragColor=vec4(c*(glow+flame*ring+arcs)+white,power*(1.-smoothstep(.68,1.,r)));
}`;

const shock = (air: boolean) => `
uniform vec3 first,second,axis;
uniform float progress,power;
varying vec2 p;
void main(){
 float a=atan(p.y,p.x+.00001);
 float r=length(p);
 float ripple=.014*sin(a*19.-progress*5.)+.007*cos(a*51.+progress*9.);
 float d=r-.84-ripple;
 float wake=exp(-abs(d)*24.);
 float rim=exp(-abs(d)*117.)+exp(-abs(d+.09+.8*ripple)*230.);
 float streak=pow(max(0.,cos(73.*a+sin(a*19.))),9.)*exp(-abs(d+.12)*8.);
 vec2 dir=${air ? "(mat3(viewMatrix)*axis).xy" : "vec2(axis.x,-axis.z)"};
 vec3 c=mix(second,first,smoothstep(-.21,.21,dot(dir,p)));
 ${
		air
			? `
 float rays=pow(max(0.,sin(a*47.+1.74*sin(a*21.))),13.);
 float spray=rays*smoothstep(.25,.64,r)*(1.-smoothstep(.71,.92,r));
 gl_FragColor=vec4(c*(.18*wake+.27*rim+.46*streak+spray)+.32*spray,power*(1.-smoothstep(.89,1.,r)));
 `
			: `gl_FragColor=vec4(c*(wake+rim+streak)+.44*rim,power*(1.-smoothstep(.89,1.,r)));`
 }
}`;

export function ultimateClash(scene: T.Scene) {
	const root = new T.Group();
	root.visible = false;
	scene.add(root);
	const phase = { value: 0 },
		pressure = { value: 0 },
		reach = { value: 0 },
		progress = { value: 0 };
	const center = { value: new V() },
		axis = { value: new V() };
	const first = { value: new T.Color() },
		second = { value: new T.Color() };
	const beam = { value: 0 },
		core = { value: 0 },
		wave = { value: 0 },
		flash = { value: 0 };
	const tips = [{ value: new V() }, { value: new V() }];
	function plane(
		vertexShader: string,
		fragmentShader: string,
		uniforms: Record<string, T.IUniform>,
	) {
		const mesh = new T.Mesh(
			new T.PlaneGeometry(2, 2),
			new T.ShaderMaterial({
				vertexShader,
				fragmentShader,
				uniforms,
				side: T.DoubleSide,
				forceSinglePass: true,
				transparent: true,
				depthWrite: false,
				blending: T.AdditiveBlending,
			}),
		);
		mesh.renderOrder = 10;
		root.add(mesh);
		return mesh;
	}
	for (const [i, tint] of [first, second].entries()) {
		const stream = plane(streamVertex, streamFragment, {
			phase,
			center,
			tip: tips[i],
			reach,
			pressure,
			power: beam,
			tint,
		});
		stream.frustumCulled = false;
	}
	const colors = { first, second, axis };
	const plasma = plane(billboard, corona, {
		...colors,
		phase,
		pressure,
		flash,
		power: core,
	});
	const ring = plane(surface, shock(false), {
		...colors,
		progress,
		power: wave,
	});
	const blast = { value: 0 };
	const eruption = plane(billboard, shock(true), {
		...colors,
		progress,
		power: blast,
	});
	ring.rotation.x = -PI / 2;
	return (
		p: number,
		source: T.Vector3,
		opponent: T.Vector3,
		target: T.Vector3,
		firstId: number,
		secondId: number,
	) => {
		root.visible = p > 0.42 && p < 1;
		if (!root.visible) return;
		phase.value = p;
		tips[0].value.copy(source);
		tips[1].value.copy(opponent);
		center.value.copy(target);
		axis.value.subVectors(source, opponent).normalize();
		const struggle = step(p, 0.55, 0.68);
		center.value.addScaledVector(
			axis.value,
			0.26 * Math.sin(4 * PI * struggle) * Math.sin(PI * struggle),
		);
		first.value.setHex(ultimateColors[firstId]).convertLinearToSRGB();
		second.value.setHex(ultimateColors[secondId]).convertLinearToSRGB();
		reach.value = step(p, 0.42, 0.55);
		pressure.value = step(p, 0.55, 0.68);
		beam.value = step(p, 0.42, 0.445) * (1 - step(p, 0.68, 0.72));
		flash.value = step(p, 0.664, 0.68) * (1 - step(p, 0.68, 0.746));
		core.value = step(p, 0.545, 0.561) * (1 - step(p, 0.69, 0.82));
		plasma.visible = core.value > 0;
		plasma.position.copy(center.value);
		plasma.scale.setScalar(0.94 + pressure.value * 0.76 + flash.value * 1.25);
		progress.value = Math.max(0, (p - 0.68) / 0.32);
		wave.value = step(p, 0.68, 0.698) * (1 - step(p, 0.73, 1));
		ring.visible = wave.value > 0;
		ring.position.set(target.x, 0.045, target.z);
		ring.scale.setScalar(0.51 + 7.5 * (1 - (1 - progress.value) ** 3));
		blast.value = step(p, 0.68, 0.695) * (1 - step(p, 0.7, 0.85));
		eruption.visible = blast.value > 0;
		eruption.position.copy(target);
		eruption.scale.setScalar(0.86 + 5.1 * (1 - (1 - progress.value) ** 4));
	};
}
