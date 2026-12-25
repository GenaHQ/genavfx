import * as T from "three";

const noise = `
float hash(vec2 p) {
 vec3 v=fract(p.xyx*.1031);
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float grain(vec2 p){
 vec2 a=floor(p), b=fract(p);
 b=b*b*(3.-2.*b);
 return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
            mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
}
float clouds(vec2 p){
 return .55*grain(p)+.28*grain(2.21*p)+.13*grain(5.7*p)+.04*grain(14.*p);
}
`;

/** The low sun. Clouds dim it. */
const evening =
	"color+=sun*(.035/(r+.022)+.9*(1.-smoothstep(.05,.052,r)))*(1.-.7*smoothstep(.45,.8,c));";
/** A full moon with seas and craters, stars of three sizes, a river of stars and curtains of light. */
const night = `
 float up=smoothstep(-.02,.2,d.y);
 vec3 pole=normalize(vec3(.62,.52,.45));
 float lane=dot(d,pole),along=atan(dot(d,normalize(cross(pole,vec3(0.,1.,0.)))),dot(d,normalize(cross(pole,cross(pole,vec3(0.,1.,0.))))));
 vec2 g=vec2(along*2.6,lane*5.);
 float swirl=clouds(g*1.3+.8*clouds(g*2.1+4.)),dust=clouds(g*3.4-swirl*1.5+9.);
 float river=exp(-lane*lane*13.)*smoothstep(.2,.75,swirl);
 vec3 cloudy=mix(vec3(.13,.24,.62),vec3(.56,.23,.62),smoothstep(.35,.7,clouds(g*.9+2.)));
 cloudy=mix(cloudy,vec3(.75,.88,1.),smoothstep(.55,.9,swirl)*exp(-lane*lane*40.));
 color+=cloudy*river*.75*(1.-.75*smoothstep(.45,.68,dust)*exp(-lane*lane*70.))*up;
 for(int i=0;i<3;i++){
  float k=float(i),scale=46.+46.*k;
  vec3 q=abs(d);vec2 uv=q.y>max(q.x,q.z)?d.xz/q.y:q.x>q.z?vec2(d.z,d.y)/q.x+9.:vec2(d.x,d.y)/q.z+21.;
  vec2 cell=floor(uv*scale),spot=fract(uv*scale)-.5;
  float own=hash(cell+k*37.),bright=step(.93-.1*exp(-lane*lane*9.)-.02*k,own);
  spot-=(vec2(hash(cell+5.),hash(cell+11.))-.5)*.6;
  float size=.0022+.012*pow(hash(cell+3.),9.);
  float light=size/(dot(spot,spot)+.004)*(.65+.35*sin(clock*(1.+3.*own)+own*90.));
  color+=mix(vec3(1.,.82,.66),vec3(.68,.85,1.),hash(cell+17.))*light*bright*up*1.5;
 }
 // Curtains of light low over the horizon.
 float turn=atan(d.x,-d.z);
 float fold=turn*5.+1.3*clouds(vec2(turn*2.,clock*.04))+.4*sin(turn*9.+clock*.12);
 float curtain=pow(.5+.5*sin(fold*2.),3.)*smoothstep(.02,.11,d.y)*smoothstep(.52,.12,d.y);
 color+=mix(vec3(.08,.75,.62),vec3(.4,.22,.9),smoothstep(.1,.42,d.y))*curtain*(.55+.45*grain(vec2(turn*60.,clock*.3)))*.3;
 // The moon stands behind the sphere.
 vec3 face=normalize(vec3(.3,.42,-1.)),east=normalize(cross(vec3(0.,1.,0.),face)),north=cross(face,east);
 vec2 m=vec2(dot(d,east),dot(d,north))/.155;float disc=length(m);
 if(disc<1.&&dot(d,face)>0.){
  vec3 ball=vec3(m,sqrt(1.-disc*disc));vec2 at=m*(1.+.35*disc*disc);
  float seas=smoothstep(.42,.62,clouds(at*1.9+3.)),pits=0.;
  for(int i=0;i<3;i++){
   vec2 q=at*(3.+3.*float(i))+float(i)*7.;vec2 k=floor(q),f=fract(q)-.5-(vec2(hash(k),hash(k+9.))-.5)*.4;
   float rr=.12+.24*hash(k+3.),l=length(f);
   pits+=(smoothstep(rr,rr*.8,l)*-.16+smoothstep(.06,.0,abs(l-rr))*.2*(1.+f.x/rr))*step(.45,hash(k+21.));
  }
  float day=smoothstep(-.35,.8,dot(ball,normalize(vec3(-.5,.35,.75))));
  color=mix(color,sun*(.88-.34*seas+pits)*(.14+.95*day),smoothstep(1.,.985,disc));
 }
 color+=sun*vec3(.35,.55,1.)*(.16*exp(-max(0.,disc-1.)*1.5)+.035/(.2+max(0.,disc-1.)))*step(0.,dot(d,face));
 color+=sun*.1*smoothstep(.05,.0,abs(disc-2.35))*(.6+.4*grain(vec2(atan(m.y,m.x)*6.,2.)));`;

