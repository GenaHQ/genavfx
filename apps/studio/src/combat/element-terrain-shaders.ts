const common = `
uniform float age, facing, armed;
uniform int kind;
varying vec2 deck;
float hash(vec2 p){
 vec3 h=fract(p.xyx*vec3(.1031,.0973,.1099));
 h+=dot(h,h.yzx+33.3);
 return fract((h.x+h.y)*h.z);
}
float life(){ return 1.-smoothstep(4.1,4.5,age); }
`;

export const surfaceVertex = `
varying vec2 deck,local;
void main(){
 local=position.xz;
 deck=(modelMatrix*vec4(position,1.)).xz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

export const surfaceFragment = `${common}
uniform vec3 feet[2], boundary;
varying vec2 local;

float noise2d(vec2 p){
 vec2 i=floor(p), u=fract(p);
 u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
            mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
// Nearest two grain distances give a continuous fault network.
float fracture(vec2 p){
 vec2 d=vec2(8.);
 for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
  vec2 cell=vec2(i,j), k=floor(p)+cell;
  float f=length(cell+.15+.7*vec2(hash(k),hash(k+17.))-fract(p));
  d=vec2(min(f,d.x),min(d.y,max(d.x,f)));
 }
 return d.y-d.x;
}
float wave(float r,float t){
 float phase=fract(t);
 return exp(-70.*abs(r-phase))*(1.-phase);
}
void main(){
 float r=length(local);
 if(length(deck)>4.81 || r>1.62) discard;
 vec2 p=local*vec2(facing,1.);
 float a=atan(p.y,p.x+.00001);
 float grain=noise2d(deck*26.);
 float n=noise2d(deck*4.)-.5+.29*(grain-.5);
 float d=r+.37*n;
 float radius=1.51*smoothstep(-.12,kind==1?.95:.37,age);
 float opacity=1.-smoothstep(radius-.16,radius,d);
 vec3 color=vec3(.01);
 if(kind==0){
  // Embers survive in the rough lip after the initial flash.
  float heat=exp(-10.*abs(d-radius*.79))*smoothstep(.24,.72,grain);
  heat+=.45*exp(-2.*r-4.*age)+.3*smoothstep(.76,.95,grain);
  color+=vec3(2.,.24,.012)*heat*exp(-.63*age);
 }else if(kind==2 || kind==8 || kind==12){
  float foam=exp(-52.*abs(d-radius+.074));
  float crest=wave(r*.65,age*.95)+.44*wave(r*.65,age*.95+.14);
  for(int i=0;i<2;i++){
   float touch=(1.-smoothstep(.04,.2,feet[i].y))*(1.-smoothstep(1.47,1.55,length(deck-local-feet[i].xz)));
   crest+=touch*wave(length(deck-feet[i].xz)*1.37,age*1.8+.47*float(i));
  }
  float glint=pow(noise2d(deck*vec2(6.,28.)+age),6.);
  color=vec3(.003,.09,.21)+vec3(.32,.87,1.)*(crest+.65*foam+.77*glint);
  if(kind==8){
   float arc=fracture(deck*3.2+floor(age*9.));
   color+=vec3(.52,.74,1.8)*exp(-25.*arc);
  }
  opacity*=kind==12?.72*exp(-1.2*age):.78;
 }else if(kind==4){
  float gust=sin(9.*p.x-12.*age+2.*n);
  color=vec3(.02,.19,.089)*(.72+.34*gust+grain);
  opacity*=.55;
 }else if(kind==6 || kind==7 || kind==10){
  float orbit=r+.028*sin(8.*a+age*4.)+.025*n;
  vec3 hue=kind==6?vec3(.49,.1,1.):vec3(1.35,.67,.17);
  if(kind==10) hue=mix(vec3(.52,.05,1.),hue,.5+.5*cos(a-age*2.));
  color=vec3(.012,.002,.04)+hue*(1.7*exp(-42.*abs(orbit-.91*radius))+.44*exp(-8.*abs(orbit-.82*radius)));
  if(kind==7) color+=hue*pow(abs(cos(a*6.)),18.)*(1.-r*.61);
 }else{
  bool cold=kind==1 || kind==9;
  float seam=fracture(p*3.4+.13*n);
  if(cold){
   float branches=pow(abs(cos(3.*a+1.2*n)),14.);
   color=vec3(.033,.23,.39)+vec3(.47,.89,1.)*(.32*grain+.27*branches+exp(-15.*seam)+exp(-13.*abs(d-radius+.12)));
   opacity*=.83;
  }else{
   float trunk=abs(p.y-.48*n);
   float reach=1.-smoothstep(1.25,1.55,p.x);
   float spread=1.-smoothstep(.36,.87,abs(p.y)+.36*n);
   float split=min(seam,trunk*2.);
   float cut=exp(-12.*split);
   float path=smoothstep(-.48,.15,p.x)*reach*spread*smoothstep(p.x-.18,p.x+.17,age*6.);
   opacity=max(opacity,path)*(.42+.58*smoothstep(.0,.64,cut));
   color=vec3(.13,.082,.06)*(1.-cut);
   vec3 hot=kind==3?vec3(.38,.53,1.7):vec3(1.8,.34,.021);
   float heat=kind==11?.74+.23*sin(13.*n+age*4.):exp(-2.*age);
   color+=hot*heat*cut*(.68+grain);
  }
 }
 // The reaction radius remains readable while the interior spreads or cools.
 float edge=abs(r-1.55);
 float rim=exp(-26.*edge)*(.69+.31*grain);
 float fill=(1.-smoothstep(1.49,1.56,r));
 float cover=opacity*fill*life();
 float alpha=max(cover,armed*(.12*fill+.84*rim));
 color=mix(boundary,color,cover/max(.001,alpha))+boundary*rim*armed;
 gl_FragColor=vec4(color,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

export const reliefVertex = `${common}
varying vec3 tint;
void main(){
 float id=float(gl_InstanceID);
 vec2 seed=vec2(id,0.7);
 float size=hash(seed), a=id*2.39996;
 float r=.34+.83*sqrt(hash(seed+13.));
 vec2 base=vec2(cos(a),sin(a))*r;
 vec3 v=position;
 bool ice=kind==1 || kind==9;
 if(kind==4){
  float gust=.56+.38*sin(7.*base.x-11.*age+2.*base.y);
  float h=v.y/.23;
  v.x+=h*h*.31*gust;
  v.y*=1.-.51*gust;
  tint=mix(vec3(.01,.093,.043),vec3(.27,.89,.46),h)*(.48+.64*size);
 }else{
  if(!ice && mod(id,3.)==0.) base=vec2(.71+.62*size,.44*hash(seed+8.)-.22);
  v.y*=ice?2.1:1.33;
 if(kind==1 && mod(id,4.)==0.){
    base*=.55;
    v.y*=2.6;
    v.y+=.18;
 }
  v.xz+=v.y*base*.41;
  float shade=.59+.4*dot(normal,normalize(vec3(-.3,1.,.42)));
  tint=ice?vec3(.22,.72,1.14)*shade:mix(vec3(.09,.064,.05),vec3(.37,.28,.21),size)*shade;
  if(kind==11) tint+=vec3(.96,.14,.013)*max(0.,1.-normal.y)*.45;
 }
 float grow=smoothstep(0.,.19,age-length(base)*(ice?.54:.13));
 v*=grow*life()*(.32+.94*size);
 v.xz+=base;
 if(kind==5 || kind==11){
   float flight=clamp((age-.1-.12*size)/.59,0.,1.);
   v.y+=grow*4.*flight*(1.-flight)*(.19+.84*size);
 }
 v.x*=facing;
 v.z*=facing;
 deck=(modelMatrix*vec4(v,1.)).xz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
}`;

export const reliefFragment = `
varying vec2 deck;
varying vec3 tint;
void main(){
 if(length(deck)>4.81) discard;
 gl_FragColor=vec4(tint,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
