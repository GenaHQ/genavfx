import type * as T from "three";

/** Light on the edges, then light that gilded faces catch from the sky. */
const rims = {
	dusk: ["vec3(1.5,.62,.34)", "vec3(1.1,.62,.3)"],
	night: ["vec3(.8,1.05,1.6)", "vec3(.62,.72,.9)"],
};

/** Give a plain vertex-coloured material grain, polish and a rim of light from the sky. */
export function weathered(
	material: T.MeshPhongMaterial,
	sky: keyof typeof rims = "dusk",
) {
	const [rim, bounce] = rims[sky];
	material.onBeforeCompile = (shader) => {
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", "#include <common>\nvarying vec3 spot;")
			.replace(
				"#include <project_vertex>",
				"#include <project_vertex>\nspot=(modelMatrix*vec4(transformed,1.)).xyz;",
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				"#include <common>",
				`#include <common>
varying vec3 spot;
float chip(vec3 p){p=fract(p*vec3(.1031,.1103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float worn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(chip(i),chip(i+vec3(1,0,0)),f.x),mix(chip(i+vec3(0,1,0)),chip(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(chip(i+vec3(0,0,1)),chip(i+vec3(1,0,1)),f.x),mix(chip(i+vec3(0,1,1)),chip(i+1.),f.x),f.y),f.z);}
float gilt,lacquer;`,
			)
			.replace(
				"#include <color_fragment>",
				`#include <color_fragment>
 vec3 paint=diffuseColor.rgb;
 // Paint tells the materials apart: gold is yellow, lacquer red and marble grey.
 gilt=smoothstep(.12,.3,paint.g-paint.b)*step(paint.b,paint.r*.45);
 lacquer=smoothstep(.12,.25,paint.r-paint.g)*(1.-gilt);
 float near=1.-smoothstep(12.,42.,length(spot-cameraPosition));
 float coarse=worn(spot*1.7),fine=worn(spot*vec3(11.,4.,11.));
 float vein=abs(worn(spot*2.3+3.*coarse)-.5);
 diffuseColor.rgb*=mix(1.,.62+.42*coarse+.34*fine,mix(.45,1.,near));
 diffuseColor.rgb+=paint*(1.-gilt)*(1.-lacquer)*.55*smoothstep(.05,.0,vein)*near;
 // Dust gathers low down.
 diffuseColor.rgb*=.66+.34*smoothstep(-.1,1.1,spot.y);`,
			)
			.replace(
				"#include <normal_fragment_maps>",
				`#include <normal_fragment_maps>
 {float height=.012*worn(spot*vec3(9.,4.,9.))*near;
 vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);
 float det=dot(dx,r1);
 normal=normalize(abs(det)*normal-sign(det)*(dFdx(height)*r1+dFdy(height)*r2));}`,
			)
			.replace(
				"#include <specularmap_fragment>",
				"float specularStrength=1.2+16.*gilt+5.*lacquer;",
			)
			.replace(
				"#include <lights_fragment_end>",
				`#include <lights_fragment_end>
 float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
 vec3 upward=(vec4(normal,0.)*viewMatrix).xyz;
 reflectedLight.indirectDiffuse+=diffuseColor.rgb*${rim}*edge*(.5+gilt)
  +paint*gilt*${bounce}*smoothstep(-.5,.6,upward.y+.4*upward.z)*.5;`,
			);
	};
}
