// Fragment bodies for `summonStage().mark`. `p` runs from -1 to 1 across the quad.

/** Summoning circle: eight trigrams round a lotus and the two fish of yin and yang. */
export const bagua = `
 float r=length(p);if(r>1.)discard;
 vec2 q=turn(clock*.11)*p;
 float a=atan(q.y,q.x);
 float k=floor(a/.785398+.5),la=a-k*.785398;
 vec2 l=r*vec2(cos(la),sin(la));
 float line=stroke(r-.965,.007)+.7*stroke(r-.925,.003)+.8*stroke(r-.665,.004)+stroke(r-.365,.006);
 line+=.8*stroke(abs(fract(a*11.4592)-.5)-.5,.05)*smoothstep(.93,.935,r)*(1.-smoothstep(.955,.96,r));
 for(int j=0;j<3;j++){
  float broken=mod(floor(mod(k+8.,8.)/exp2(float(j))),2.);
  float bar=stroke(l.x-.725-.066*float(j),.017)*step(abs(l.y),.145)*(1.-broken*step(abs(l.y),.024));
  line+=1.2*bar;
 }
 float b=atan(p.y,p.x)-clock*.19;
 for(int j=0;j<2;j++){
  float e=abs(sin(b*4.+float(j)*1.5708));
  float edge=.41+.21*pow(e,.72)*(1.-.22*float(j));
  line+=(.95-.3*float(j))*stroke(r-edge,.0055)+.28*smoothstep(edge,edge-.16,r)*step(.37,r)*step(r,edge);
 }
 vec2 y=turn(-clock*.34)*p/.345;
 float m=length(y),up=length(y-vec2(0.,.5)),down=length(y+vec2(0.,.5)),soft=1.2*fwidth(m)+.004;
 float fish=smoothstep(-soft,soft,y.x);
 fish=mix(fish,0.,smoothstep(.5+soft,.5-soft,up));
 fish=mix(fish,1.,smoothstep(.5+soft,.5-soft,down));
 fish=mix(fish,1.,smoothstep(.15+soft,.15-soft,up));
 fish=mix(fish,0.,smoothstep(.15+soft,.15-soft,down));
 line+=(.16+.62*fish)*smoothstep(1.+soft,1.-soft,m);
 float haze=.3*exp(-abs(r-.8)*7.)+.2*exp(-r*2.2);
 float open=1.-smoothstep(age*1.3-.12,age*1.3,r);
 emit(tint*(line+haze)+.42*line*line,open);
`;

/** Claw marks that burn from the first to the last touch. `age` drives the stroke, then the cooling. */
export const claws = `
 float show=smoothstep(0.,.16,age),cool=smoothstep(.16,1.,age);
 float glow=0.,core=0.;
 for(int i=0;i<4;i++){
  float k=float(i)-1.5;
  float len=.86-.13*abs(k);
  vec2 q=vec2(p.x+.1*k,p.y-.25*k-.17*(1.-p.x*p.x)*.9);
  float u=(q.x+len)/(2.*len);
  float body=smoothstep(0.,.12,u)*smoothstep(1.,.55,u)*step(u,show*1.02);
  float w=(.038*body+.003)*(1.-.45*cool);
  float ragged=q.y+.012*(noise3(vec3(q.x*21.,k,2.))-.5);
  float d=abs(ragged)-w*.5;
  core+=body*(1.-smoothstep(0.,.011,d));
  glow+=body*exp(-max(0.,d)*30.);
 }
 vec3 c=tint*(glow*.8+core*.5)+core*(1.-cool)*vec3(.95);
 emit(c,1.-cool*cool);
`;

/** Open cracks that glow from below and then cool. */
export const fissure = `
 float r=length(p);if(r>1.)discard;
 vec2 q=p*4.2;q+=.35*vec2(noise3(vec3(q*1.4,1.)),noise3(vec3(q*1.4,8.)))-.17;
 vec2 cell=floor(q),f=fract(q);
 float a=8.,b=8.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  vec2 o=vec2(x,y);
  vec2 s=o+vec2(hash1(vec3(cell+o,1.)),hash1(vec3(cell+o,5.)))-f;
  float d=dot(s,s);
  if(d<a){b=a;a=d;}else b=min(b,d);
 }
 float edge=sqrt(b)-sqrt(a);
 float spread=smoothstep(0.,.2,age);
 float reach=1.-smoothstep(spread*.7,spread+.001,r+.22*(noise3(vec3(p*5.,3.))-.5));
 float width=.1*(1.-r*.75);
 float crack=smoothstep(width,0.,edge)*reach;
 float halo=exp(-edge*6.)*reach*.5;
 float cool=1.-smoothstep(.25,1.,age);
 emit((tint*(crack*1.6+halo)+crack*crack*.55*cool)*(.25+.75*cool),1.-smoothstep(.7,1.,age));
`;

