import * as T from "three";

// Visual extents in rig metres, in survival/attacks.rs strike order.
const radii = [
	3.9, 1.5, 2.55, 1.65, 3.35, 3.1, 3.9, 4.15, 2.55, 3.9, 2.6, 1.5, 4.8, 5.4,
	3.25, 4, 4.6, 4.2, 3.25, 3.25, 5, 3.25, 3.25, 5, 5.2, 3.25, 3.25, 5, 4.8, 5.4,
	3.25, 3.25, 5.4, 3.25, 4.6, 5.4, 5, 3.25, 5, 5.2, 5.4, 3.25, 4.8, 3.25, 3.25,
	4.6, 3.25, 3.25, 5, 4.8, 5, 4.6, 5.2, 5.4, 3.25, 3.25, 3.25, 3.25, 5.4,
];
/** Strikes that run along a line, beside those of the plain attacks. */
const beams = new Set([
	14, 18, 19, 21, 22, 25, 26, 30, 31, 33, 37, 41, 43, 44, 46, 47, 54, 55, 56,
	57,
]);
/** From 33 on, each skill shares the seal of an earlier one. */
const seals = [
	19, 28, 13, 15, 31, 29, 27, 28, 30, 30, 16, 27, 28, 14, 21, 23, 21, 22, 24,
	18, 22, 30, 21, 17, 28, 28,
];

