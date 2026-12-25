// Fragment bodies for `summonStage().mark` that belong to the dragon palms. `p` runs from -1 to 1.

/** Seal below the caster. The six lines in the middle are the bits of `kind`, from the bottom up. */
export const hexagram = `
 float r=length(p);if(r>1.)discard;
 vec2 q=turn(clock*.08)*p;
 float a=atan(q.y,q.x)/6.2831853+.5;
 float line=stroke(r-.972,.009)+.6*stroke(r-.935,.003)+.7*stroke(r-.7,.003)+stroke(r-.672,.008);
 // Thirty-two of the hexagrams stand round the rim, each in its own field.
 float n=floor(a*32.),x=(fract(a*32.)-.5)*r*.19635;
 for(int j=0;j<6;j++){
  float whole=mod(floor(mod(n*37.+11.,64.)/exp2(float(j))),2.);
  line+=.8*stroke(r-.727-.036*float(j),.0075)*step(abs(x),.056)*(1.-(1.-whole)*step(abs(x),.013));
 }
 line+=.35*stroke(abs(fract(a*32.)-.5)-.5,.012)*step(.7,r)*step(r,.935);
 // A dragon of light chases its tail round the inner ring.
 float b=fract(atan(p.y,p.x)/6.2831853-clock*.07);
 float body=.028*smoothstep(0.,.18,b)*smoothstep(1.,.96,b);
 float snake=abs(r-.575-.03*sin(b*50.))-body;
 line+=.95*smoothstep(.012,-.006,snake)*(.45+.55*step(.5,fract(b*70.)))+.4*exp(-max(0.,snake)*42.)*body*30.;
 for(int j=0;j<6;j++){
  float whole=mod(floor(kind/exp2(float(j))),2.);
  vec2 d=vec2(abs(p.x),abs(p.y+.3-.12*float(j)));
  float bar=(1.-smoothstep(.036,.043,d.y))*(1.-smoothstep(.385,.395,d.x))*(1.-(1.-whole)*(1.-smoothstep(.055,.065,d.x)));
  line+=1.25*bar+.35*exp(-max(d.x-.39,0.)*20.-max(d.y-.04,0.)*26.)*step(length(p),.5);
 }
 float haze=.26*exp(-abs(r-.82)*8.)+.2*exp(-r*2.4);
 float open=1.-smoothstep(age*1.3-.12,age*1.3,r);
 emit(tint*(line+haze)+.38*line*line,open);
`;

/** Water that turns into a hole. */
export const whirlpool = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 float turnIn=log(r+.04)*8.+clock*4.6;
 float arm=.5+.5*sin(a*4.+turnIn),fine=.5+.5*sin(a*11.+turnIn*1.7+3.*noise3(vec3(p*5.,clock*.4)));
 float foam=noise3(vec3(p*13.,clock*.9))*smoothstep(.55,1.,arm);
 float wall=smoothstep(.12,.5,r)*smoothstep(1.,.78,r);
 vec3 c=tint*(.2+.85*pow(arm,2.)+.4*fine)*wall+vec3(.75,.92,1.)*(foam*.95+pow(arm,14.)*.5)*wall;
 c+=(tint+.25)*exp(-abs(r-.13)*26.)*.7+tint*exp(-abs(r-.9)*16.)*.6;
 emit(c,smoothstep(age*1.1,age*1.1-.2,r));
`;

/** A river between two banks. It fills along +x while `age` goes from 0 to 1. */
export const river = `
 float bank=.3+.05*sin(p.x*7.+1.)+.05*(noise3(vec3(p.x*9.,sign(p.y)*3.,clock*.5))-.5);
 float in_=1.-abs(p.y)/bank;if(in_<-.4)discard;
 vec2 q=vec2(p.x*5.-clock*3.6,p.y*9.);
 q+=.5*vec2(noise3(vec3(q*.7,clock)),noise3(vec3(q*.7+9.,clock)));
 float a=noise3(vec3(q,clock*.7)),b=noise3(vec3(q*2.3+4.,clock));
 float net=pow(1.-abs(a*2.-1.),6.)+.55*pow(1.-abs(b*2.-1.),6.);
 float shore=exp(-abs(in_-.05-.1*b)*9.);
 vec3 c=mix(tint*.16,tint*.75,a*b*2.)+(tint*.5+.5)*net*.75+vec3(.85,.97,1.)*shore*(.35+.8*b);
 float front=smoothstep(age*2.-1.,age*2.-1.12,p.x+.1*b)*smoothstep(-1.,-.86,p.x);
 emit(c,front*smoothstep(-.25,.12,in_)*.94);
