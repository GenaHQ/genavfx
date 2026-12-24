// Fragment bodies for `summonStage().mark`. `p` runs from -1 to 1 across the quad.

/**
 * A black hole, for a quad that faces the camera and mixes instead of adding. Every pixel follows one ray
 * of light round the mass, so the far side of the disc rises over the shadow and stands under it.
 * The shadow takes a third of the quad. `age` is a number that makes holes differ.
 * A `kind` of 1 gives the disc the colours of all six worlds.
 */
export const blackHole = `
 float edge=length(p);if(edge>1.)discard;
 // The disc lies almost flat in the world, so it is seen from a little above.
 vec3 n=normalize((viewMatrix*vec4(.12*sin(age*9.),1.,0.,0.)).xyz+vec3(0.,0.,.1+.14*fract(age*3.7)));
 vec3 o=vec3(p*8.,9.),d=vec3(0.,0.,-1.),a=vec3(0.),b=a,c=a;
 float pull=1.5*dot(o.xy,o.xy),side=dot(o,n),near=99.,met=0.;
 bool fell=false;
 for(int i=0;i<48;i++){
  float l=length(o);
  near=min(near,l);
  if(l<1.02){fell=true;break;}
  if(l>13.&&dot(o,d)>0.)break;
  float dt=clamp(.17*l-.06,.06,1.5);
  d-=o*(pull*dt/(l*l*l*l*l));
  vec3 next=o+d*dt;
  float now=dot(next,n);
  if(side*now<0.){
   vec3 x=mix(o,next,side/(side-now));
   if(met<.5)a=x;else if(met<1.5)b=x;else if(met<2.5)c=x;
   met+=1.;
  }
  side=now;o=next;
 }
 vec3 light=vec3(0.),e1=normalize(cross(n,vec3(.31,.2,1.))),e2=cross(n,e1);
 float veil=0.;
 for(int i=0;i<3;i++){
  if(float(i)>=met)break;
  vec3 x=i==0?a:i==1?b:c;
  float far=length(x);
  if(far<2.1||far>6.6)continue;
  // The inside turns faster and draws the gas out into spirals.
  float turned=clock*2.6*pow(2.6/far,1.5)+age*5.;
  float s=sin(turned),k=cos(turned);
  vec2 w=mat2(k,-s,s,k)*vec2(dot(x,e1),dot(x,e2))/far;
  float gas=.62*noise3(vec3(far*2.9,w*2.4)+age*17.)+.38*noise3(vec3(far*7.5,w*5.)+age*31.);
  gas=smoothstep(.2,.72,gas)*smoothstep(2.1,2.7,far)*smoothstep(6.6,3.9,far);
  float hot=pow(2.7/far,1.25);
  // The half that comes towards the viewer is the brighter one.
  float coming=1.+.62*dot(cross(n,x)/far,vec3(0.,0.,1.));
  vec3 hue=tint;
  // The hole that swallowed all six carries their colours round with it.
  if(kind>.5){
   vec3 six[6]=vec3[6](vec3(1.,.8,.4),vec3(1.,.12,.24),vec3(.2,.6,1.),vec3(.42,.9,.2),vec3(.6,.28,1.),vec3(1.,.36,.05));
   float h=fract(atan(w.y,w.x)/6.2832+.07*far)*6.;int k6=int(h);
   hue=mix(six[k6],six[(k6+1)%6],smoothstep(.55,1.,fract(h)));
  }
  vec3 fire=mix(hue*1.1,vec3(1.5,1.4,1.25),min(1.,hot*hot*.55));
  light+=(1.-veil)*fire*gas*hot*coming*1.8;
  veil+=(1.-veil)*gas*.72;
 }
 if(fell)veil=1.;
 else{
  // Rays that almost fell draw a thin ring. The others show a sky that is bent out of place.
  light+=(1.-veil)*(tint*.7+.5)*exp(-abs(near-1.62)*7.);
  vec3 to=normalize(d);
  float bent=smoothstep(.04,.75,1.+to.z);
  float cloudy=fbm(to*3.4+age*13.),star=pow(noise3(to*31.+age*7.),14.)*9.;
  light+=(1.-veil)*bent*(tint*.55*smoothstep(.3,.8,cloudy)+star);
  veil=max(veil,.8*bent);
 }
 float alpha=clamp(max(veil,max(light.r,max(light.g,light.b))),0.,1.);
 emit(light/max(alpha,.02),alpha*smoothstep(1.,.78,edge));
`;

