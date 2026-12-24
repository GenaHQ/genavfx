import { surface } from "./sculpt-brush";

type Pattern = keyof typeof surface;
/** Branches for the patterns in use. Direct3D needs seconds to compile all of them. */
const cases = (
	used: ReadonlySet<number>,
	bodies: Partial<Record<Pattern, string>>,
) =>
	Object.entries(bodies)
		.filter(([name]) => used.has(surface[name as Pattern]))
		.map(([name, body]) => `if(kind==${surface[name as Pattern]}){${body}}`)
		.join("\nelse ");

/** Value noise shared by the spirit, vapour and mark shaders. */
export const noise = `
float hash1(vec3 p){p=fract(p*vec3(.1031,.1103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
// Hashes the eight corners of a cell together, which compiles and runs faster.
float noise3(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 const vec3 k=vec3(.1031,.1103,.0973);
 vec3 a=fract(i*k),b=fract((i+1.)*k);
 vec4 x=vec4(a.x,b.x,a.x,b.x),y=vec4(a.yy,b.yy);
 vec4 m=x*(y+33.33)+y*(x+33.33);
 vec4 s=m+a.z*(a.z+33.33),t=m+b.z*(b.z+33.33);
 s=mix(fract((x+y+2.*s)*(a.z+s)),fract((x+y+2.*t)*(b.z+t)),f.z);
 return mix(mix(s.x,s.y,f.x),mix(s.z,s.w,f.x),f.y);
}
float fbm(vec3 p){return .5*noise3(p)+.3*noise3(p*2.07+3.1)+.2*noise3(p*4.3+7.7);}
`;

/** Skins a sculpture. Every bone takes three rows of an affine matrix. An instanced
 * mesh is rigid and takes the matrix of the instance instead. */
export const spiritVertex = `
invariant gl_Position;
attribute vec3 paint;
attribute vec4 surface;
attribute vec4 bone;
attribute vec2 cavity;
#ifndef USE_INSTANCING
uniform vec4 bones[BONES*3];
#endif
uniform float clock,grain;
varying vec3 vPaint,vWorld,vNormal,vRest;
varying vec2 vCell,vOpen;
varying vec4 vSurface;
varying float vSeed;
#ifdef SHELLS
attribute vec3 pelt;
varying vec4 vHair;
#endif
void main(){
 vPaint=paint;vCell=uv;vSurface=surface;vSeed=bone.w;vRest=position*grain;vOpen=cavity;
 float w=clock*3.1+bone.w*6.283;
 vec3 sway=vec3(.3*sin(w*1.3+position.y*3.),.7*sin(w+position.x*4.+position.z*2.),cos(w*.83+position.x*3.));
 vec4 p=vec4(position+sway*surface.w,1.);
#ifdef SHELLS
 // Every shell lies further out, and its hairs lean with the coat and the wind.
 float layer=(float(gl_InstanceID)+1.)/float(SHELLS),coat=length(pelt);
 vec3 lean=pelt*(layer*layer*1.05)+coat*layer*layer*.16*sway.zyx;
 vec3 hair=normal*coat*layer*.8+lean;
 p.xyz+=hair;
#endif
#ifdef USE_INSTANCING
 // A swarm shares one rigid shape. Every copy keeps its own seed.
 vSeed+=fract(float(gl_InstanceID)*.61803);
 vec4 world=modelMatrix*instanceMatrix*p;
 vec3 n=mat3(instanceMatrix)*normal;
#else
 int a=int(bone.x+.5)*3,b=int(bone.y+.5)*3;
 vec4 r0=mix(bones[a],bones[b],bone.z),r1=mix(bones[a+1],bones[b+1],bone.z),r2=mix(bones[a+2],bones[b+2],bone.z);
 vec4 world=modelMatrix*vec4(dot(r0,p),dot(r1,p),dot(r2,p),1.);
 vec3 n=vec3(dot(r0.xyz,normal),dot(r1.xyz,normal),dot(r2.xyz,normal));
#endif
 vWorld=world.xyz;vNormal=mat3(modelMatrix)*n;
#ifdef SHELLS
 vec3 strand=normal*.8*coat+pelt*(2.1*layer)+vec3(0.,1e-5,0.);
 vHair=vec4(mat3(modelMatrix)*vec3(dot(r0.xyz,strand),dot(r1.xyz,strand),dot(r2.xyz,strand)),layer);
#endif
 gl_Position=projectionMatrix*viewMatrix*world;
}`;

