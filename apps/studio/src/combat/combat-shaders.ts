// Project the authored tip samples into a camera-facing strip so thrusts keep
// their width even when blade motion and the blade itself are parallel.
export const streakVertex = `
attribute vec3 tangentPath;
uniform float width;
varying vec2 p;
void main(){
 vec4 v=viewMatrix*vec4(position,1.);
 vec3 dir=mat3(viewMatrix)*tangentPath;
 vec2 d=dir.xy*v.z-v.xy*dir.z;
 p=vec2(uv.x,uv.y*2.-1.);
 v.xy+=normalize(vec2(-d.y,d.x)+vec2(.000001,0.))*p.y*width;
 gl_Position=projectionMatrix*v;
}`;

export const streak = `
 float x=p.x;
 float y=p.y;
 float sweep=x*17.-clockTime*14.;
 float axis=.0;
 float threads=.0;
 float radius=.055;
 if(kind==0){
  // A pair of fine cutting edges separated by a crescent of flame.
  axis=.26*sin(3.14159*x);
  threads=stroke(y+axis,.024)+.48*stroke(y-axis-.12,.009);
 }else if(kind==1){
  float twist=sin(sweep)*.63*sin(3.14159*x);
  threads=stroke(abs(y)-abs(twist),.035)*.73;
 }else if(kind==2){
  axis=.045*sin(2.*sweep);
  radius=.15;
  threads=stroke(abs(y)-.45-.1*sin(sweep),.015)+.52*stroke(abs(y)-.61-.12*sin(sweep*1.43),.02);
 }else if(kind==3){
  threads=stroke(abs(y)-.52*(1.-x),.028);
 }else if(kind==4){
  float wave=abs(fract(x*5.+clockTime*3.)-.5)-.25;
  float tooth=abs(fract(x*13.-clockTime*4.)-.5)-.25;
  axis=(wave*1.65+tooth*.71)*sin(3.14159*x);
  threads=stroke(y-axis*.35+wave,.018)*.76;
 }else{
  axis=.11*sin(sweep);
  threads=stroke(abs(y)-.42-.17*cos(sweep),.04);
  radius=.14;
 }
 float core=stroke(y-axis,radius);
 float mask=smoothstep(0.,.45,x)*(1.-smoothstep(.8,1.,abs(y)));
 emitLight(mask*(core+threads+.54*exp(-abs(y-axis)*5.)),mask*(core*.72+threads*.21));
`;

export const fireball = `
 float r=length(p);
 float a=atan(p.y,p.x+.00001);
 float curl=sin(9.*a+clockTime*6.+r*17.)*.045+sin(17.*a-clockTime*11.)*.025;
 float edge=r-.54+curl;
 float corona=exp(-abs(edge)*10.);
 float disk=1.-smoothstep(.44,.56,r);
 float veins=.5+.5*sin(25.*r+curl*95.+clockTime*4.);
 emitLight((disk*(.65+.35*veins)+corona)*(1.-smoothstep(.8,1.,r)),disk*.35+corona*.37);
`;

// Turbulent pressure front from ground impacts. Angular noise stays locked to the floor.
export const pressure = `
 float r=length(p);
 float theta=atan(p.y,p.x+.00001);
 float ridges=sin(theta*12.+r*6.)*.039+sin(theta*27.-r*14.)*.023+sin(theta*51.+r*12.)*.01;
 float front=r+ridges-.81;
 float dust=exp(-abs(front)*11.)*(.63+.37*sin(theta*17.+r*24.));
 float seam=stroke(front,.012)+.38*stroke(front+.09,.006);
 float rays=pow(max(0.,cos(theta*20.+sin(theta*7.)*4.)),16.)*(1.-smoothstep(.25,.79,r));
 emitLight((dust*.37+seam*.46+rays*.45)*(1.-smoothstep(.89,1.,r)),dust*.16+seam*.1);
`;
