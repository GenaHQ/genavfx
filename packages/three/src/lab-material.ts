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
varying vec3 toFlash, flashTint;
varying vec3 surfacePoint;
varying float kind,detail;
`;

const vertexShader =
	varyings +
	`
attribute vec4 spin, tint;
attribute vec4 burst;
attribute vec3 burstColor;
attribute vec3 centerPos, sizeXYZ;
attribute float effect,qualityTier;
vec3 turn(vec3 p){return p+2.*cross(spin.xyz,cross(spin.xyz,p)+spin.w*p);}
void main(){
  detail=qualityTier;light=tint; kind=effect; coord=uv; localPoint=position;
  vec4 centerView=modelViewMatrix*vec4(centerPos,1.);
  vec3 extent=sizeXYZ;
  if(effect==2.||effect==3.)extent.y*=1.38;
  vec3 offset=turn(position*extent);
  flashTint=burstColor*burst.w;
  surfacePoint=centerPos+offset;
  toFlash=mat3(viewMatrix)*burst.xyz;
  #ifdef SPRITE
    centerView.xy+=offset.xy;
    toFlash.xy-=offset.xy;
  #else
    centerView.xyz+=mat3(modelViewMatrix)*offset;
    toFlash-=mat3(modelViewMatrix)*offset;
  #endif
  #ifdef SPRITE
    norm=vec3(0.,0.,1.);
  #else
    norm=normalMatrix*turn(normal/max(abs(sizeXYZ),vec3(.00001)));
  #endif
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
    if(k==9){
      a*=radialMask(r,.44)*glow(r-.44,19.);
    }else if(k==12){
      float vapor=fbm(scrollUV(p*2.7,vec2(.19,-.57)));
      a*=radialMask(r,.08)*smoothstep(-.32,.45,vapor)*.53;
      c*=.68+vapor;
    }else if(k==13){
      float f=flameTurbulence(p);
      float heat=1.-length(vec2(p.x*(1.26+.46*p.y)+.38*f,p.y))+.82*f-.21*p.y;
      a*=radialMask(r,.38)*smoothstep(.14,.76,heat)*.55;
      c*=.36+.74*smoothstep(.2,.62,heat);
      c+=sqrt(c)*.46*glow(heat-.49,170.)+vec3(.76,.51,.14)*smoothstep(.59,1.1,heat);
    }else if(k==15){
      float rays=glow(p.y,2600.)+.54*glow(p.x,1100.);
      if(detail>1.)rays+=.2*glow(p.x-p.y,1700.);
      a*=radialMask(r,.0)*(rays+glow(r,38.)+.49*glow(r,5.));
    }else if(k==18){
      a*=radialMask(r,.18)*(.76*glow(p.y,27.)+.34*glow(r,5.));
      c+=sqrt(c)*glow(p.y,160.);
    }else{
      a*=glow(r,9.)+.27*glow(r,3.)*radialMask(r,.38);
    }
  #elif defined(REFRACT)
    vec2 flow=curlNoise(scrollUV(localPoint.xy*3.,vec2(.45,-.51)));
    if(detail>1.)flow+=.21*curlNoise(localPoint.xy*8.);
    float rim=fresnel(norm);
    vec2 lens=normalize(norm).xy;
    vec2 shift=(.042*lens+.012*flow)*vec2(viewportSize.y/viewportSize.x,1.);
    c=texture2D(sceneMap,screen+shift).rgb+c*(.023+rim);
    c+=sqrt(light.rgb)*glow(length(lens)+.012*flow.y-.89,820.)*.45;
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
        c=plasma(c,q,n,rim);
      }
    }else if(k==11||k==1){
      vec4 shard=crystal(c,localPoint,normalize(norm),rim);
      c=shard.rgb;
      a*=shard.a;
      if(k==1){
        float spine=glow(localPoint.x,220.);
        float barb=glow(sin((localPoint.y-.48*abs(localPoint.x))*26.),5.);
        c+=sqrt(light.rgb)*(.46*spine+.26*barb);
      }
    }else if(k==2||k==3){
      // Adjacent segments overlap by .38 lengths. Fade both ends symmetrically.
      float u=abs(localPoint.y*2.);
      float across=2.*(k==2 ? localPoint.z : localPoint.x);
      float edge=glow(across-.76,40.)+.32*glow(across+.8,80.);
      float wave=sin(dot(surfacePoint,vec3(5.,3.,2.))-time*7.);
      float thread=glow(across-.14*wave,95.);
      a*=(1.-smoothstep(.4493,1.,u))*(.49+.48*edge+.22*thread);
      c=c*(.81+.16*wave)+sqrt(c)*(.98*edge+.47*thread);
    }else{
      float flow=energyFlow(coord);
      c=emissiveGradient(c,coord.y)*(.73+.57*flow);
      if(k==5)c+=sqrt(c)*.32;
      if(k==4){
        float shaft=glow(sin(coord.x*37.6991+time*.6+coord.y*.37),14.);
        a*=(.44+.36*rim+.51*shaft)*smoothstep(0.,.14,coord.y)*smoothstep(0.,.22,1.-coord.y);
        c+=sqrt(c)*shaft*.8;
      }
      if(k==6)a*=.58+.42*flow;
    }
  #endif
  if(a<.002)discard;
  if(k!=15 && dot(flashTint,flashTint)>0.){
    float dist2=dot(toFlash,toFlash);
    vec3 dir=toFlash*inversesqrt(max(dist2,.0001));
    vec3 n=normalize(norm);
    float diffuse=max(dot(n,dir),0.);
    float spec=pow(max(reflect(-dir,n).z,0.),18.);
    vec3 bounce=(.18+.82*diffuse)*(.28+sqrt(max(c,vec3(0.))));
    c+=flashTint*(bounce+spec*1.35)/(1.+1.6*dist2);
  }
  gl_FragColor=vec4(c,clamp(a,0.,1.));
  #include <colorspace_fragment>
}
`;

/** Creates and caches the lab shader variants, which share one set of uniforms. */
export class LabMaterials {
	private cache = new Map<string, ShaderMaterial>();
	/** Shared shader uniforms. `LabRenderer` updates the clock in seconds and the viewport size in pixels. */
	readonly uniforms;
	/**
	 * @param target Surface pass whose color and depth textures the overlay samples.
	 * @param depthRange Camera far minus near distance in world units.
	 */
	constructor(target: WebGLRenderTarget, depthRange: number) {
		this.uniforms = {
			time: { value: 0 },
			depthRange: { value: depthRange },
			viewportSize: { value: new Vector2() },
			depthMap: { value: target.depthTexture },
			sceneMap: { value: target.texture },
		};
	}
	/** Return the cached material for a geometry ID and primitive ID. Do not dispose it directly. */
	get(shape: number, kind: number) {
		const sprite = shape === 0;
		const refract = kind === 16;
		const solid = !sprite && [1, 9, 11, 14].includes(kind);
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
	/** Dispose every cached material. */
	dispose() {
		for (const material of this.cache.values()) material.dispose();
		this.cache.clear();
	}
}