/** Lights a sculpture that uses the given surface patterns. `PREPASS` keeps only the
 * dissolve, to fill the depth buffer. */
export const spiritFragment = (used: ReadonlySet<number>) => `
uniform vec3 tint,rim,sun,dye;
uniform float clock,form,opacity,spirit,heat,flash,relief;
varying vec3 vPaint,vWorld,vNormal,vRest;
varying vec2 vCell,vOpen;
varying vec4 vSurface;
varying float vSeed;
#ifdef SHELLS
varying vec4 vHair;
#endif
${noise}
#ifndef PREPASS
float pick(vec2 p){return hash1(vec3(p,3.7));}
// Overlapping scales: height, distance to the free edge and a number per scale.
vec3 scales(vec2 g){
 for(int k=1;k>=0;k--){
  float row=floor(g.x)-float(k),shift=.5*mod(row,2.);
  float col=floor(g.y-shift);
  vec2 d=vec2(g.x-row,g.y-shift-col-.5);
  float r=length(d/vec2(1.52,.58));
  if(r<1.||k==0)return vec3(.34*d.x-.5*d.y*d.y,1.-r,pick(vec2(row,col)));
 }
 return vec3(0.);
}
// What a polished surface mirrors: sky, a lit horizon, the glowing ground, the sun
// and two tall lamps. A matt one sees a blurred copy.
vec3 studio(vec3 r,float gloss){
 float soft=mix(.42,.05,gloss),y=r.y;
 vec3 c=mix(vec3(.07,.05,.08)+tint*.16,vec3(.34,.42,.6),smoothstep(-soft-.12,soft+.1,y));
 c+=vec3(.42,.44,.5)*smoothstep(.2,1.,y);
 c+=vec3(1.05,.95,.82)*exp(-pow((y-.14)/(soft*.9+.03),2.))*(.35+.5*gloss);
 float s=dot(r,sun);
 c+=vec3(2.9,2.45,1.9)*smoothstep(.93-soft*.8,.985,s)*(.35+.65*gloss);
 vec2 e=normalize(r.xz+vec2(1e-4,0.));
 float lamps=smoothstep(.94-soft*.5,.985,dot(e,vec2(-.86,.51)))+smoothstep(.95-soft*.5,.985,dot(e,vec2(.36,-.93)));
 c+=(rim*.8+.35)*lamps*smoothstep(-.35,.05,y)*smoothstep(.85,.35,y)*(.3+.9*gloss);
 return c;
}
// Colours of a thin film, which slide with the angle of view.
vec3 film(float x){return .5+.5*cos(6.2832*(x+vec3(0.,.33,.67)));}
vec3 raised(vec3 n,float h){
 vec3 dx=dFdx(vWorld),dy=dFdy(vWorld);
 vec3 r1=cross(dy,n),r2=cross(n,dx);
 float det=dot(dx,r1);
 vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
 // The height jumps where two scales meet. Without a limit those pixels sparkle.
 g*=min(1.,.75*abs(det)/max(length(g),1e-12));
 return normalize(abs(det)*n-g);
}
#endif
void main(){
#ifdef SHELLS
 // One hair grows from each cell of the skin. Neighbours clump into tufts.
 // Far away, one hair stands for several, or the coat would flicker.
 float wide=FUR*max(length(dFdx(vRest)),length(dFdy(vRest)));
 vec3 root=vRest*FUR*exp2(-ceil(max(0.,log2(wide*1.5)))),cell=floor(root);
 float own=hash1(cell),tall=(.38+.62*own)*(.62+.5*noise3(vRest*13.));
 vec3 heart=cell+.5+.36*(vec3(own,fract(own*17.3),fract(own*41.7))-.5);
 if(vHair.w>tall||length(root-heart)>.72*(1.-.82*vHair.w/tall))discard;
#endif
 float grit=fbm(vRest*1.7+vSeed);
 float gate=form*1.12-.06;
 if(form<.999&&grit>gate)discard;
#ifdef PREPASS
 gl_FragColor=vec4(0.);
#else
 int kind=int(vSurface.x+.5);
 vec3 view=normalize(cameraPosition-vWorld);
 vec3 n=normalize(vNormal);
 float open=vOpen.x;
 if(dot(n,view)<0.){n=-n;open=vOpen.y;}
 vec3 base=vPaint*dye;
 float gloss=vSurface.z,metal=0.,h=0.,shade=1.,light=vSurface.y,pearl=0.,thin=0.;
 vec2 g=vCell,q=fract(g);
 float far=1.-smoothstep(.22,.75,max(fwidth(g.x),fwidth(g.y)));
 ${cases(used, {
		scales: `
  vec3 s=scales(g);
  // Each scale is a little bowl with a bright worn rim and a dark root.
  float worn=noise3(vRest*8.+s.z*5.);
  h=(s.x+.16*smoothstep(0.,.16,s.y))*.05*far;
  shade=mix(1.,(.26+.74*smoothstep(-.02,.24,s.y))*(.72+.46*s.z)*(.88+.2*worn)*(1.18-.5*smoothstep(.3,1.,s.y)),far);
  base=mix(base,base*1.7+tint*.08+.02,far*smoothstep(.17,.03,s.y)*step(0.,s.y));
  metal=.44;pearl=.22;`,
		plates: `
  float e=q.x;h=.05*(sqrt(e)-smoothstep(.86,1.,e));
  shade=mix(1.,.45+.55*smoothstep(0.,.16,e)*smoothstep(1.,.9,e),far);metal=.22;`,
		feather: `
  float d=abs(vCell.y-.5)*2.;
  float line=(vCell.x*1.9-d*2.4)*38.,seen=1.-smoothstep(.5,2.2,fwidth(line));
  float barb=sin(line)*seen;
  h=.0012*barb+.012*exp(-d*d*180.)*far;
  // Barbs part here and there, and the vane shines like silk.
  float gap=smoothstep(.62,.8,noise3(vec3((vCell.x*1.9-d*2.4)*2.6,vSeed*37.,step(.5,vCell.y))))*smoothstep(.45,1.,d);
  shade=(.7+.3*smoothstep(1.,.55,d)+.13*barb)*(1.-.4*gap*far);
  base=mix(base,base*1.7+.12,exp(-d*d*260.));
  pearl=.2;thin=.8;`,
		fur: `
  float f=noise3(vec3(vCell.x*6.,vCell.y*34.,vSeed*9.));
  float c=noise3(vRest*vec3(5.,5.,5.));
  h=.003*f*far;shade=.72+.3*f+.14*c;`,
		stripes: `
  // Bars taper towards the belly. Some split in two, as a tiger's do.
  float bend=vCell.x+.42*(noise3(vRest*vec3(3.1,2.3,3.1))-.5)+.1*(noise3(vRest*11.)-.5);
  float bar=floor(bend),at=abs(fract(bend)-.5)*2.;
  float own=hash1(vec3(bar,2.,sign(vRest.z))),end=.62+.42*own;
  float w=(.32+.3*own)*sqrt(max(0.,1.-vCell.y/end))*(.8+.5*noise3(vRest*7.));
  float ragged=.05+.05*noise3(vRest*46.);
  float band=1.-smoothstep(w-ragged,w+ragged,at);
  band*=1.-step(.6,own)*(1.-smoothstep(w*.36-ragged,w*.36,at))*smoothstep(.12,.34,vCell.y);
  base=mix(base*1.12,vec3(.010,.012,.026),band*step(.02,w));
  h=.004*noise3(vRest*60.);shade=.8+.2*noise3(vRest*40.);`,
		hair: `
  float s=noise3(vec3(vCell.x*2.5,vCell.y*13.,vSeed*31.));
  float thread=noise3(vec3(vCell.x*4.,vCell.y*52.,vSeed*11.));
  h=.01*s+.003*thread*far;shade=.36+.72*s+.34*thread*far;gloss=.5;thin=.5;`,
		horn: `
  float ring=.5+.5*sin(vCell.x*90.+5.*noise3(vRest*5.));
  float grain=noise3(vec3(vCell.x*3.,vCell.y*60.,vSeed*5.));
  h=.004*ring*far+.002*grain;shade=(.7+.2*ring+.22*grain)*(.82+.3*vCell.x);`,
		scute: `
  float e=vCell.x;
  float ring=.5+.5*sin(e*31.+3.5*noise3(vRest*4.));
  // Growth rings, rays from the heart of the plate and pits of age.
  float ray=noise3(vec3(vCell.y*46.,e*2.,vSeed*13.)),pit=noise3(vRest*24.);
  h=.005*ring*far+.003*ray+.0035*pit;
  shade=(.5+.34*ring*far+.2*ray)*(.72+.42*pit);metal=.26;pearl=.2;`,
		metal: `
  // Hammered, with a raised rim at both ends and a dark film where polish never reaches.
  float dent=noise3(vRest*26.),end=min(q.x,1.-q.x),fine=1.-smoothstep(.02,.06,fwidth(g.x));
  float groove=smoothstep(.035,.0,abs(end-.1))*fine,film=smoothstep(.75,.25,open)*(.5+.5*noise3(vRest*6.));
  h=.0009*dent-.003*groove;metal=1.;
  shade=(1.-.55*groove)*(.93+.12*dent)*(1.-.45*film);
  base=mix(base,base*vec3(.62,.42,.34),film);gloss=clamp(gloss-.35*film,.05,1.);`,
		steel: `
  float fold=noise3(vec3(vCell.x*9.,vCell.y*7.,vSeed*3.)+.8*noise3(vRest*14.));
  float bands=.5+.5*sin(fold*44.);
  h=.0016*noise3(vec3(vCell.x*3.,vCell.y*120.,1.))+.0006*bands*far;
  shade=.84+.22*bands*far;metal=1.;pearl=.12;`,
		cloth: `
  float near=1.-smoothstep(.25,.8,30.*max(fwidth(g.x),fwidth(g.y)));
  float weave=sin(vCell.x*95.)*sin(vCell.y*95.)*near;
  // Flowers of gold thread in offset rows.
  vec2 cell=vec2(vCell.x*2.,vCell.y*5.);cell.x+=.5*mod(floor(cell.y),2.);
  float seen=1.-smoothstep(.12,.45,max(fwidth(vCell.x)*2.,fwidth(vCell.y)*5.));
  vec2 c=fract(cell)-.5;float r=length(c),turn=atan(c.y,c.x);
  float bloom=smoothstep(.05,.0,abs(r-.2-.055*cos(turn*6.))-.012)+smoothstep(.075,.05,r)+smoothstep(.03,.0,abs(r-.37)-.008)*smoothstep(.1,.25,abs(fract(turn*.95493)-.5));
  bloom=min(1.,bloom)*seen;  float trim=smoothstep(.1,.08,min(vCell.y,1.-vCell.y));
  float saw=abs(fract(vCell.x*7.)-.5)*2.,blur=min(.5,fwidth(vCell.x*7.)*1.5);
  float key=smoothstep(.5-blur,.5+blur,saw)*trim;
  float gild=max(trim*(.7+.5*key),bloom*.8);
  base=mix(base,vec3(.9,.58,.16)*max(.7,gild),max(trim,bloom*.75));metal=max(trim,bloom)*.7;
  h=.0008*weave+.004*max(bloom,trim*key);shade=.94+.06*weave;gloss=mix(gloss,.6,max(trim,bloom));`,
		eye: `
  // Seen as a disc: a slit pupil, spokes that burn from the heart and a dark rim.
  float r=vCell.x,turn=vCell.y*6.2832;vec2 p=r*vec2(cos(turn),sin(turn));
  float slit=smoothstep(.15,.07,abs(p.y)*(1.+2.6*p.x*p.x)+.12*smoothstep(.42,.6,abs(p.x)));
  float spoke=noise3(vec3(cos(turn)*11.,sin(turn)*11.,r*4.));
  float edge=smoothstep(.56,.72,r);
  base=mix(base*1.7+.08,base*vec3(.75,.32,.2),smoothstep(.14,.6,r))*(.5+.95*spoke);
  base=mix(base,vec3(.006),max(slit,edge));light*=1.-max(slit,edge);gloss=1.;`,
		iris: `
  // Seen as a disc: a round pupil, spokes and a dark rim.
  float r=vCell.x*.82;
  float spoke=noise3(vec3(cos(vCell.y*6.2832)*9.,sin(vCell.y*6.2832)*9.,r*3.));
  base=mix(base*1.25+.12,base*.4,smoothstep(.3,.74,r))*(.6+.75*spoke);
  float pupil=smoothstep(.3,.25,r),edge=smoothstep(.66,.8,r);
  base=mix(base,vec3(.004),max(pupil,edge));light*=1.-max(pupil,edge);gloss=1.;`,
		flesh: "gloss=.85;shade=.8+.3*noise3(vRest*9.);",
		vein: `
  // Light runs through cracks in dark stone.
  vec3 c=vRest*4.6;float a=abs(noise3(c+vec3(0.,0.,clock*.18))-.5),b=abs(noise3(c*2.3+7.)-.5);
  float line=smoothstep(.075,.0,a)+.55*smoothstep(.06,.0,b);
  float beat=.55+.45*sin(clock*3.4+vRest.x*2.2+vRest.z*1.4);
  h=-.02*smoothstep(.1,.0,a);shade=.55+.45*noise3(vRest*19.);
  base=mix(base*.32,base*1.5+tint*.35,min(1.,line));light=line*(.35+.75*beat)*(.4+light);`,
		flame: `
  float f=fbm(vec3(vCell.x*2.4-clock*2.6,vCell.y*3.,vSeed*8.+clock*.6));
  float edge=1.-abs(vCell.y-.5)*2.;
  float keep=edge*1.25+(1.-vCell.x)*.55-f*1.25;
  if(keep<.02)discard;
  base=mix(tint,base,smoothstep(.05,.6,keep));light+=.7+keep*.8;`,
 })}
#ifdef SHELLS
 float deep=smoothstep(.01,.09,length(vHair.xyz));
 shade*=mix(mix(.95,.5,deep),1.3,vHair.w);
 vec3 along=normalize(vHair.xyz);
#else
 n=raised(n,h*relief);
#endif
 float ndv=clamp(dot(n,view),0.,1.);
 float wrap=dot(n,sun)*.5+.5;
 float lit=wrap*wrap;
 // Folds lose the light around them first and direct light last. A bright skin
 // hands some on to its neighbours.
 float hole=open*open;
 vec3 shut=mix(vec3(hole),vec3(1.),.35*base*(1.-hole));
 float reached=mix(.38,1.,smoothstep(.12,.72,open));
 vec3 sky=mix(vec3(.085,.055,.1)+tint*.05,vec3(.3,.36,.5),.5+.5*n.y);
 vec3 half1=normalize(sun+view);
 float power=mix(9.,170.,gloss);
 float spec=pow(max(0.,dot(n,half1)),power)*(.08+gloss*1.35)*reached;
#ifdef SHELLS
 // Light runs across a hair, not along it.
 float across=dot(along,half1);
 spec=.2*vHair.w*pow(max(0.,1.-across*across),34.)*wrap;
#endif
 vec3 env=studio(reflect(-view,n),gloss)*mix(vec3(hole),vec3(1.),.12);
 vec3 lights=sky*shut*1.12+vec3(1.55,1.36,1.12)*lit*reached;
 // A cool lamp behind the figure draws its outline.
 float back=max(0.,dot(n,normalize(vec3(-sun.x,.25,-sun.z))));
 lights+=(rim*.32+.06)*back*back*reached;
 vec3 color=base*shade*lights*(1.-.62*metal)+base*shade*env*metal*(1.15+gloss);
 color+=mix(vec3(1.),base*2.,metal)*spec*shade;
 float fresnel=pow(1.-ndv,2.6);
 color+=film(.9*ndv+.25*vRest.x+.3*grit)*(.12+base)*pearl*(.12+fresnel)*(lit*.8+.2)*shade*reached*1.3;
 // Vanes and locks let the sun through.
 color+=base*thin*pow(max(0.,-dot(view,sun)*.5+.5),2.)*(1.-lit)*.55*reached;
 // Light travels through the body in waves, as far as the summoning has charged.
 float wave=pow(.5+.5*sin(vRest.x*3.3+vRest.y*1.7-clock*5.2+2.4*grit),7.);
 color=mix(color,tint*(.14+.5*lit)+base*.35,spirit*.55);
 color+=rim*fresnel*(.42+spirit*1.35)*mix(.35,1.,open)+tint*wave*(.05+spirit*.34)*shade;
 color+=base*light*(1.3+.4*sin(clock*4.+vSeed*20.));
 color+=heat*tint*(.18+fresnel)+flash*(rim*.34+.1);
 if(form<.999){
  float edge=smoothstep(gate-.14,gate,grit);
  color+=(tint*2.6+.7)*edge*edge;
 }
 color=color*(1.+color*.12)/(1.+color*.55);
 gl_FragColor=vec4(pow(max(color,0.),vec3(1./2.2)),opacity);
#endif
}`;
