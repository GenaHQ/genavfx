// Fragment bodies for `formStage().mark`. `p` runs from -1 to 1 across the quad.

/** A seal with as many petals as `kind` says. `age` opens it from the middle. */
export const crest = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x)/6.2831853;
 float f=abs(fract(a*kind)-.5)*2.,g=abs(fract(a*kind+.5)-.5)*2.;
 float line=stroke(r-.955,.012)+.7*stroke(r-.89,.005);
 line+=stroke(r-(.52+.34*pow(g,1.6)),.009)+.75*stroke(r-(.4+.3*pow(f,1.5)),.007);
 line+=.9*stroke(r-.3,.007)+.5*stroke(r-.26,.004);
 float tick=1.-smoothstep(.1,.2,abs(fract(a*kind*4.)-.5));
 line+=.7*tick*smoothstep(.9,.905,r)*smoothstep(.945,.94,r);
 line+=.9*smoothstep(.055,.045,length(vec2(r-.72,(fract(a*kind+.5)-.5)*6.2831853*r/max(kind,1.))));
 float haze=.24*exp(-abs(r-.7)*5.)+.3*exp(-r*3.);
 float open=1.-smoothstep(age*1.3-.12,age*1.3,r);
 emit(tint*(line+haze)+.35*line*line,open);
`;

/** One ring that runs outwards and thins. */
export const shock = `
 float r=length(p);if(r>1.)discard;
 float far=.12+.8*(1.-pow(1.-age,3.)),d=r-far;
 float grit=.55+.9*noise3(vec3(normalize(p+1e-4)*5.,age*3.));
 float ring=exp(-abs(d)*(26.+30.*age))+.4*smoothstep(-.35,0.,d)*step(d,0.);
 emit(tint*ring*grit+.5*exp(-abs(d)*90.),1.-age);
`;

/** Cracks in the ground that glow and then cool with \`age\`. */
export const scorch = `
 float r=length(p);if(r>1.)discard;
 vec2 q=p*3.4;q+=.5*vec2(noise3(vec3(q*1.3,1.)),noise3(vec3(q*1.3,8.)))-.25;
 float a=abs(noise3(vec3(q*1.5,3.))-.5),b=abs(noise3(vec3(q*3.1,5.))-.5);
 float line=smoothstep(.06,0.,a)+.6*smoothstep(.05,0.,b);
 float glow=line*(1.-smoothstep(.3,.95,r+.25*noise3(vec3(q*2.,2.))));
 emit(tint*glow*1.3+.4*glow*glow,1.-smoothstep(.35,1.,age));
`;

/** Rings on water that run outwards from the middle, with light in their crests. */
export const ripples = `
 float r=length(p);if(r>1.)discard;
 float n=noise3(vec3(p*5.,clock*.7));
 float wave=sin(r*34.-clock*9.+n*2.4);
 float crest=pow(max(0.,wave),5.)*(1.-r);
 float net=abs(noise3(vec3(p*6.+n,clock*.9))-.5);
 float glint=smoothstep(.07,0.,net)*.6;
 float pool=smoothstep(1.,.55,r+.12*n);
 emit(tint*(.42+.9*crest+glint)+.5*crest*crest+.25*glint,pool*(.35+.65*max(crest,glint)));
`;

/** A disc of light that winds into its middle, as around a dead star. The middle stays empty. */
export const maelstrom = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x),w=a*2.+7.*log(r+.06);
 float n=noise3(vec3(cos(w)*2.2,sin(w)*2.2,r*7.)),fine=noise3(vec3(cos(w*1.)*7.,sin(w*1.)*7.,r*16.));
 float arm=pow(.5+.5*sin(w+n*2.6),2.2);
 float body=smoothstep(.3,.42,r)*smoothstep(1.,.5,r);
 float edge=exp(-pow((r-.4)/.035,2.));
 vec3 c=tint*(.35+1.5*arm)*(.4+fine)+vec3(1.,.62,.34)*pow(arm,3.)*smoothstep(.75,.35,r)*1.1+vec3(1.,.82,.6)*edge*1.4;
 emit(c,max(body*(.25+.75*arm)*(.5+.7*n),edge)*age);
`;

