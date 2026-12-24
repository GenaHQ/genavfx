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

export function sky(
	scene: T.Scene,
	horizon: number,
	zenith: number,
	sun: number,
	clock: T.IUniform<number>,
	/** Rays and towers of cloud round the setting sun. */
	grand = false,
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
		grand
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
 color+=sun*(.035/(r+.022)+.9*(1.-smoothstep(.05,.052,r)))*(1.-.7*smoothstep(.45,.8,c));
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
