/** Vertex shader for a quad oriented by its mesh transform. */
export const surface = `
varying vec2 p;
void main(){
 p=uv*2.-1.;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

/** Vertex shader for a camera-facing quad scaled by its mesh transform. */
export const billboard = `
varying vec2 p;
void main(){
 p=uv*2.-1.;
 vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);
 v.xy+=position.xy*length(modelMatrix[0].xyz);
 gl_Position=projectionMatrix*v;
}`;

/** Fragment body for `createSpell`: glow and horizontal streak at the head of the bolt. */
export const flare = `
 float r=length(p);
 float glow=exp(-r*5.)*(1.-smoothstep(.7,1.,r));
 float ray=exp(-abs(p.y)*125.)*max(0.,1.-abs(p.x));
 emitLight(glow*1.45+ray*.31,exp(-r*r*240.));
`;

/** Fragment body for `createSpell`: rotating casting seal. */
export const seal = `
 float r=length(p);
 float a=atan(p.y,p.x+.00001)+clockTime*.7;
 float delta=mod(a,1.047198)-.523599;
 float hex=r*cos(delta);
 float star=r*cos(mod(a+.523599,1.047198)-.523599);
 float ticks=stroke(sin(a*36.)*.032,.004)*smoothstep(.70,.74,r)*(1.-smoothstep(.81,.83,r));
 float marks=stroke(abs(r-.63)+abs(delta)*.32-.08,.011);
 float arcs=stroke(r-.94,.014)*smoothstep(-.25,.0,sin(3.*a-clockTime*5.));
 float rings=stroke(r-.86,.009)+arcs+ticks*.65+marks;
 rings+=stroke(hex-.46,.009)+stroke(star-.46,.009)+stroke(r-.33,.012);
 emitLight(rings*.78+exp(-abs(r-.83)*14.)*.23,rings*.21);
`;

/** Fragment body for `createSpell`: hexagonal ward with a ripple after impact. */
export const shield = `
 float r=length(p);
 vec2 grid=p*5.;
 vec2 cell=vec2(1.,1.73205);
 vec2 a=mod(grid,cell)-.5*cell;
 vec2 b=mod(grid+.5*cell,cell)-.5*cell;
 vec2 h=abs(dot(a,a)<dot(b,b)?a:b);
 float edge=max(h.x,dot(h,vec2(.5,.866025)));
 float wave=exp(-abs(r-age*3.5)*11.)*step(.00001,age);
 float rim=stroke(r-.96,.014)+stroke(r-.88,.005);
 float mesh=stroke(edge-.5,.009);
 float fill=.065+.18*r*r+wave*.55+exp(-abs(r-.96)*25.)*.35;
 emitLight((fill+mesh*(.25+wave)+rim*.7)*(1.-smoothstep(.98,1.,r)),rim*.32+wave*.17);
`;

/** Fragment body for `createSpell`: impact ring. */
export const shock = `
 float r=length(p);
 float a=atan(p.y,p.x+.00001);
 float d=r-.87+.013*sin(a*9.+clockTime*4.)+.009*sin(a*23.);
 float rim=stroke(d,.009)+.4*stroke(d+.075,.005);
 emitLight(rim*.72+.38*exp(-abs(d)*24.),.3*rim);
`;

// Extrude a strip perpendicular to its projected tangent, including for orbit views.
/** Vertex shader for a camera-facing strip along the curved path between the `source` and `target` uniforms. */
export const streamVertex = `
uniform vec3 source, target;
uniform float bend, startU, endU, width;
varying vec2 p;
void main(){
 float u=mix(startU,endU,uv.x);
 vec3 center=mix(source,target,u);
 center.y+=bend*sin(3.14159*u);
 vec3 tangent=target-source;
 tangent.y+=bend*3.14159*cos(3.14159*u);
 vec4 v=viewMatrix*vec4(center,1.);
 vec3 axis=mat3(viewMatrix)*tangent;
 vec2 projected=axis.xy*v.z-axis.z*v.xy;
 vec2 side=normalize(vec2(-projected.y,projected.x)+vec2(.000001,0.));
 p=vec2(uv.x,uv.y*2.-1.);
 v.xy+=side*p.y*width;
 gl_Position=projectionMatrix*v;
}`;

/** Fragment body for `createSpell`: bolt trail or beam. */
export const stream = `
 float x=p.x;
 float taper=mix(.12+.88*x,.78+.16*sin(x*20.-clockTime*12.),beam);
 float y=p.y/taper;
 float phase=x*23.-clockTime*15.;
 float axis=y-.045*sin(phase)-beam*.047*sin(phase*3.1);
 float core=stroke(axis,.052+beam*.04);
 float strands=0.;
 for(int i=0;i<4;i++){
  float k=float(i);
  float wave=sin(phase*(.52+.11*k)+k*1.57);
  float line=y-wave*(.26+.13*k)-.055*sin(phase*2.+k);
  strands+=stroke(line,.009+.006*k)*(.56+.39*sin(phase+k*2.));
 }
 float fade=mix(smoothstep(.0,.38,x),1.,beam)*(1.-smoothstep(.89,1.,abs(p.y)));
 emitLight(fade*(core+strands*.86+exp(-abs(axis)*4.)*.84),fade*(core*.92+strands*.14));
`;

/** Vertex shader for instanced impact sparks, spread by instance ID and the `age` uniform. */
export const sparkVertex = `
uniform float age, size, beam;
varying vec2 p;
float hash(float x){return fract(sin(x*73.83+12.)*1873.8);}
void main(){
 float i=float(gl_InstanceID);
 float a=i*2.399963;
 float s=hash(i);
 vec3 dir=vec3(cos(a),sin(a),mix(.12,1.4,hash(i+100.)));
 float life=clamp(age*(.86+.75*hash(i+51.)),0.,1.);
 float distanceAlong=sqrt(life)*(.38+s*1.65)*size;
 vec3 v=(modelViewMatrix*vec4(dir*distanceAlong,1.)).xyz;
 vec3 axis=mat3(modelViewMatrix)*dir;
 vec2 tangent=normalize(axis.xy+vec2(.00001,0.));
 p=uv*2.-1.;
 v.xy+=(tangent*p.x*(.025+.17*s)+vec2(-tangent.y,tangent.x)*p.y*.019)*size*(1.-life);
 gl_Position=projectionMatrix*vec4(v,1.);
}`;

/** Fragment body for `createSpell`: one spark streak. */
export const spark = `
 float strength=max(0.,1.-abs(p.y))*(1.-p.x*p.x);
 emitLight(strength*1.6,strength*.72);
`;
