// Signed gradient noise. Rotation between octaves avoids aligned ridges.
/** GLSL noise, masking and surface color functions for the lab fragment shader. Expects its uniforms and varyings. */
export const fields = `
vec2 hash2(vec2 v) {
  vec3 h=fract(v.xyx*vec3(.1031,.11369,.13787));
  h+=dot(h,h.yzx+19.19);
  return fract((h.xx+h.yz)*h.zy);
}
float gradientNoise(vec2 p){
  vec2 i=floor(p), f=fract(p), w=f*f*(3.-2.*f);
  vec2 x=vec2(1,0), y=x.yx;
  return mix(mix(dot(hash2(i)*2.-1.,f),dot(hash2(i+x)*2.-1.,f-x),w.x),
             mix(dot(hash2(i+y)*2.-1.,f-y),dot(hash2(i+1.)*2.-1.,f-1.),w.x),w.y);
}
float fbm(vec2 p){
  float a=.84, sum=0.;
  for(int i=0;i<5;i++){
    if(float(i)>detail+1.)break;
    sum+=a*gradientNoise(p);
    p=mat2(1.64,-1.22,1.22,1.64)*p+5.3;
    a*=.51;
  }
  return sum;
}
float voronoi(vec2 p){
  float a=4., b=4.;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
    vec2 d=vec2(i,j);
    float r=length(d+hash2(floor(p)+d)-fract(p));
    b=min(b,max(a,r));
    a=min(a,r);
  }
  return b-a;
}
vec2 curlNoise(vec2 p){
  vec2 d=vec2(.025,0.);
  return 20.*vec2(gradientNoise(p+d.yx)-gradientNoise(p-d.yx),
                 gradientNoise(p-d)-gradientNoise(p+d));
}
float fresnel(vec3 n){return pow(1.-abs(normalize(n).z),2.);}
vec2 scrollUV(vec2 p,vec2 speed){return p+time*speed;}
vec2 distortUV(vec2 p,float strength){return p+strength*curlNoise(scrollUV(p,vec2(.1,-.4)));}
float radialMask(float r,float inner){return 1.-smoothstep(inner,1.,r);}
float dissolve(float noiseValue,float threshold){return smoothstep(threshold,threshold+.045,noiseValue);}
float glow(float d,float falloff){return exp(-d*d*falloff);}
float depthFade(float sceneZ,float fragZ,float width){return smoothstep(0.,width,(sceneZ-fragZ)*depthRange);}
float softParticle(vec2 screen,float width){return depthFade(texture2D(depthMap,screen).x,gl_FragCoord.z,width);}
float energyFlow(vec2 p){return .5+.5*sin(p.y*20.-time*8.+fbm(p*4.)*7.);}
float flameTurbulence(vec2 p){
  vec2 q=scrollUV(p*vec2(2.6,1.6),vec2(.14,-2.3));
  q.x+=.45*sin(q.y*1.7+time)+.24*curlNoise(q*.55).x;
  return fbm(q);
}
// Dark tints retain a dense core. Brighter surfaces expose moving plasma filaments.
vec3 plasma(vec3 base,vec2 q,float n,float rim){
  float energy=smoothstep(.12,.65,max(base.r,max(base.g,base.b)));
  float fissure=glow(n+.12*gradientNoise(q*17.)-.08,760.);
  float limb=glow(rim-.48,55.);
  vec3 body=base*(.15+energy*(.66+1.12*n))*max(.05,.53+n*1.4);
  vec3 corona=sqrt(base)*(rim*2.4+limb*.85+energy*fissure*.76);
  return max(body,vec3(0.))+corona+base*glow(n+.06,27.)*.3*energy;
}
vec4 crystal(vec3 base,vec3 point,vec3 normalView,float rim){
  vec3 face=abs(point);
  float edge=min(face.x,min(face.y,face.z));
  float bevel=1.-smoothstep(.006,.019+fwidth(edge),edge);
  vec2 q=point.xy+vec2(.35,-.43)*point.z;
  float veins=glow(voronoi(q*vec2(3.,5.)),780.);
  float cut=fract(q.y*2.6+q.x*.8);
  float facet=dot(normalView,normalize(vec3(-.55,.72,.4)));
  float glint=pow(max(0.,facet),12.);
  float reflectance=.28+.48*rim+.35*facet+.25*cut;
  vec3 col=base*max(.08,reflectance)+sqrt(base)*(.26*veins+.65*bevel+.56*rim);
  return vec4(col+glint*.72+.13*bevel,.66+.32*bevel+.25*rim+.12*cut);
}
vec3 emissiveGradient(vec3 tint,float height){
  float pulse=.5+.5*cos(4.*height-time*3.);
  return tint*(.48+.7*pulse)+sqrt(tint)*.28*pulse;
}
`;

/** GLSL line and seal functions for decals and magic circles. Must follow `fields`. */
export const circles = `
float stroke(float d,float w){return 1.-smoothstep(w,w+max(fwidth(d),.001),abs(d));}
float seal(vec2 p,float r,bool magic){
  float a=atan(p.y,p.x+.00001);
  float ticks=stroke(sin(a*(16.+8.*detail)),.08)*stroke(r-.825,.038);
  float rim=stroke(r-.88,.007)+stroke(r-.76,.003)+stroke(r-.94,.002)+ticks;
  float b=mod(a+.523599,1.047198)-.523599;
  vec2 q=r*vec2(cos(b),sin(b));
  float star=stroke(abs(q.y)+abs(q.x-.39)*.48-.15,.005);
  float petal=stroke(length(q-vec2(.34,0.))-.33,.004);
  vec2 jewel=q-vec2(.82,0.);
  float compass=stroke(abs(jewel.x)+abs(jewel.y)*1.6-.081,.007);
  float runes=stroke(abs(fract(a*9.549297)-.5)*.051+abs(r-.91)-.018,.003);
  float tracer=glow(sin(3.*a-time*1.8),33.)*glow(r-.88,380.);
  rim+=compass+.72*tracer;
  if(detail>0.)rim+=.64*runes;
  float ice=stroke(q.y,.008)+stroke(abs(q.y)-abs(q.x-.42),.006)*step(.42,q.x);
  ice+=stroke(abs(q.y)-abs(q.x-.54),.005)*step(.54,q.x);
  float inset=magic ? petal+star+stroke(r-.18,.009) : ice+stroke(q.x-.35,.005);
  return (.17*glow(r-.8,44.)+.9*rim+inset*step(r,.74))*radialMask(r,.96);
}
`;