export function sky(
	scene: T.Scene,
	horizon: number,
	zenith: number,
	sun: number,
	clock: T.IUniform<number>,
	/** Dusk has rays and towers of cloud round the setting sun. Night has a moon and a river of stars. */
	mood?: "dusk" | "night",
) {
	const dome = new T.Mesh(
		new T.SphereGeometry(90, 36, 20),
		new T.ShaderMaterial({
			side: T.BackSide,
			depthWrite: false,
			uniforms: {
				horizon: { value: new T.Color(horizon) },
				zenith: { value: new T.Color(zenith) },
				sun: { value: new T.Color(sun) },
				clock,
			},
			vertexShader: `varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w;}`,
			fragmentShader: `varying vec3 ray;
 uniform vec3 horizon,zenith,sun;
 uniform float clock;
 ${noise}
 void main(){
 vec3 d=normalize(ray);
 float r=distance(d,normalize(vec3(-.21,.177,-1.)));
 vec3 color=mix(horizon,zenith,smoothstep(-.05,.47,d.y));
 vec2 p=d.xz/(.13+abs(d.y));
 float c=clouds(p*1.9+vec2(clock*.027,0.));
 color=mix(color,horizon*1.3,smoothstep(.47,.77,c)*.7);
 ${
		mood === "dusk"
			? `
 // Banks of cloud in three depths. Their edges catch the sun.
 for(int i=0;i<3;i++){
  float k=float(i),turn=atan(d.x,-d.z)*(3.4-.7*k);
  vec2 q=vec2(turn+clock*(.004+.004*k),d.y*(7.-k)+k*3.7);
  float puff=clouds(q+.55*clouds(q*2.3));
  float bank=smoothstep(.46,.6,puff+.32*(.16+.1*k-d.y)-.1*k)*smoothstep(.6,.2,d.y);
  float lift=clamp((puff-clouds(q+vec2(.06,.13)+.55*clouds((q+vec2(.06,.13))*2.3)))*5.,-1.,1.);
  vec3 tone=mix(vec3(.23,.11,.23),vec3(.86,.38,.27),.5+.5*lift)+sun*.16*exp(-r*2.2)*(1.+lift);
  color=mix(color,tone,bank*(.78-.16*k));
 }
 vec2 e=d.xy-vec2(-.206,.173);
 float ray=grain(vec2(atan(e.y,e.x)*7.,clock*.07))*.6+grain(vec2(atan(e.y,e.x)*17.,3.-clock*.05))*.4;
 color+=sun*.34*smoothstep(.42,.85,ray)*exp(-r*2.6)*smoothstep(.03,.16,r);`
			: ""
 }
 ${mood === "night" ? night : evening}
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
 }`,
		}),
	);
	dome.renderOrder = -10;
	scene.add(dome);
}

