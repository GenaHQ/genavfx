import * as T from "three";
import { hash } from "../ultimate-palette";
import { gilt, light, plate, silk, v } from "./mirrored-selves-form";
import { pair, Sculpt } from "./sculpt";
import { type Ring, spike, surface } from "./sculpt-brush";

const { PI, sin, cos } = Math;

/** Height of the glass, which starts just above the plinth. */
const top = 2.2;
/** Pointed arch, from the foot of one side to the crown. */
const arch: readonly (readonly [z: number, y: number])[] = [
	[0.5, 0.14],
	[0.5, 0.6],
	[0.5, 1.08],
	[0.49, 1.48],
	[0.39, 1.82],
	[0.21, 2.03],
	[0.07, 2.13],
	[0, 2.27],
];

/** A standing mirror two metres tall. It faces +X, and its foot is the origin. */
export function mirrorFrame() {
	const s = new Sculpt();
	const outline = (grow: number, x: number, thick: number): Ring[] => {
		const half = arch.map(([z, y], i): Ring => {
			const crown = i / (arch.length - 1);
			return [
				x,
				y + grow * crown ** 2,
				z === 0 ? 0 : z + grow * (1 - 0.4 * crown),
				thick,
			];
		});
		return [
			...half,
			...half
				.slice(0, -1)
				.reverse()
				.map(([a, b, c, d]): Ring => [a, b, -c, d]),
		];
	};
	s.limb(
		outline(0.045, 0, 0.042),
		{ ...plate, cells: [18, 2] },
		{
			rows: 110,
			sides: 12,
			caps: [0.01, 0.01],
			up: v(1, 0, 0),
			profile: (u, a) => 1 + 0.12 * sin(u * 230 + a * 2),
		},
	);
	for (const [grow, x, thick, brush] of [
		[0.0, 0.026, 0.011, gilt],
		[0.095, 0.012, 0.013, gilt],
		[-0.016, 0.022, 0.0045, light],
	] as const)
		s.limb(outline(grow, x, thick), brush, {
			rows: 90,
			sides: 6,
			caps: [0, 0],
			up: v(1, 0, 0),
		});
	pair(s, () => {
		// Scrolls and long leaves climb the outside of the frame.
		for (let i = 0; i < 9; i++) {
			const u = 0.05 + i * 0.105;
			const at = u * (arch.length - 1);
			const k = Math.min(arch.length - 2, Math.floor(at));
			const [a, b] = [arch[k], arch[k + 1]];
			const z = a[0] + (b[0] - a[0]) * (at - k) + 0.1;
			const y = a[1] + (b[1] - a[1]) * (at - k);
			const lean = Math.max(0, (y - 1.3) / 1.0);
			for (const [turn, long] of [
				[0.35, 0.2],
				[1.05, 0.13],
			])
				s.leaf(
					{
						base: v(0, y, z),
						along: v(0.1, cos(turn - lean * 0.9), sin(turn - lean * 0.9)),
						face: v(1, 0, 0),
						length: long * (1.15 - 0.3 * lean),
						width: 0.024,
						curl: turn > 1 ? 0.35 : -0.3,
						bend: 0.12,
						fold: 0.55,
						rows: 8,
					},
					i % 2 ? plate : gilt,
				);
		}
		s.blob(v(0.01, 1.5, 0.6), v(0.024, 0.034, 0.024), light, 8, 12);
		// Feet like claws.
		for (const x of [1, -1])
			s.limb(
				[
					[0, 0.15, 0.46, 0.045],
					[0.09 * x, 0.1, 0.49, 0.035],
					[0.19 * x, 0.03, 0.52, 0.024],
					[0.25 * x, 0.045, 0.53, 0.01],
				],
				gilt,
				{ rows: 14, sides: 9 },
			);
	});
	s.limb(
		[
			[0, 0.12, -0.56, 0.05],
			[0, 0.1, -0.2, 0.062],
			[0, 0.1, 0.2, 0.062],
			[0, 0.12, 0.56, 0.05],
		],
		{ ...plate, cells: [6, 2] },
		{ rows: 30, sides: 14, caps: [0.04, 0.04] },
	);
	// An eye of light in a crown of blades.
	s.blob(v(0.035, 2.33, 0), v(0.028, 0.055, 0.04), light, 10, 14);
	for (let i = 0; i < 9; i++) {
		const a = (i / 8 - 0.5) * 2.6;
		s.leaf(
			{
				base: v(0.012, 2.33 + 0.03 * cos(a), 0.045 * sin(a)),
				along: v(0, cos(a), sin(a)),
				face: v(1, 0, 0),
				length: 0.25 - 0.022 * Math.abs(i - 4),
				width: 0.021,
				fold: 0.6,
				outline: spike,
				rows: 6,
			},
			i % 2 ? plate : gilt,
		);
	}
	return s.build();
}

/** A splinter of looking-glass, bright along its broken edge. */
export function mirrorShard() {
	const s = new Sculpt();
	const corners = [0, 1.1, 2.3, 3.6, 5.1].map((a, i) => {
		const r = 0.55 + 0.45 * hash(i * 3 + 1);
		return [r * cos(a), r * sin(a) * 0.62] as const;
	});
	const edge = (w: number, out: T.Vector3, size: number, y: number) => {
		const at = (w % 1) * corners.length;
		const k = Math.floor(at);
		const [a, b] = [corners[k], corners[(k + 1) % corners.length]];
		return out.set(
			size * (a[0] + (b[0] - a[0]) * (at - k)),
			y,
			size * (a[1] + (b[1] - a[1]) * (at - k)),
		);
	};
	for (const face of [1, -1])
		s.patch(
			3,
			10,
			(u, w, out) => {
				const rim = u > 0.7;
				edge(face > 0 ? w : 1 - w, out, u, face * (rim ? 0 : 0.03));
			},
			{
				color: (u) => silk(0.6 - 0.6 * u),
				pattern: surface.steel,
				cells: [1, 1],
				gloss: 1,
				glow: (u) => 0.12 + 0.95 * u ** 4,
			},
		);
	return s.build();
}

