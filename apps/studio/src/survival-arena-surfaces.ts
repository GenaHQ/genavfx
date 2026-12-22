import * as T from "three";

const noise = `
float hash(vec2 p){
 vec3 q=fract(p.xyx*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float grain(vec2 p){
 vec2 a=floor(p),b=fract(p);
 b=b*b*(3.-2.*b);
 return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
 mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
}
float vein(vec2 p){
 return .5*grain(p)+.3*grain(p*2.68)+.15*grain(p*6.1)+.05*grain(p*16.);
}
float line(float d,float width){
 float f=max(fwidth(d)*.58,.0001);
 return 1.-smoothstep(width-f,width+f,abs(d));
}
`;

export function celestialSurfaces(scene: T.Scene, clock: T.IUniform<number>) {
	const dome = new T.Mesh(
		new T.SphereGeometry(55, 32, 24),
		new T.ShaderMaterial({
			side: T.BackSide,
			depthWrite: false,
			uniforms: { clock },
			vertexShader: `varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w;}`,
			fragmentShader: `
 varying vec3 ray;
 uniform float clock;
 ${noise}
 void main(){
 vec3 d=normalize(ray);
 vec2 p=d.xz/(.19+abs(d.y));
 vec2 s=d.xy*190.;
 vec2 q=d.xy-vec2(.168,.138);
 float r=length(q)+step(0.,d.z);
 float a=atan(q.y,q.x+.0001);
 float cloud=vein(1.32*p+vec2(clock*.015,0.));
 vec3 sky=mix(vec3(.089,.289,.299),vec3(.004,.016,.058),smoothstep(-.1,.29,d.y));
 sky+=vec3(.02,.12,.14)*smoothstep(.37,.91,cloud);
 float curtain=grain(vec2(d.x*7.+clock*.023,d.z*3.));
 sky+=vec3(.006,.097,.074)*exp(-abs(d.y-.21-.12*curtain)*13.)*(.44+grain(vec2(d.x*86.+clock*.24,d.y*1.2)));
 sky+=step(.982,hash(floor(s)))*exp(-length(fract(s)-.5)*8.)*1.75;
 sky+=vec3(.19,.68,.78)*exp(-r*9.);
 sky+=vec3(.76,.94,.93)*(1.-smoothstep(.056,.057,r))*(.72+.43*vein(q*91.));
 float lace=line(r-.074,.0006)+line(r-.082,.0003)+line(r-.09,.00045)*step(.84,cos(48.*a));
 sky+=vec3(.86,.72,.38)*lace*.6;
 gl_FragColor=vec4(sky,1.);
 #include <colorspace_fragment>
 }`,
		}),
	);
	dome.renderOrder = -12;
	const slab = new T.Mesh(
		new T.CircleGeometry(14.55, 128),
		new T.ShaderMaterial({
			uniforms: { clock },
			vertexShader: `varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
			fragmentShader: `varying vec2 p;
 uniform float clock;
 ${noise}
 void main(){
 float r=length(p);
 float a=atan(p.y,p.x+.0001);
 float row=floor(r/1.48);
 float count=8.+row*4.;
 float sector=(a/6.2831853+.5)*count+row*.5;
 float chip=vein(p*6.);
 float seam=min(abs(fract(r/1.48+.5)-.5)*1.48,abs(fract(sector)-.5)*r*6.28/count)+.055*(chip-.5);
 float stria=vein(mat2(1.1,.5,-.6,2.)*p+chip*.2);
 float tile=hash(vec2(row,floor(sector+.5)));
 vec3 stone=mix(vec3(.009,.015,.033),vec3(.059,.119,.148),.5*stria+.32*chip+.18*tile);
 stone*=.74+.26*grain(p*34.);
 stone+=.054*line(seam-.028,.008)*chip;
 stone*=.25+.75*smoothstep(.003,.027,seam);
  // Chiselled facets on either side of a worn joint.
 float lip=line(seam-.043,.014);
 stone+=vec3(.029,.042,.049)*lip*(.55+chip);
 stone*=1.-.19*line(seam-.065,.012);
 float wave=.5+.5*cos(16.*a);
 float petal=line(r-.44-.66*wave,.017)*smoothstep(.43,.66,r);
 float bezel=line(r-.386,.021)+line(r-1.193,.015)+line(r-1.273,.009);
 stone+=vec3(.31,.176,.066)*(petal+bezel)*(.49+.46*chip);
 // Braided metalwork around the outer course.
 float braid=abs(r-8.88)-.173*abs(sin(48.*a));
 stone+=vec3(.167,.107,.046)*line(braid,.021)*(.45+.55*chip);
 stone+=vec3(.018,.054,.059)*line(r-8.88,.239);
 // Eight compass blades with paired, offset short points.
 float angle=mod(a+.19634954,.39269908)-.19634954;
 float lengthTip=2.88+1.21*step(0.,cos(a*8.));
 float edge=abs(sin(angle))*r-.085*(lengthTip-r);
 float blade=(line(edge,.021)+.33*step(edge,0.)*step(angle,0.))*smoothstep(1.45,1.56,r);
 float rings=line(r-1.48,.036)+line(r-1.63,.014)+line(r-4.37,.028)+line(r-4.54,.009);
 rings+=.52*line(r-8.88,.022)+line(r-12.98,.042)+line(r-11.84,.03)+line(r-12.02,.011);
 float ticks=step(.92,cos(a*128.))*(line(r-4.22,.081)+line(r-12.82,.07));
 vec2 sigil=vec2((fract(a*64./6.2831853+.5)-.5)*1.23,r-12.43);
 float rune=line(abs(sigil.x)+abs(sigil.y)*.78-.235,.025)+line(sigil.x,.02)*step(abs(sigil.y),.34);
 float script=rune*step(abs(sigil.y),.35);
 float border=exp(-abs(r-13.)*6.);
 vec3 gold=vec3(.87,.49,.156);
 stone+=gold*((rings+blade+ticks)*(.23+.55*chip)+script*(.58+.28*cos(a*4.-clock))+.3*border);
 stone+=vec3(.01,.06,.07)*exp(-abs(r-4.45)*3.);
 // Reflected fire on the paving under the perimeter braziers.
 float f=mod(a+.26179939,.52359878)-.26179939;
 float light=length(vec2(r-13.94,r*f));
 stone+=vec3(.75,.177,.015)*exp(-light*1.28)*(.65+.35*chip+.06*sin(clock*6.+a*5.));
 gl_FragColor=vec4(stone,1.);
 #include <colorspace_fragment>
 }`,
		}),
	);
	slab.rotation.x = -Math.PI / 2;
	scene.add(dome, slab);
}
