// Signed gradient noise. Rotation between octaves avoids aligned ridges.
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
  return fbm(scrollUV(distortUV(p*vec2(3.,1.7),.23),vec2(.14,-2.3)));
}
vec3 emissiveGradient(vec3 tint,float height){
  float pulse=.5+.5*cos(4.*height-time*3.);
  return tint*(.48+.7*pulse)+sqrt(tint)*.28*pulse;
}
`;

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
  float ice=stroke(q.y,.008)+stroke(abs(q.y)-abs(q.x-.42),.006)*step(.42,q.x);
  float inset=magic ? petal+star+stroke(r-.18,.009) : ice+stroke(q.x-.35,.005);
  return (.17*glow(r-.8,44.)+.9*rim+inset*step(r,.74))*radialMask(r,.96);
}
`;