const surfaces: Record<number, string> = {
	2: `
 vec2 tile=p*vec2(.57,1.02);
 tile.x+=floor(tile.y)*.5;
 float ripple=grain(p*vec2(8.,45.)+clock);
 float reflection=exp(-abs(p.x+1.9+.6*ripple)*1.5);
 col=vec3(.036,.043,.08)*(.35+n)+vec3(.32,.14,.18)*reflection*ripple;
 col*=.32+.68*smoothstep(.002,.015,grid(tile));
 `,
	3: `
 float seam=abs(clouds(p*.49)-.51);
 float lava=smoothstep(3.6,8.,length(p))+.035;
 col=vec3(.068,.038,.052)*n*n+vec3(1.,.13,.007)*lava*.013/(.009+seam*seam*90.);
 `,
	5: `
 float r=length(p);
 float stripe=min(abs(r-5.7),abs(r-5.5));
 float g=grid(p*.85);
 vec3 neon=mix(vec3(.015,.58,1.),vec3(1.,.021,.35),smoothstep(-1.,1.,p.x));
 col=vec3(.008,.011,.029)+neon*(.009/(stripe+.008)+.0014/(g+.009));
 col+=neon*.065*pow(.5+.5*cos(2.7*p.x+n),4.)*n;
 col+=neon*.48*(1.-smoothstep(.01,.032,abs(r-1.8)))*step(.42,fract(atan(p.y,p.x)*8.));
 `,
	6: `
 float r=length(p-impact);
 float a=atan(p.y-impact.y,p.x-impact.x);
 float edge=abs(fract(2.49*a+.34*grain(vec2(r*2.3,floor(a*2.49))))-.5)*r;
 float vein=abs(clouds((p-impact)*1.1)-.51);
 float front=8.*smoothstep(.66,.9,phase);
 float spread=(1.-smoothstep(front,front+.35,r))*smoothstep(.66,.68,phase)*(1.-smoothstep(.92,1.,phase));
 float ice=.015/(edge+.013)+.0018/(vein+.003);
 col=mix(vec3(.009,.044,.105),vec3(.29,.63,.81),n*n);
 col+=vec3(.44,.96,1.)*(ice*spread*(1.+2.*exp(-abs(r-front)*3.))+.00055/(.004+abs(n-.55)));
 `,
	7: `
 col=mix(vec3(.041,.026,.023),vec3(.42,.26,.11),n*n)*(.64+.54*grain(p*31.));
 `,
	8: `
 float r=length(p),a=atan(p.y,p.x);
 vec3 eye=vec3(p.x,0.,p.y)-cameraPosition;
 float far=length(eye),fine=1.-smoothstep(9.,26.,far);
 // Rings of slabs.
 float ring=floor(r/1.15),count=6.+5.*ring,slab=a*count/6.2831853+.5*ring;
 float own=hash(vec2(ring,floor(slab)));
 float joint=abs(fract(slab)-.5)*r*6.2831853/count;
 joint=min(joint,abs(fract(r/1.15+.5)-.5)*1.15);
 // Gilded lines, lotus petals and a band of trigrams.
 float petal=abs(r-2.55-.62*abs(cos(a*8.)));
 float leaf=abs(r-6.35-.5*abs(cos(a*20.)));
 float line=min(min(petal,leaf),min(min(abs(r-2.3),abs(r-3.42)),min(abs(r-6.1),abs(r-7.1))));
 float turn=a*8./6.2831853,seat=fract(turn)-.5,bar=(r-7.38)/.17;
 float broken=mod(floor(floor(turn)/exp2(clamp(floor(bar),0.,2.))),2.);
 float gram=step(0.,bar)*step(bar,3.)*step(abs(fract(bar)-.45),.27)*step(abs(seat*r*.785),.5)*step(.055*broken,abs(seat*r*.785));
 // Yin and yang in the middle.
 float whirl=step(0.,p.y);vec2 up=p-vec2(1.05,0.),down=p+vec2(1.05,0.);
 if(length(up)<1.05)whirl=1.;if(length(down)<1.05)whirl=0.;
 if(length(up)<.3)whirl=0.;if(length(down)<.3)whirl=1.;
 float eyes=min(abs(length(up)-.3),abs(length(down)-.3));
 // Clouds carved in low relief on every other ring.
 float wide=mix(3.2,1.,step(5.,r)),cells=floor(6.2831853*mix(4.75,8.8,step(5.,r))/1.3);
 vec2 q=vec2(fract(a*cells/6.2831853)-.5,(r-mix(4.76,8.75,step(5.8,r)))/1.3);
 vec2 m=vec2(abs(q.x),q.y);
 float puff=min(min(length(q-vec2(0.,.12))-.2,length(m-vec2(.2,-.05))-.15),length(m-vec2(.36,-.13))-.07);
 float curl=min(abs(length(q-vec2(0.,.12))-.1),abs(length(m-vec2(.2,-.05))-.075));
 float carved=(smoothstep(.035,.0,abs(puff))+.7*smoothstep(.025,.0,curl))*step(abs(q.y),.42);
 carved*=max(step(3.6,r)*step(r,5.95),step(8.1,r)*step(r,9.4))*fine;
 float gild=max(1.-smoothstep(.018,.045,line),gram*.9);
 gild=max(gild,(1.-smoothstep(.015,.035,eyes))*step(r,2.2));
 float vein=abs(clouds(p*.8+3.)-.5),thread=abs(clouds(p*2.6+9.)-.5);
 vec3 stone=mix(vec3(.07,.056,.088),vec3(.2,.165,.2),n)*(.7+.55*own);
 stone=mix(stone,mix(vec3(.022,.018,.032),vec3(.36,.32,.34),whirl)*(.6+.7*n),step(r,2.26));
 stone+=vec3(.085,.07,.078)*(1.-smoothstep(0.,.03,vein))+vec3(.05,.04,.045)*(1.-smoothstep(0.,.02,thread))*fine;
 stone*=.8+.28*grain(p*23.)*fine;
 float height=.012*smoothstep(0.,.05,joint)-.014*carved+.008*gild;
 // Slope of the relief, from how fast it changes across the screen.
 vec2 dx=dFdx(p),dy=dFdy(p);float det=dx.x*dy.y-dx.y*dy.x;
 vec2 slope=vec2(dy.y*dFdx(height)-dx.y*dFdy(height),dx.x*dFdy(height)-dy.x*dFdx(height))/(abs(det)<1e-7?1e-7:det);
 slope=clamp(slope,-.55,.55)*fine*(1.-smoothstep(5.,16.,far)*.7)+(vec2(grain(p*3.1),grain(p*3.1+7.))-.5)*.035;
 vec3 normal=normalize(vec3(-slope.x,1.,-slope.y)),look=eye/far;
 vec3 lamp=normalize(vec3(-.45,.6,-.66)),sunset=normalize(vec3(-.21,.177,-1.));
 float lit=max(0.,dot(normal,lamp))/.6;
 vec3 metal=vec3(.95,.5,.12);
 col=mix(stone,metal*.42*(.6+.8*n),gild)*(.3+.95*lit);
 col*=.25+.75*smoothstep(.004,.03,joint);col*=1.-.45*carved;
 // Polished stone mirrors the evening sky.
 vec3 back=reflect(look,normal);back.y=abs(back.y);
 float worn=.45+.55*grain(p*1.3+11.),fresnel=.05+.95*pow(1.-max(0.,dot(-look,normal)),4.);
 vec3 air=mix(vec3(.92,.33,.17),vec3(.05,.055,.2),smoothstep(.02,.62,back.y));
 air+=vec3(1.4,.62,.24)*pow(max(0.,dot(back,sunset)),26.)+vec3(3.,1.7,.8)*pow(max(0.,dot(back,sunset)),380.);
 col+=air*mix(vec3(fresnel*.62),metal*.55,gild)*worn*smoothstep(.0,.03,joint);
 // Light from the lamps along both sides.
 for(int i=0;i<3;i++){
  vec2 k=vec2(8.35-.62*float(i),float(i)*-3.1-1.4);
  float glowing=exp(-.5*dot(vec2(abs(p.x),p.y)-k,vec2(abs(p.x),p.y)-k));
  col+=vec3(.5,.17,.04)*glowing*(.75+.12*sin(clock*7.+float(i)*2.))*(.3+stone*4.);
 }
 vec2 drift=p*.15+vec2(clock*.02,0.);
 float bank=clouds(drift+.7*clouds(drift*1.8-clock*.01));
 vec3 mist=mix(vec3(.17,.07,.15),vec3(.95,.5,.3),smoothstep(.3,.74,bank));
 col=mix(col,mist,smoothstep(9.95,10.05,r));
 `,
	9: `
 float r=length(p),a=atan(p.y,p.x);
 vec3 eye=vec3(p.x,0.,p.y)-cameraPosition;
 float far=length(eye),fine=1.-smoothstep(9.,26.,far);
 // Worn slabs in rings, split by cracks that follow no joint.
 float ring=floor(r/1.4),count=5.+6.*ring,slab=a*count/6.2831853+.37*ring;
 float own=hash(vec2(ring,floor(slab)));
 float joint=min(abs(fract(slab)-.5)*r*6.2831853/count,abs(fract(r/1.4+.5)-.5)*1.4);
 float torn=grain(p*2.7)*.5+grain(p*7.)*.22;
 float crack=abs(clouds(p*.55+torn*.35)-.5)+.02*step(.6,own);
 // A chart of the sky: orbits, and stars that lines join along each ring.
 float orbit=min(min(abs(r-1.55),abs(r-1.72)),min(min(abs(r-3.3),abs(r-5.15)),min(abs(r-6.95),min(abs(r-7.12),abs(r-8.42)))));
 float chart=1e3,stars=1e3;
 for(int k=0;k<3;k++){
  float mid=2.5+1.76*float(k),n=7.+5.*float(k),cell=floor(a*n/6.2831853+.5);
  vec2 last;
  for(int j=-1;j<=2;j++){
   float id=mod(cell+float(j)-1.,n);
   float b=(cell+float(j)-1.+.62*(hash(vec2(id,mid))-.5))*6.2831853/n,l=mid+1.15*(hash(vec2(id+40.,mid))-.5);
   vec2 at=l*vec2(cos(b),sin(b));
   vec2 ray=abs(p-at);float big=.55+.75*step(.7,hash(vec2(id+9.,mid)));
   stars=min(stars,min(length(ray)-.045*big,max(ray.x*7.+ray.y,ray.y*7.+ray.x)*.75-.16*big));
   if(j>-1){vec2 e=at-last,w=p-last;
    if(hash(vec2(id+70.,mid))>.24)chart=min(chart,length(w-e*clamp(dot(w,e)/dot(e,e),0.,1.)));}
   last=at;
  }
 }
 // A band of signs near the edge.
 float seats=44.,seat=a*seats/6.2831853,sign=floor(seat);
 vec2 q=vec2((fract(seat)-.5)*r*6.2831853/seats,r-7.77);
 float glyph=1e3;
 for(int i=0;i<3;i++){
  float f=float(i)-1.;
  if(hash(vec2(sign,f+3.))>.3)glyph=min(glyph,length(vec2(max(0.,abs(q.x-.1*(hash(vec2(sign,f))-.5))-.22),q.y-f*.24)));
  if(hash(vec2(sign,f+13.))>.45)glyph=min(glyph,length(vec2(q.x-f*.2,max(0.,abs(q.y-.12*f)-.24))));
 }
 float dial=length(p)<1.55?min(abs(max(abs(p.x)+abs(p.y),0.)-1.2),min(abs(r-.42),abs(max(abs(p.x),abs(p.y))-.85))):1e3;
 float cut=min(min(orbit*1.3,dial),min(chart*1.5,min(glyph,max(stars,0.)*2.2)));
 float groove=smoothstep(.05,.018,cut)*step(r,9.);
 // The chart breathes, and wakes where a blow lands.
 float power=.32+.1*sin(clock*.8-r*1.4)+.5*pow(.5+.5*sin(clock*.55-r*.8),8.);
 float blow=smoothstep(.66,.7,phase)*(1.-smoothstep(.74,.96,phase)),reach=length(p-impact),wave=15.*(phase-.67);
 power+=blow*(1.1*exp(-reach*.35)+1.3*exp(-pow(reach-wave,2.)*1.6));
 power+=.35*smoothstep(.05,.4,phase)*(1.-smoothstep(.42,.6,phase))*exp(-abs(r-4.)*.2);
 vec3 stone=mix(vec3(.036,.04,.06),vec3(.15,.155,.19),n)*(.65+.6*own)*mix(vec3(1.),vec3(1.14,1.,.84),step(.6,hash(vec2(ring+7.,floor(slab)))));
 float moss=smoothstep(.5,.72,clouds(p*1.1+7.)+.25*(1.-smoothstep(0.,.12,joint)));
 stone=mix(stone,vec3(.03,.105,.085)*(.6+.9*grain(p*19.)),moss*.7);
 stone*=.75+.35*grain(p*23.)*fine;
 float sharp=fwidth(crack)*1.2+.0015,split=mix(1.,smoothstep(.002,.002+sharp+.006,crack),fine);
 float gap=smoothstep(.006,.045,joint);
 float height=.014*gap+.004*split-.016*groove+.006*moss*grain(p*17.);
 vec2 dx=dFdx(p),dy=dFdy(p);float det=dx.x*dy.y-dx.y*dy.x;
 vec2 slope=vec2(dy.y*dFdx(height)-dx.y*dFdy(height),dx.x*dFdy(height)-dy.x*dFdx(height))/(abs(det)<1e-7?1e-7:det);
 slope=clamp(slope,-.6,.6)*fine+(vec2(grain(p*3.1),grain(p*3.1+7.))-.5)*.08*(own+.4);
 vec3 normal=normalize(vec3(-slope.x,1.,-slope.y)),look=eye/far;
 vec3 moon=normalize(vec3(-.45,.6,-.66));
 col=stone*(.35+1.15*max(0.,dot(normal,moon)))*(.22+.78*gap)*(.42+.58*split);
 // Rain left shallow pools that hold the sky.
 float level=clouds(p*.42+21.)+.02*(grain(p*6.)-.5);
 float pool=smoothstep(.585,.6,level)*(1.-smoothstep(8.6,9.3,r)),shore=smoothstep(.5,.59,level)*(1.-pool);
 vec3 calm=normalize(vec3((grain(p*5.+clock*.5)-.5)*.02,1.,(grain(p*5.+9.-clock*.4)-.5)*.02));
 vec3 back=reflect(look,normalize(mix(normal,calm,pool)));back.y=abs(back.y);
 float fresnel=.04+.96*pow(1.-max(0.,dot(-look,calm)),4.);
 vec3 air=mix(vec3(.16,.32,.62),vec3(.02,.025,.09),smoothstep(.02,.5,back.y));
 float toward=dot(back,normalize(vec3(.3,.42,-1.)));
 air+=vec3(1.3,1.6,2.)*mix(pow(max(0.,toward),24.)*.35,.3*smoothstep(.9986,.9995,toward)+.16*pow(max(0.,toward),60.)*(.5+grain(p*vec2(5.,16.)+clock*.6)),pool);
 vec2 sparkle=back.xz/(.3+back.y)*34.;
 air+=vec3(.7,.85,1.)*step(.985,hash(floor(sparkle)))*smoothstep(.35,.05,length(fract(sparkle)-.5))*pool;
 col*=1.-.45*shore;
 col=mix(col,col*.3,pool)+air*fresnel*mix(.4,1.,pool);
 vec3 hue=mix(vec3(.2,.72,1.),vec3(.6,.42,1.),smoothstep(3.,8.5,r));
 col+=hue*power*(groove*.85+.05/(1.+cut*cut*420.)*step(r,9.2))+vec3(.9,1.,1.)*power*(1.5*smoothstep(.02,.0,stars)+.5*exp(-max(0.,stars)*13.))*step(r,9.);
 col+=hue*blow*exp(-reach*.55)*(1.-split)*1.6;
 // Blue fire from the lamps along the edge.
 for(int i=0;i<3;i++){
  float b=1.5708-(.57+.315*float(i));vec2 k=8.75*vec2(cos(b),-sin(b));
  vec2 w=vec2(abs(p.x),p.y)-k;
  col+=vec3(.06,.26,.62)*exp(-.55*dot(w,w))*(.8+.14*sin(clock*8.+float(i)*2.))*(.25+stone*7.);
 }
 // Past the kerb lies a sea of mist with stars in it.
 vec2 drift=p*.14+vec2(clock*.018,0.);
 float bank=clouds(drift+.7*clouds(drift*1.8-clock*.01));
 vec3 mist=mix(vec3(.012,.016,.06),mix(vec3(.1,.2,.5),vec3(.26,.14,.46),grain(p*.09)),smoothstep(.32,.76,bank));
 vec2 deep=p*2.2;float own2=hash(floor(deep));
 mist+=vec3(.7,.85,1.)*step(.95,own2)*smoothstep(.16,.0,length(fract(deep)-.5))*(.6+.4*sin(clock*2.+own2*99.))*(1.-smoothstep(.45,.7,bank));
 col=mix(col,mist,smoothstep(9.95,10.05,r+.16*(torn-.36)));
 `,
};

export function ground(
	scene: T.Scene,
	index: number,
	horizon: number,
	clock: T.IUniform<number>,
) {
	const phase = { value: 0 },
		impact = { value: new T.Vector2() };
	const floor = new T.Mesh(
		new T.CircleGeometry(64, 64),
		new T.ShaderMaterial({
			uniforms: {
				clock,
				phase,
				impact,
				horizon: { value: new T.Color(horizon) },
			},
			vertexShader: `varying vec2 p;
 void main(){p=vec2(position.x,-position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
			fragmentShader: `varying vec2 p;
 uniform float clock,phase;
 uniform vec2 impact;
 uniform vec3 horizon;
 ${noise}
 float grid(vec2 p){
 vec2 g=abs(fract(p+.5)-.5);
 return min(g.x,g.y);
 }
 void main(){
 float n=clouds(p*1.9);
 vec3 col;
 ${surfaces[index]}
 gl_FragColor=vec4(mix(col,horizon,smoothstep(9.,54.,length(p))),1.);
 #include <colorspace_fragment>
 }`,
		}),
	);
	floor.rotation.x = -Math.PI / 2;
	scene.add(floor);
	return (t: number, target: T.Vector3) => {
		phase.value = t;
		impact.value.set(target.x, target.z);
	};
}