/** Six circles on a hexagram. They light up one after the other with `age`. */
export const sixfold = `
 float r=length(p);if(r>1.)discard;
 vec2 q=turn(clock*.13)*p;
 float a=atan(q.y,q.x);
 float line=stroke(r-.97,.006)+.6*stroke(r-.935,.003)+.7*stroke(r-.36,.004);
 // Signs run between the two outer rings.
 vec2 g=vec2(a*9.549,(r-.952)*60.);vec2 c=vec2(floor(g.x),0.);
 float sect=floor(a/1.0471976+.5),at=a-sect*1.0471976;
 vec2 l=r*vec2(cos(at),sin(at));
 float k=mod(sect+6.,6.),lit=smoothstep(k*.13,k*.13+.2,age);
 // The two triangles of the hexagram.
 for(int i=0;i<2;i++){
  float b=mod(a+float(i)*1.0471976,2.0943951)-1.0471976;
  line+=.75*stroke(r*cos(b)-.33,.0045)*step(r,.68);
 }
 vec2 o=l-vec2(.7,0.);float m=length(o),t=atan(o.y,o.x)+clock*.5;
 line+=lit*(stroke(m-.2,.007)+.6*stroke(m-.172,.003));
 float spiral=pow(.5+.5*cos(t*3.+m*42.),4.)*smoothstep(.17,.05,m);
 line+=lit*(.8*spiral+.9*stroke(m-.045,.012));
 line+=.8*stroke(abs(fract(a*7.6394)-.5)-.5,.07)*smoothstep(.86,.865,r)*(1.-smoothstep(.915,.92,r));
 float haze=.32*exp(-abs(r-.7)*6.)+.28*exp(-m*9.)*lit;
 float open=1.-smoothstep(age*1.4-.14,age*1.4,r);
 emit(tint*(line+haze)+.4*line*line,open);
`;

/** Ground torn round in six arms, one in the colour of each world. `age` opens it, then it cools. */
export const maelstrom = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x)+3.2*log(r+.06)-clock*.4;
 float arm=floor(a/1.0471976+.5),at=a-arm*1.0471976;
 float k=mod(arm+6.,6.);
 vec3 c=k<.5?vec3(1.,.82,.45):k<1.5?vec3(1.,.14,.26):k<2.5?vec3(.25,.65,1.):k<3.5?vec3(.5,.9,.22):k<4.5?vec3(.6,.32,1.):vec3(1.,.38,.06);
 float torn=noise3(vec3(p*7.,1.))-.5,grit=noise3(vec3(p*23.,4.));
 float reach=smoothstep(0.,.35,age)*1.05;
 float body=exp(-abs(at+.3*torn)*r*11.)*smoothstep(reach,reach-.3,r)*smoothstep(.03,.2,r);
 float core=smoothstep(.55,1.,body);
 float ring=exp(-abs(r-reach)*24.)*(1.-smoothstep(.2,.6,age));
 float cool=1.-smoothstep(.3,1.,age);
 emit(c*body*(1.1+.7*grit)+core*.7*cool+(c+.5)*ring,(.2+.8*cool)*(1.-smoothstep(.75,1.,age))*smoothstep(1.,.8,r));
`;

/** Space rings like a struck glass: thin shells run outwards and split the light at their edges. */
export const shockShell = `
 float r=length(p);if(r>1.)discard;
 float front=1.-(1.-age)*(1.-age);
 vec3 c=vec3(0.);
 for(int i=0;i<3;i++){
  float f=front*(1.-.21*float(i));
  vec3 off=vec3(-.012,0.,.013);
  vec3 d=(vec3(r-f)+off);
  c+=exp(-abs(d)*vec3(58.))*(1.-.28*float(i))+.045*exp(-max(vec3(0.),-d)*9.)*step(r,f);
 }
 float a=atan(p.y,p.x);
 c*=.72+.5*noise3(vec3(a*3.,r*4.,age*3.));
 emit(mix(c,c*tint*1.6,.55),(1.-age)*(1.-age)*smoothstep(1.,.92,r));
`;
