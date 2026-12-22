// All positions are local to the contact point. t is normalized hit age.
export const vertex = `
uniform float t;
uniform vec3 destination;
varying vec2 p;
varying float seed;
varying vec3 facet;
float hash(float x){return fract(sin(x*42.19+1.64)*4375.57);}
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 float i=float(gl_InstanceID);
 seed=hash(i);
 p=position.xy;
 facet=vec3(0.);
 vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
`;

export const fragment = `
uniform float t;
varying vec2 p;
varying float seed;
varying vec3 facet;
float vaporNoise(vec2 v){
 vec2 f=fract(v);
 f=f*f*(3.-2.*f);
 float x=dot(floor(v),vec2(1.,53.));
 vec4 h=fract(sin(x+vec4(0.,1.,53.,54.))*4375.57);
 return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
void main(){
 float fade=1.-smoothstep(.36,1.,t);
`;

export const steam = {
	shape: `
 float a=i*2.4+t;
 float r=(.18+seed)*sqrt(t)*1.8;
 vec3 drift=vec3(cos(a)*r,(hash(i+8.)-.36)*r+1.85*t,sin(a)*r);
 eye.xyz+=mat3(modelViewMatrix)*drift;
 eye.xy+=spin(i+t)*p*(.36+1.21*sqrt(t));
 `,
	shade: `
 vec2 q=p*3.+seed*23.-vec2(t,3.*t);
 float billow=vaporNoise(q)+.5*vaporNoise(q*2.7)+.23*vaporNoise(q*6.1);
 float d=length(p)-.29*billow;
 float mist=1.-smoothstep(.12,.52,d);
 vec3 c=mix(vec3(.33,.5,.64),vec3(1.),smoothstep(.18,1.25,billow+.2*p.y));
 gl_FragColor=vec4(c,mist*fade*(.36-.18*t));
 `,
};

export const tornado = {
	shape: `
 float h=uv.x;
 float rise=smoothstep(0.,.23,t);
 float y=h*(1.45+2.1*rise);
 float a=i*1.257+9.*h-t*21.+.22*sin(h*12.+t*32.);
 float r=(.23+.63*h*h+.16*seed+.07*sin(h*17.+i+t*21.))*(.7+.5*rise);
 vec3 v=vec3(cos(a)*r,y+p.y*(.11+.21*h),sin(a)*r);
 v.x+=.21*sin(y*1.6+t*8.)*h;
 eye.xyz+=mat3(modelViewMatrix)*v;
 `,
	shade: `
 vec2 q=vec2(p.x*9.-t*24.,p.y*1.5+seed*14.);
 float fire=vaporNoise(q)+.44*vaporNoise(q*3.);
 float d=abs(p.y+.4*fire-.3);
 float w=(1.-smoothstep(.5,1.,p.x))*smoothstep(-1.,-.74,p.x);
 float heat=(1.-smoothstep(.0,1.,d))*fire*w;
 vec3 c=mix(vec3(1.,.13,.012),vec3(1.,.94,.45),smoothstep(.5,.95,heat));
 gl_FragColor=vec4(c,fade*heat);
 `,
};

export const eclipse = {
	shape: `
 eye.xy+=p*(.52+1.2*smoothstep(0.,.21,t))*(1.-.72*smoothstep(.62,1.,t));
 eye.z+=.41;
 `,
	shade: `
 float r=length(p);
 float a=atan(p.y,p.x)+t*5.;
 vec2 axis=vec2(cos(a),sin(a));
 float flare=vaporNoise(axis*8.+r*5.-t*8.)+.38*vaporNoise(axis*27.+r*9.);
 float d=r-.43;
 float rim=exp(-abs(d)*68.);
 float corona=exp(-abs(d)*(16.-9.*flare));
 float glint=pow(max(0.,cos(a*2.)),12.);
 vec3 c=mix(vec3(.56,.22,1.),vec3(1.,.65,.24),glint);
 float core=1.-smoothstep(-.01,.0,d);
 vec3 halo=c*(.5+flare*.7)+rim;
 gl_FragColor=vec4(mix(halo,vec3(.04,.015,.09)+c*rim,core),
    fade*min(1.,core+corona+rim));
 `,
};