export interface Glass {
	/** Foot, facing and height of the mirror. */
	place: T.Matrix4;
	color: number;
	/** How far the glass has filled the frame, 0 to 1. */
	filled: number;
	/** Seconds-like age of the ripple that a passing body leaves. */
	ripple: number;
	/** 0 whole, 1 fallen to pieces. */
	broken: number;
	strength: number;
}

const vertexShader = `varying vec2 at;varying vec3 eye;varying vec3 face;
void main(){at=position.zy;vec4 m=modelViewMatrix*vec4(position,1.);eye=-m.xyz;
face=normalMatrix*vec3(1.,0.,0.);gl_Position=projectionMatrix*m;}`;
const fragmentShader = `varying vec2 at;varying vec3 eye;varying vec3 face;
uniform vec3 tint;uniform float clock,filled,ripple,broken,strength;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
 float x=clamp((at.y-1.42)/.78,0.,1.);
 float wide=.5*pow(1.-pow(x,1.6),.75);
 float inner=wide-abs(at.x);if(inner<0.||at.y<.1)discard;
 inner=min(inner,at.y-.1);
 // The glass fills from the bottom like water, with a bright line on top.
 float level=.1+filled*2.2+.03*sin(at.x*11.+clock*7.)*(1.-filled);
 if(at.y>level)discard;
 float line=exp(-(level-at.y)*22.)*(1.-smoothstep(.85,1.,filled));
 vec2 c=at-vec2(0.,1.05);float r=length(c);
 float wave=sin(r*34.-ripple*26.)*exp(-r*1.4)*exp(-ripple*2.6)*step(.001,ripple);
 vec2 q=at+normalize(c+1e-4)*wave*.045;
 float slant=q.x*.8+q.y*.55+.18*dot(normalize(eye),normalize(face));
 float sheen=pow(.5+.5*sin(slant*5.+clock*.5),12.)*.5+pow(.5+.5*sin(slant*13.+1.),20.)*.25;
 float depth=.12+.2*noise(q*vec2(3.,1.6)+vec2(0.,clock*.35))+.12*noise(q*9.-clock*.2);
 float star=step(.985,hash(floor(q*46.)))*(.5+.5*sin(clock*3.+q.x*90.));
 float rim=exp(-inner*17.);
 // Cracks run from the place where the body came through.
 float a=atan(c.y,c.x),crack=0.;
 if(broken>0.){
  float ray=abs(fract(a*2.0690+.35*noise(vec2(r*5.,floor(a*2.0690)*3.)))-.5);
  crack=smoothstep(.055/max(r,.12)*.12,.0,ray*.48)*step(r,broken*3.2);
  float web=abs(fract(r*4.6+.5*noise(vec2(a*3.,2.)))-.5);
  crack+=smoothstep(.05,.0,web)*step(r,broken*2.4)*step(.4,hash(vec2(floor(a*2.069),floor(r*4.6))));
 }
 vec3 color=tint*(depth+rim*.9+max(0.,wave)*1.3)+(tint*.5+.5)*(sheen+star*.6+line*1.6+crack*1.2);
 gl_FragColor=vec4(color*strength,1.);
}`;

/** The glass of all mirrors. It adds light, so whoever stands behind it stays visible. */
export function lookingGlass(layer: T.Object3D, count: number) {
	const group = new T.Group();
	layer.add(group);
	const sheet = new T.PlaneGeometry(1.04, top)
		.rotateY(PI / 2)
		.translate(0.004, top / 2 + 0.02, 0);
	const panes = Array.from({ length: count }, () => {
		const uniforms = {
			tint: { value: new T.Color() },
			clock: { value: 0 },
			filled: { value: 0 },
			ripple: { value: 0 },
			broken: { value: 0 },
			strength: { value: 0 },
		};
		const pane = new T.Mesh(
			sheet,
			new T.ShaderMaterial({
				uniforms,
				vertexShader,
				fragmentShader,
				transparent: true,
				depthWrite: false,
				side: T.DoubleSide,
				blending: T.AdditiveBlending,
			}),
		);
		pane.matrixAutoUpdate = false;
		pane.frustumCulled = false;
		pane.renderOrder = 5;
		group.add(pane);
		return { pane, uniforms };
	});
	return (clock: number, mirrors: readonly Glass[]) => {
		group.visible = mirrors.some(({ strength }) => strength > 0.004);
		for (const [i, { pane, uniforms }] of panes.entries()) {
			const { place, color, ...state } = mirrors[i];
			pane.visible = state.strength > 0.004 && state.filled > 0.001;
			pane.matrix.copy(place);
			pane.matrixWorldNeedsUpdate = true;
			uniforms.tint.value.set(color);
			uniforms.clock.value = clock;
			uniforms.filled.value = state.filled;
			uniforms.ripple.value = state.ripple;
			uniforms.broken.value = state.broken;
			uniforms.strength.value = state.strength;
		}
	};
}
