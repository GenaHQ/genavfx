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