const vertexShader = `
varying vec2 p;
void main(){
	p=position.xz;
	gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

const common = `
varying vec2 p;
uniform float t;
uniform int skill;
uniform vec3 tint;
float line(float d,float w){ return 1.-smoothstep(0.,w,abs(d)); }
void light(float body,float core,float fade){
	vec3 ink=tint*body+mix(tint,vec3(1.),.74)*core;
	gl_FragColor=vec4(ink,fade);
	#include <colorspace_fragment>
}`;

const impact = `
uniform float clipX;
void main(){
	float r=length(p);
	if(r>=1. || p.x<clipX) discard;
	float a=atan(p.y,p.x+.00001);
	float age=clamp((t-.68)/.32,0.,1.);
	float travel=sqrt(age);
	float charge=smoothstep(.08,.53,t);
	float fade=1.-smoothstep(.76,1.,t);
	float hit=step(.68,t);
	float wave=.09+.87*travel;
	float ink=0., glint=0.;
	float arc=a-1.4*t;
	float gate=smoothstep(.14,.38,r)*(1.-smoothstep(.93,1.,r));

	// Freeze and time spells leave a six-fold lattice or a ticking dial.
	if(skill==3 || skill==17 || skill==15){
		float n=skill==15 ? 60. : 6.;
		float cell=abs(fract(a*n/6.2831853+.5)-.5);
		if(skill==15){
			ink=line(cell,.19)*smoothstep(.72,.8,r)+line(r-.74,.014);
			glint=line(sin(a-12.*t),.035)*step(0.,cos(a-12.*t));
		}else{
			vec2 q=r*vec2(cos(cell*1.0472),sin(cell*1.0472));
			float branch=abs(fract((q.x-q.y*.7)*5.)-.5);
			ink=line(q.y,.023)+line(branch,.086)*(1.-smoothstep(.04,.19,q.y));
			glint=line(q.x-.74,.014)+line(q.x-.68,.01);
		}
	}else if(skill==4 || skill==11 || skill==2 || skill==8 || skill==28){
		// Angular fractures taper toward each ray's outer end.
		float split=abs(fract(arc*1.59155+.5)-.5);
		float zig=.19*abs(fract(r*6.+floor(arc*1.59155+.5)*.31)-.5);
		ink=line(split-zig,.19*(1.-r)+.024);
		glint=line(split-zig,.034)+.49*line(split+zig-.18,.02);
	}else if(skill==12 || skill==18 || skill==24 || skill==25 || skill==29 || skill==30 || skill==32){
		// Inlaid compass points and an opposing row of hollow diamonds.
		float n=skill==24 || skill==32 ? 5. : skill==25 ? 3. : skill==18 || skill==30 ? 16. : 8.;
		float tooth=abs(fract(arc*n/6.2831853+.5)-.5);
		float outer=abs(fract((a+t)*n/3.141593+.5)-.5);
		ink=line(abs(r-.58)+tooth*.72-.26,.026)+line(r-.87,.019);
		glint=line(abs(r-.86)+outer*.27-.066,.017)+line(tooth,.048)*line(r-.6,.31);
	}else if(skill==5 || skill==10 || skill==19 || skill==20 || skill==26 || skill==27){
		float plume=sin(a*11.+r*6.-9.*t)+.45*sin(a*21.-r*7.+14.*t);
		float d=r-.61-.13*plume;
		ink=line(d,.21)+.4*line(d+.18,.058);
		glint=line(d-.08,.025)*smoothstep(-.7,.8,plume);
	}else if(skill==1 || skill==6 || skill==16 || skill==31){
		float cut=p.y+(skill==16 ? .38*p.x-.23*p.x*p.x : 0.);
		ink=line(cut,.17)+line(abs(cut)-.24+.13*p.x,.021);
		glint=line(cut,.026);
	}else{
		// Reverse the flow for the two pulling attacks.
		float direction=(skill==13 || skill==23) ? -1. : 1.;
		float arms=skill==7 || skill==21 ? 2. : skill==14 ? 5. : 3.;
		float curl=fract((a*arms+direction*(r*9.-t*13.))/6.2831853);
		ink=line(curl-.48,.23)+.47*line(curl-.19,.048);
		glint=line(curl-.37,.031);
	}
	float power=skill>=12 ? charge*.38 : smoothstep(.36,.68,t)*.18;
	float reveal=gate*(power+hit*line(r-wave,.46));
	float rim=line(r-.93,.014)*smoothstep(-.1,.7,cos(arc*6.));
	float shock=hit*line(r-wave,.038);
	float halo=hit*line(r-wave,.16);
	light(ink*reveal*.49+rim*power+halo*.26,
		glint*reveal*.64+shock*.55,fade*(1.-smoothstep(.96,1.,r)));
}`;

const wake = `
void main(){
	float x=p.x*.5+.5;
	float y=abs(p.y);
	float progress=smoothstep(.47,.7,t);
	float d=y-.72+.12*sin(x*12.-t*24.);
	float rails=line(d,.071)+.5*line(d+.23,.05);
	float streak=line(fract(x*7.+y*.48-t*6.)-.5,.21);
	float mask=smoothstep(0.,.12,x)*(1.-smoothstep(.87,1.,x));
	float pass=line(x-progress,.46)*smoothstep(.43,.6,t);
	light(.38*rails+.18*line(y,.8),.49*streak*rails,mask*pass*(1.-smoothstep(.7,.8,t)));
}`;

export function groundEffects(rig: T.Scene) {
	const uniforms = {
		t: { value: 0 },
		skill: { value: 0 },
		tint: { value: new T.Color() },
		clipX: { value: -1 },
	};
	const plane = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
	function layer(shader: string) {
		const mesh = new T.Mesh(
			plane,
			new T.ShaderMaterial({
				uniforms,
				vertexShader,
				fragmentShader: common + shader,
				transparent: true,
				blending: T.AdditiveBlending,
				depthWrite: false,
			}),
		);
		rig.add(mesh);
		return mesh;
	}
	const seal = layer(impact);
	const trail = layer(wake);
	return (
		id: number,
		phase: number,
		x: number,
		growth: number,
		color: number,
	) => {
		uniforms.t.value = phase;
		uniforms.skill.value = seals[id - 33] ?? id;
		uniforms.tint.value.setHex(color);
		const sweep = id === 0 || id === 6 || id === 9;
		const pierce = id === 1 || id === 11;
		const radius = radii[id] / (pierce ? growth : 1);
		uniforms.clipX.value = sweep && growth === 1 ? -0.4 / radius : -1;
		seal.position.set(sweep || id === 7 ? 0 : x, 0.055, 0);
		seal.scale.set(radius, 1, radius);
		seal.visible = phase > (id >= 12 ? 0.08 : 0.36);

		const beam = beams.has(id);
		trail.visible =
			(beam || pierce || id === 10) && phase > 0.43 && phase < 0.8;
		if (!trail.visible) return;
		const reach = beam ? 16 : id === 1 ? 5 : id === 11 ? 11 : 9;
		const width = beam ? 2 : pierce ? 1.25 : 1.1 / growth;
		trail.position.set(reach / (2 * growth), 0.056, 0);
		trail.scale.set(trail.position.x, 1, width);
	};
}
