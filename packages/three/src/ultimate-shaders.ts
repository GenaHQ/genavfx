// All layers are sampled at the authored clip phase so rewinding is frame-exact.
export const atmosphere = `
 float r=length(p);
 float a=atan(p.y,p.x+.00001);
 float spokes=pow(max(0.,.5+.25*sin(19.*a+clockTime*3.+r*4.)+.25*sin(33.*a-clockTime*2.)),5.);
 float aura=exp(-r*4.)*(1.-smoothstep(.75,1.,r));
 float star=exp(-abs(p.y)*105.-abs(p.x)*4.)+exp(-abs(p.x)*185.-abs(p.y)*9.);
 emitLight(aura*(.95+spokes*3.)+star*.83,exp(-r*r*220.)*.64);
`;
export const wave = `
 float r=length(p);
 float a=atan(p.y,p.x+.00001);
 float turbulence=sin(a*9.+clockTime*2.)+.48*cos(a*23.-clockTime)+.19*sin(a*57.+clockTime*4.);
 float front=.80+.016*turbulence;
 float d=r-front;
 float rim=stroke(d,.009)+.5*stroke(d+.049+.009*turbulence,.004);
 float sparks=pow(max(0.,cos(a*61.+.8*turbulence)),9.);
 float mist=exp(-abs(d)*15.)*(.48+.13*turbulence+sparks);
 emitLight(rim*.67+mist,.27*rim);
`;

export const dial = `
 float a=atan(p.y,p.x+.00001);
 float r=length(p);
 float angle=mod(a+.261799,.523599)-.261799;
 float shell=stroke(r-.82,.003)+stroke(r-.85,.008)+stroke(r-.59,.003);
 float gem=stroke(abs(r-.724)+abs(angle)*.37-.051,.006);
 float gear=stroke(r-.56-.022*step(0.,sin(32.*a)),.004);
 float hour=stroke(sin(a*6.)*.13,.008)*smoothstep(.59,.60,r)*(1.-smoothstep(.65,.66,r));
 float spin=min(clockTime,2.52);
 float hand=a+spin*4.;
 float needle=stroke(sin(hand)*r,.006)*smoothstep(.04,.10,r)*(1.-smoothstep(.5,.56,r))*step(0.,cos(hand));
 float hand2=a-spin-.4;
 needle+=stroke(sin(hand2)*r,.013)*smoothstep(.06,.12,r)*(1.-smoothstep(.28,.34,r))*step(0.,cos(hand2));
 float arc=stroke(r-.93,.008)*smoothstep(.24,.28,sin(a*3.-spin*2.));
 float glint=exp(-abs(r-.85)*16.);
 emitLight(shell*.64+gem+gear*.52+hour*.84+needle+arc*.55+glint*.24,needle*.52+gem*.44);
`;

export const frost = `
 float r=length(p);
 float a=atan(p.y,p.x+.00001)+.15*clockTime;
 float d=abs(mod(a+.523599,1.047198)-.523599);
 vec2 q=r*vec2(cos(d),sin(d));
 float stem=stroke(q.y,.007)*(1.-smoothstep(.86,.89,r));
 float vein=stroke(mod(q.x-q.y*.78,.136)-.068,.006)*smoothstep(.2,.24,q.x)*(1.-smoothstep(.13,.17,q.y))*(1.-smoothstep(.77,.78,r));
 float edges=stroke(q.x-.77,.006)+stroke(r-.94,.012)+stroke(q.x-.712,.004);
 float glitter=pow(max(0.,sin(a*24.+clockTime*3.)),16.)*exp(-abs(r-.85)*26.);
 emitLight(.52*(stem+vein+edges)+glitter+exp(-abs(r-.71)*5.)*.19,.36*(stem+vein));
`;

// Edge-on accretion disk bends around a dark core, distinct from a portal.
export const vortex = `
 float r=length(p);
 float a=atan(p.y,p.x+.00001);
 vec2 res=vec2(textureSize(frame,0));
 vec2 uv=gl_FragCoord.xy/res;
 vec2 bend=mat2(.8,-.6,.6,.8)*p*(.17/max(.12,r)-.17);
 vec3 bg=texture2D(frame,uv+bend*res.y/res).rgb;
 float spin=a+log(.02+r)*4.-clockTime*2.;
 float gas=.5+.3*sin(9.*spin+2.*sin(a*3.))+.2*sin(23.*spin);
 float disk=exp(-abs(r-.42)*8.)*(.26+gas);
 vec2 q=mat2(.972,.235,-.235,.972)*p;
 float y=q.y-.16*exp(-q.x*q.x*5.);
 float band=exp(-abs(y)*21.);
 float streak=.48+.24*sin(154.*y+spin*4.)+.28*sin(67.*y-spin);
 vec3 col=bg*.64+tint*disk+vec3(1.,.69,.43)*exp(-abs(r-.36)*78.);
 col*=smoothstep(.31,.36,r);
 col+=band*mix(tint,vec3(1.,.69,.22),.38)*(1.+streak)*1.3;
 col+=vec3(1.,.88,.71)*exp(-abs(y)*148.);
 gl_FragColor=vec4(col,strength*(1.-smoothstep(.72,1.,r)));
`;

export const fracture = `
 vec2 q=p*vec2(1.48,.91);
 float a=atan(q.y,q.x+.00001),r=length(q);
 float tears=.044*sin(a*8.+clockTime)+.018*sin(a*23.-clockTime*2.)+.011*cos(a*53.);
 float d=r-.72-tears;
 float edge=exp(-abs(d)*11.)+.42*exp(-abs(d)*48.);
 float gate=stroke(d,.008)+stroke(d+.14+.012*sin(17.*a),.004);
 float tunnel=sin(26.*log(.03+r)-clockTime*5.+a*3.);
 float haze=.14*(.5+.5*tunnel)*smoothstep(.0,.55,r);
 vec3 col=tint*(edge+haze)+vec3(.1,.55,.92)*gate+vec3(.04,.0,.12);
 gl_FragColor=vec4(col,strength*(1.-smoothstep(.76,.99,r)));
`;

export const moon = `
 float r=length(p);
 float a=atan(p.y,p.x+.00001);
 vec2 q=p;
 for(int i=1;i<6;i++)q+=.09*sin(q.yx*(float(i)*7.)+clockTime*.18)/float(i);
 float s=.68+.19*sin(q.x*16.+q.y*6.)+.09*cos(q.y*43.);
 float corona=.5+.24*sin(a*27.+q.x*17.)+.26*cos(a*14.+clockTime*2.);
 vec3 c=vec3(1.,.094,.06)*s+vec3(.7,.31,.12)*exp(-abs(r-.66)*42.);
 float ring=stroke(r-.735,.003)+stroke(r-.782,.006)*smoothstep(.2,.29,cos(a*5.+clockTime));
 c+=vec3(.73,.23,.12)*ring;
 gl_FragColor=vec4(c,strength*min(1.,1.-smoothstep(.65,.67,r)+(.43+.86*corona)*exp(-abs(r-.66)*10.)+.8*ring));
`;
