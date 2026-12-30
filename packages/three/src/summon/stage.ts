import * as T from "three";
import { billboard, surface } from "../duel-spell-shaders";
import type { Palette } from "../ultimate-palette";
import { coarser } from "./coarser";
import { sculpted } from "./figure";
import { ribbons } from "./ribbons";
import { noise } from "./spirit-shader";
import { vapour } from "./vapour";

/** One frame of a summoning. Everything drawn derives from it. */
export interface Cast {
	/** Phase from 0 to 1. The caster lets go at 0.42 and the blow lands at 0.68. */
	t: number;
	clock: number;
	/** Casting hand. */
	source: T.Vector3;
	/** Point of contact and the ground below it. */
	target: T.Vector3;
	foot: T.Vector3;
	/** Feet of the caster. */
	caster: T.Vector3;
	/** 1 when the attack flies towards +X, otherwise -1. */
	dir: number;
	opacity: number;
	/** The blow meets a rival ultimate, and nothing may pass the point of contact. */
	contested: boolean;
	miss: boolean;
}
export type Summon = (cast: Cast) => void;

export interface MarkState {
	at: T.Vector3;
	size: number;
	strength: number;
	/** Meaning is up to the mark, usually its age. */
	age?: number;
	spin?: number;
	color?: number;
	/** A second number for marks that come in several kinds. */
	kind?: number;
}

/**
 * Clouds, streams and ground marks for forms of any kind. The pools stay empty until a form draws.
 * `detail` is the share of the triangles that sculptures keep, for small screens and weak graphics cards.
 */
export function formStage(root: T.Group, detail = 1) {
	const layer = new T.Group();
	root.add(layer);
	const clouds = vapour(layer),
		streams = ribbons(layer);
	const clock = { value: 0 },
		opacity = { value: 1 };
	const marks: T.Mesh[] = [];
	/** A drawing on the ground, or facing the camera, from the body of a fragment shader. */
	function mark(code: string, { flat = true, additive = true } = {}) {
		const strength = { value: 0 },
			age = { value: 0 },
			tint = { value: new T.Color() },
			spin = { value: 0 },
			kind = { value: 0 };
		const mesh = new T.Mesh(
			new T.PlaneGeometry(2, 2),
			new T.ShaderMaterial({
				uniforms: { strength, age, tint, spin, kind, clock, opacity },
				transparent: true,
				depthWrite: false,
				side: T.DoubleSide,
				forceSinglePass: true,
				blending: additive ? T.AdditiveBlending : T.NormalBlending,
				vertexShader: flat ? surface : billboard,
				fragmentShader: `varying vec2 p;
uniform vec3 tint;uniform float strength,clock,age,opacity,spin,kind;
${noise}
float stroke(float d,float w){float aa=max(.0012,.7*fwidth(d));return 1.-smoothstep(w-aa,w+aa,abs(d));}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void emit(vec3 c,float a){gl_FragColor=vec4(c,clamp(a*strength,0.,1.)*opacity);}
void draw(vec2 p){${code}}
void main(){draw(turn(spin)*p);}`,
			}),
		);
		mesh.renderOrder = flat ? 2 : 9;
		if (flat) mesh.rotation.x = -Math.PI / 2;
		mesh.visible = false;
		marks.push(mesh);
		layer.add(mesh);
		return (state: MarkState) => {
			mesh.visible = state.strength > 0.003 && state.size > 0.003;
			mesh.position.copy(state.at);
			mesh.scale.setScalar(state.size);
			spin.value = state.spin ?? 0;
			strength.value = state.strength;
			age.value = state.age ?? 0;
			kind.value = state.kind ?? 0;
			tint.value.setHex(state.color ?? 0xffffff, T.LinearSRGBColorSpace);
		};
	}
	return {
		layer,
		clouds,
		streams,
		mark,
		/** Build a shape once for every stage of this detail. */
		sculpted: (name: string, build: () => T.BufferGeometry) =>
			detail < 1
				? sculpted(`${name} at ${detail}`, () => coarser(build(), detail))
				: sculpted(name, build),
		begin(cast: Pick<Cast, "clock" | "opacity">) {
			layer.visible = true;
			for (const child of layer.children)
				if (child instanceof T.Group) child.visible = false;
			for (const mesh of marks) mesh.visible = false;
			clock.value = cast.clock;
			opacity.value = cast.opacity;
			clouds.begin(cast.clock, cast.opacity);
			streams.begin(cast.clock, cast.opacity);
		},
	};
}
export type FormStage = ReturnType<typeof formStage>;

/** Shared tools of the summoned forms. The palette hides every direct child of `root` that is not one of its pools. */
export const summonStage = (root: T.Group, fx: Palette) => ({
	...formStage(root),
	fx,
});
export type SummonStage = ReturnType<typeof summonStage>;