`;

/** Rings of thunder that run outwards one after another over broken ground. */
export const thunderRings = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 float jag=.035*(noise3(vec3(cos(a)*6.,sin(a)*6.,clock*2.))-.5)+.02*(noise3(vec3(cos(a)*19.,sin(a)*19.,clock*5.))-.5);
 float light=0.;
 for(int i=0;i<5;i++){
  float own=clamp(age*1.35-.085*float(i),0.,1.);
  float at=1.-(1.-own)*(1.-own);
  float d=abs(r-at+jag*(1.+float(i)));
  light+=(exp(-d*46.)+.35*exp(-d*9.))*(1.-own)*(1.-.12*float(i))*step(.001,own);
 }
 float spoke=pow(noise3(vec3(cos(a)*9.,sin(a)*9.,2.)),4.)*exp(-r*1.6)*2.*(1.-age);
 emit(tint*(light+spoke)+light*light*.35,1.-age*age*age);
`;

/** The swath that a tail leaves. `age` runs from the first touch to the end of the turn. */
export const swath = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 float u=(a+2.75)/5.5,show=smoothstep(u-.02,u+.03,age*1.05);
 float ragged=.05*(noise3(vec3(a*9.,r*4.,1.))-.5);
 float band=smoothstep(.5,.66,r+ragged)*smoothstep(.98,.86,r+ragged);
 float lines=.45+.55*pow(noise3(vec3(a*3.,r*46.,3.)),1.6)*2.;
 float edge=exp(-abs(r+ragged-.9)*34.);
 float cool=mix(1.,.35,smoothstep(0.,.6,age-u));
 emit((tint*(band*lines*.75+edge*1.2)+edge*edge*.5)*cool,show*smoothstep(0.,.08,u)*smoothstep(1.,.92,u));
`;

/** A gate that opens in the air: dark inside, with a burning, turning rim. */
export const gate = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 float wide=.7*age,rag=.06*(noise3(vec3(cos(a)*4.,sin(a)*4.,clock*1.4))-.5);
 float d=r-wide+rag;
 float rim=exp(-abs(d)*24.),flame=exp(-abs(d)*9.)*(.3+.9*noise3(vec3(cos(a)*3.+clock,sin(a)*3.,r*7.-clock*3.)));
 float swirl=pow(.5+.5*sin(a*3.+log(r+.05)*9.+clock*9.+2.*noise3(vec3(p*6.,clock))),6.)*smoothstep(.05,.8,r/max(wide,.01));
 float inside=smoothstep(.02,-.05,d);
 vec3 c=tint*(rim*1.5+flame*.8+inside*swirl*.6)+rim*rim*.8;
 emit(c,max(inside*.86,min(1.,rim+flame*.8)));
`;

/** An open hand pressed into the air at the point of contact. */
export const palmFlash = `
 vec2 q=p*1.12;float d=9.;
 #define LIMB(a,b,w) {vec2 e=b-a;float h=clamp(dot(q-a,e)/dot(e,e),0.,1.);d=min(d,length(q-a-e*h)-w*(1.-.14*h));}
 LIMB(vec2(.0,-.36),vec2(.0,-.1),.25)
 LIMB(vec2(-.18,.02),vec2(-.27,.5),.08)
 LIMB(vec2(-.045,.08),vec2(-.07,.62),.084)
 LIMB(vec2(.1,.06),vec2(.135,.55),.08)
 LIMB(vec2(.22,-.03),vec2(.32,.34),.068)
 LIMB(vec2(-.2,-.36),vec2(-.5,-.02),.08)
 float r=length(p),a=atan(p.y,p.x);
 float rim=exp(-abs(d)*38.)+.35*exp(-abs(d)*9.),inside=smoothstep(.01,-.02,d);
 float rays=pow(.5+.5*sin(a*17.+3.*noise3(vec3(a*2.,clock,1.))),3.)*exp(-r*2.2)*smoothstep(.1,.5,r);
 float ring=exp(-abs(r-.25-.7*age)*22.)*(1.-age);
 vec3 c=tint*(rim*1.5+inside*(.22+.3*noise3(vec3(p*8.,clock)))+.7*rays+ring)+rim*rim*.7+ring*.3;
 emit(c,(1.-smoothstep(.35,1.,age))*smoothstep(1.,.8,r));
`;