export const chain = {
	shape: `
 float h=uv.x;
 float k=i*37.+floor(t*18.)*137.;
 vec3 tip=destination;
 if(length(tip)<.05) tip=vec3(cos(i*2.4),sin(i*2.4),sin(i*3.8))*1.23;
 vec3 jag=vec3(hash(k+h),hash(k+2.+h),hash(k+4.+h))-.5;
 vec3 path=h*tip+sin(h*3.14159)*(jag*.47+vec3(0.,.5*cos(i*3.),.27*sin(i)));
 vec3 dir=mat3(modelViewMatrix)*tip;
 vec2 across=length(dir.xy)>.001?normalize(vec2(-dir.y,dir.x)):vec2(1.,0.);
 eye.xyz+=mat3(modelViewMatrix)*path;
 eye.xy+=across*p.y*(.085+.075*seed);
 `,
	shade: `
 float d=abs(p.y);
 float core=1.-smoothstep(.06,.13+fwidth(d)*.5,d);
 float pulse=.74+.26*cos(t*66.+seed*4.);
 gl_FragColor=vec4(vec3(.24,.55,1.)+core,fade*pulse*(core+.84*exp(-4.*d)));
 `,
};

export const debris = {
	shape: `
 float a=2.4*i;
 float u=min(1.,t*(1.+.6*hash(i+31.)));
 float r=.18+u*(1.3+2.3*seed);
 float height=hash(i+18.);
 #ifdef MAGMA
  vec3 size=vec3(.14,.19,.14);
  float y=u*(6.4+height*7.-14.*u);
 #else
  vec3 size=vec3(.068,.34,.097);
  float y=u*(height*10.-2.-8.*u);
 #endif
 mat2 roll=spin(a+u*8.);
 mat2 yaw=spin(i-u*5.);
 vec3 v=position*size*(.28+.92*height)*(1.-u*u);
 v.xy=roll*v.xy;
 v.xz=yaw*v.xz;
 facet=normal;
 facet.xy=roll*facet.xy;
 facet.xz=yaw*facet.xz;
 facet=normalMatrix*facet;
 eye.xyz+=mat3(modelViewMatrix)*(v+vec3(r*cos(a),y,r*sin(a)));
 `,
	shade: `
 float shine=abs(dot(normalize(facet),vec3(.48,.79,.38)));
 #ifdef MAGMA
  float lava=smoothstep(.45,.85,shine+.2*seed-.29*t);
  vec3 c=mix(vec3(.23,.056,.026),vec3(1.,.24,.013)+vec3(0.,.56,.15)*pow(shine,8.),lava);
 #else
  vec3 c=mix(vec3(.055,.39,.82),vec3(.77,1.,1.),shine)+pow(shine,10.);
 #endif
 gl_FragColor=vec4(c,fade);
 `,
};

export const smoke = {
	shape: `
 float a=i*2.4+t*1.8;
 float r=(.22+seed)*.85;
 vec3 drift=vec3(cos(a)*r,.18+1.85*t*(seed+.4),sin(a)*r);
 eye.xyz+=mat3(modelViewMatrix)*drift;
 eye.xy+=spin(i+t)*p*(.23+.81*sqrt(t));
 `,
	shade: `
 vec2 q=p*3.+seed*23.-vec2(t,5.*t);
 float billow=vaporNoise(q)+.43*vaporNoise(q*2.9);
 float mist=1.-smoothstep(.08,.48,length(p)-.21*billow);
 vec3 c=mix(vec3(.14,.16,.19),vec3(1.,.31,.043),exp(-6.*t)*billow);
 gl_FragColor=vec4(c,mist*fade*.24);
 `,
};