/** The burning rim of an eclipse, seen from the front. The disc itself covers 0.47 of the quad. */
export const corona = `
 float r=length(p);if(r>1.)discard;
 vec2 e=p/max(r,1e-4);
 float n=noise3(vec3(e*3.1,age*1.3)),fine=noise3(vec3(e*11.,r*5.-age*3.));
 float d=max(0.,r-.45);
 float rim=exp(-d*52.),haze=exp(-d*(7.5-3.5*n));
 float ray=pow(max(0.,n*1.5-.35),2.)*exp(-d*4.2)*(.5+fine);
 float out_=1.-smoothstep(.8,1.,r);
 emit(vec3(1.,.86,.7)*rim*1.5+tint*(haze*.8+ray*1.6),step(.4,r)*(rim+haze*.65+ray)*out_);
`;

/** The dark middle of an eclipse. Drawn over what lies behind it. */
export const umbra = `
 float r=length(p);if(r>1.)discard;
 float edge=smoothstep(.72,.98,r);
 float swirl=noise3(vec3(p*4.,age*.8));
 emit(vec3(.012,.004,.03)+vec3(.35,.12,.6)*edge*edge*(.5+swirl),1.-smoothstep(.96,1.,r));
`;

/** A spider's web of sixteen threads and seven rounds. `age` spins it from the middle outwards. */
export const web = `
 float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x)*2.5464791,k=floor(a),f=fract(a)-.5;
 // Between two threads a round hangs through towards the middle.
 float sag=1.-.16*(1.-4.*f*f);
 float ring=r/sag*7.5,near=abs(fract(ring)-.5);
 float off=abs(abs(f)-.5)*.3926991*r;
 float w=max(.0035,.8*fwidth(r));
 float spoke=1.-smoothstep(w,w*2.2,off);
 float round_=(1.-smoothstep(w*7.5*.8,w*7.5*2.,.5-near))*step(.4,ring)*step(ring,7.4);
 float dewy=pow(max(0.,sin(a*18.+k*7.)),24.)*round_;
 float beat=.6+.4*sin(r*16.-clock*4.);
 float line=max(spoke*step(r,.985),round_*.85);
 float open=1.-smoothstep(age*1.08-.05,age*1.08,r);
 emit(mix(tint,vec3(1.),.45)*line*(.75+.5*beat)+dewy*1.2,open*(line+.05*(1.-r)));
`;

/** Soft light all round, for things that shine. */
export const halo = `
 float r=length(p);if(r>1.)discard;
 float d=1.-r;
 emit(tint*(.55*d*d+.5*d*d*d*d)+.3*pow(d,6.),1.);
`;

/** Lightning that runs through a round piece of ground and licks along its edge. */
export const storm = `
 float r=length(p);if(r>1.)discard;
 float beat=floor(clock*9.);
 vec2 q=p*3.2;q+=.7*vec2(noise3(vec3(q*1.4,beat*1.7)),noise3(vec3(q*1.4,beat*1.7+9.)))-.35;
 float a=abs(noise3(vec3(q*1.2,beat*.9))-.5),b=abs(noise3(vec3(q*2.6,beat*1.3+4.))-.5);
 float vein=smoothstep(.05,0.,a)+.5*smoothstep(.04,0.,b);
 float rim=stroke(r-.94-.02*(noise3(vec3(normalize(p+1e-4)*6.,clock*6.))-.5),.014);
 float haze=.16+.3*smoothstep(.4,1.,r);
 emit(tint*(vein*1.1+haze+1.2*rim)+.6*vein*vein+.6*rim,smoothstep(1.,.96,r));
`;

/** A ball of thin glass, seen by its edge and by the light that runs over it. `age` clouds it from 0 to 1. */
export const bubble = `
 float r=length(p);if(r>1.)discard;
 float z=sqrt(1.-r*r),edge=pow(1.-z,2.4);
 vec3 n=vec3(p,z);
 float wave=pow(.5+.5*sin(n.y*7.-clock*2.6+2.*noise3(n*2.6+clock*.3)),8.);
 float shine=pow(max(0.,dot(n,normalize(vec3(-.45,.65,.6)))),36.);
 float dull=age*(.25+.5*noise3(n*7.));
 emit(tint*(edge*1.2+.14*wave+.07+.25*dull)+.8*shine+.35*edge*edge,smoothstep(1.,.985,r));
`;