/** Hexagonal plates lifted by a ring that runs outwards with `age`. */
export const tortoiseWave = `
 float r=length(p);if(r>1.)discard;
 vec2 g=p*9.,s=vec2(1.,1.7320508);
 vec4 h=floor(vec4(g,g-vec2(.5,1.))/s.xyxy)+.5;
 vec4 d=vec4(g-h.xy*s,g-(h.zw+.5)*s);
 vec4 c=dot(d.xy,d.xy)<dot(d.zw,d.zw)?vec4(d.xy,h.xy):vec4(d.zw,h.zw+9.);
 vec2 k=abs(c.xy);
 float hex=.5-max(k.x*.5+k.y*.8660254,k.x);
 float at=1.-(1.-age)*(1.-age);
 float ring=exp(-abs(r-at)*9.)*step(r,at+.08)+.28*smoothstep(at-.5,at,r)*step(r,at);
 float pulse=hash1(vec3(c.zw,2.));
 float line=smoothstep(.045,.012,hex);
 float inner=smoothstep(.02,0.,abs(hex-.16));
 vec3 light=tint*(line*1.3+inner*.6+.22+pulse*.35)*ring+line*ring*ring*.55;
 light+=(tint+.35)*stroke(r-at,.011)*(1.-age);
 emit(light,1.-age*age);
`;

/** Print of a right hand pressed into the ground, with the wheel of the law in the palm. */
export const palmPrint = `
 float d=9.;
 #define LIMB(a,b,w) {vec2 e=b-a;float h=clamp(dot(p-a,e)/dot(e,e),0.,1.);d=min(d,length(p-a-e*h)-w*(1.-.14*h));}
 LIMB(vec2(.0,-.3),vec2(.0,-.02),.31)
 LIMB(vec2(-.2,-.5),vec2(.14,-.5),.17)
 LIMB(vec2(-.23,.1),vec2(-.33,.62),.098)
 LIMB(vec2(-.055,.16),vec2(-.085,.76),.103)
 LIMB(vec2(.125,.14),vec2(.165,.68),.098)
 LIMB(vec2(.275,.03),vec2(.39,.46),.083)
 LIMB(vec2(-.27,-.33),vec2(-.62,.1),.1)
 float cool=smoothstep(.1,1.,age);
 float rim=exp(-abs(d)*46.),inside=smoothstep(.012,-.012,d);
 float halo=exp(-max(0.,d)*8.)*.55;
 vec2 q=(p-vec2(.0,-.19))/.215;q=turn(clock*.3)*q;
 float r=length(q),a=atan(q.y,q.x);
 float wheel=stroke(r-1.,.06)+stroke(r-.78,.025)+stroke(r-.2,.05);
 wheel+=stroke(r*sin(mod(a+.392699,.785398)-.392699),.045)*step(.2,r)*step(r,1.);
 float grain=.55+.7*noise3(vec3(p*9.,clock*.2));
 vec3 c=tint*(rim*1.5+halo+inside*(.42*grain+.95*wheel))+rim*.45+wheel*inside*.35;
 emit(c*(1.-.72*cool),1.-smoothstep(.6,1.,age));
`;

/** Glory behind a deity: long and short beams that turn against each other. */
export const glory = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 float wide=pow(.5+.5*sin(a*12.+clock*.35),5.);
 float fine=pow(.5+.5*sin(a*31.-clock*.6+2.*noise3(vec3(a*2.,clock*.3,1.))),3.);
 float beam=(.75*wide+.5*fine)*smoothstep(age*1.05,age*.3,r)*smoothstep(.1,.3,r);
 float disc=.55*exp(-r*4.6)+.5*exp(-abs(r-.42*age)*26.);
 emit(tint*(beam*.62+disc),(1.-smoothstep(.6,1.,r)));
`;
