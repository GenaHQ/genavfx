import {
	AdditiveBlending,
	DoubleSide,
	FrontSide,
	NormalBlending,
	ShaderMaterial,
	Vector2,
	type WebGLRenderTarget,
} from "three";
import { circles, fields } from "./lab-fields";

const varyings = `
varying vec4 light;
varying vec2 coord;
varying vec3 norm;
varying vec3 localPoint;
varying float kind,detail;
`;

const vertexShader =
	varyings +
	`
attribute vec4 spin, tint;
attribute vec3 centerPos, sizeXYZ;
attribute float effect,qualityTier;
vec3 turn(vec3 p){return p+2.*cross(spin.xyz,cross(spin.xyz,p)+spin.w*p);}
void main(){
  detail=qualityTier;light=tint; kind=effect; coord=uv; localPoint=position;
  vec4 centerView=modelViewMatrix*vec4(centerPos,1.);
  vec3 extent=sizeXYZ;
  if(effect==2.||effect==3.)extent.y*=1.38;
  vec3 offset=turn(position*extent);
  #ifdef SPRITE
    centerView.xy+=offset.xy;
  #else
    centerView.xyz+=mat3(modelViewMatrix)*offset;
  #endif
  norm=normalMatrix*turn(normal/max(abs(sizeXYZ),vec3(.00001)));
  gl_Position=projectionMatrix*centerView;
}
`;

const fragmentShader =
	varyings +
	`
uniform float time, depthRange;
uniform sampler2D depthMap, sceneMap;
uniform vec2 viewportSize;
` +
	fields +
	circles +
	`
void main(){
  vec2 p=coord*2.-1.;
  float r=length(p);
  vec3 c=max(light.rgb,vec3(0.));
  float a=light.a;
  vec2 screen=gl_FragCoord.xy/viewportSize;
  int k=int(kind+.5);
  #ifdef SPRITE
    if(r>1.) discard;
    a*=softParticle(screen,.12);
    if(k==12){
      float vapor=fbm(scrollUV(p*2.7,vec2(.19,-.57)));
      a*=radialMask(r,.08)*smoothstep(-.32,.45,vapor)*.53;
      c*=.68+vapor;
    }else if(k==13){
      float f=flameTurbulence(p);
      float heat=1.-r+.65*f-.19*p.y;
      a*=radialMask(r,.42)*smoothstep(.09,.82,heat)*.52;
      c=emissiveGradient(c,f+p.y)+vec3(.54,.27,.07)*smoothstep(.66,1.1,heat);
    }else if(k==15){
      float rays=glow(p.y,2600.)+.54*glow(p.x,1100.);
      if(detail>1.)rays+=.2*glow(p.x-p.y,1700.);
      a*=radialMask(r,.0)*(rays+glow(r,38.)+.49*glow(r,5.));
    }else{
      a*=glow(r,9.)+.27*glow(r,3.)*radialMask(r,.38);
    }
  #elif defined(REFRACT)
    vec2 flow=curlNoise(scrollUV(localPoint.xy*3.,vec2(.45,-.51)));
    if(detail>1.)flow+=.21*curlNoise(localPoint.xy*8.);
    float rim=fresnel(norm);
    c=texture2D(sceneMap,screen+.024*(flow+normalize(norm).xy)).rgb+c*(.07+rim);
    a*=softParticle(screen,.02)*.87;
  #else
    float rim=fresnel(norm);
    if(k==8||k==10){
      a*=seal(p,r,k==10);
      c=emissiveGradient(c,r);
    }else if(k==9||k==14||k==17){
      vec2 q=localPoint.xy+.29*localPoint.z;
      float n=fbm(scrollUV(q*3.,vec2(.24,-.72)));
      if(k==14){
        float edge=.36*sin(time*2.)-.07;
        a*=dissolve(n,edge);
        c+=vec3(1.,.48,.08)*glow(n-edge,142.);
      }else if(k==17){
        a*=.07+.85*rim+.36*glow(n+.21,132.);
      }else{
        c*=.73+n+rim*2.;
        c+=sqrt(c)*glow(n-.23,80.)*.48;
      }
    }else if(k==11||k==1){
      float facet=abs(dot(normalize(norm),normalize(vec3(.52,.72,.4))));
      float veins=glow(voronoi(localPoint.xy*3.+localPoint.z),550.);
      c=c*(.28+facet)+sqrt(c)*(.47*veins+.56*rim+.42*pow(facet,7.));
    }else{
      float flow=energyFlow(k==2||k==3 ? localPoint.xy*.05+vec2(.4,.7) : coord);
      c=emissiveGradient(c,coord.y)*(.73+.57*flow);
      if(k==5)c+=sqrt(c)*.32;
      if(k==4)a*=(.56+.44*rim)*smoothstep(0.,.14,coord.y)*smoothstep(0.,.22,1.-coord.y);
      if(k==2||k==3){
        float u=abs(localPoint.y*2.);
        a*=1.-smoothstep(.45,1.,u);
        c+=sqrt(c)*.64;
      }
      if(k==6)a*=.58+.42*flow;
    }
  #endif
  if(a<.002)discard;
  gl_FragColor=vec4(c,clamp(a,0.,1.));
  #include <colorspace_fragment>
}
`;

export class LabMaterials {
	private cache = new Map<string, ShaderMaterial>();
	readonly uniforms;
	constructor(target: WebGLRenderTarget, depthRange: number) {
		this.uniforms = {
			time: { value: 0 },
			depthRange: { value: depthRange },
			viewportSize: { value: new Vector2() },
			depthMap: { value: target.depthTexture },
			sceneMap: { value: target.texture },
		};
	}
	get(shape: number, kind: number) {
		const sprite = shape === 0;
		const refract = kind === 16;
		const solid = [1, 9, 11, 14].includes(kind);
		const additive = !solid && !refract && kind !== 12;
		const key = [sprite, refract, solid, additive, shape === 5].join("/");
		let material = this.cache.get(key);
		if (!material) {
			material = new ShaderMaterial({
				name: `Lab ${key}`,
				uniforms: this.uniforms,
				vertexShader,
				fragmentShader,
				transparent: true,
				depthWrite: solid,
				blending: additive ? AdditiveBlending : NormalBlending,
				side: shape === 5 ? DoubleSide : FrontSide,
				defines: sprite ? { SPRITE: 1 } : refract ? { REFRACT: 1 } : {},
			});
			material.forceSinglePass = true;
			this.cache.set(key, material);
		}
		return material;
	}
	dispose() {
		for (const material of this.cache.values()) material.dispose();
		this.cache.clear();
	}
}
