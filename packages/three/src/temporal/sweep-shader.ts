import {
	type IUniform,
	type Material,
	ShaderMaterial,
	type WebGLProgramParametersWithUniforms,
} from "three";

const declarations = `
  uniform mat4 uSweepRoot;
  uniform vec3 uSweepAxis, uSweepSeed, uSweepEdge;
  uniform vec2 uSweepRange;
  uniform float uSweepLimit, uSweepFlip, uSweepDissolve, uSweepWidth, uSweepCells;
  varying vec3 vSweepAt;
  float sweepHash(vec3 p) {
    p = fract(p * .3183099 + .1);
    p *= 17.;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float sweepNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(
      mix(mix(sweepHash(i), sweepHash(i + vec3(1., 0., 0.)), f.x),
          mix(sweepHash(i + vec3(0., 1., 0.)), sweepHash(i + vec3(1., 1., 0.)), f.x), f.y),
      mix(mix(sweepHash(i + vec3(0., 0., 1.)), sweepHash(i + vec3(1., 0., 1.)), f.x),
          mix(sweepHash(i + vec3(0., 1., 1.)), sweepHash(i + vec3(1., 1., 1.)), f.x), f.y), f.z);
  }
  /** Distance to the moving limit, in shares of the object. Negative parts are hidden. */
  float sweepDistance() {
    vec3 d = vSweepAt - uSweepRoot[3].xyz;
    vec3 local = vec3(
      dot(d, uSweepRoot[0].xyz) / dot(uSweepRoot[0].xyz, uSweepRoot[0].xyz),
      dot(d, uSweepRoot[1].xyz) / dot(uSweepRoot[1].xyz, uSweepRoot[1].xyz),
      dot(d, uSweepRoot[2].xyz) / dot(uSweepRoot[2].xyz, uSweepRoot[2].xyz));
    float noise = clamp(sweepNoise(local * uSweepCells + uSweepSeed), 0., 1.);
    float along = (dot(local, uSweepAxis) - uSweepRange.x) / uSweepRange.y;
    float at = mix(clamp(along, 0., 1.) + (noise - .5) * .08, noise, uSweepDissolve);
    return (at - uSweepLimit) * uSweepFlip;
  }
`;
const place = `
  {
    vec4 sweepAt = vec4(transformed, 1.);
    #ifdef USE_BATCHING
      sweepAt = batchingMatrix * sweepAt;
    #endif
    #ifdef USE_INSTANCING
      sweepAt = instanceMatrix * sweepAt;
    #endif
    vSweepAt = (modelMatrix * sweepAt).xyz;
  }
`;
const vertexHook = "#include <project_vertex>";
const fragmentHook = "#include <clipping_planes_fragment>";
const colorHook = "#include <opaque_fragment>";
const commonHook = "#include <common>";

/** Whether a mask can be put into a material. Shaders of the host need the chunks of Three.js. */
export function sweepable(material: Material): boolean {
	if (!(material instanceof ShaderMaterial)) return true;
	return (
		material.vertexShader.includes(vertexHook) &&
		material.vertexShader.includes(commonHook) &&
		material.fragmentShader.includes(fragmentHook) &&
		material.fragmentShader.includes(commonHook)
	);
}

/** Copy a material and mask the copy. Changes that the host makes to the shader of the original are kept. */
export function sweepCopy(
	original: Material,
	uniforms: Record<string, IUniform>,
): Material {
	const copy = original.clone();
	copy.onBeforeCompile = (
		shader: WebGLProgramParametersWithUniforms,
		renderer,
	) => {
		original.onBeforeCompile.call(copy, shader, renderer);
		Object.assign(shader.uniforms, uniforms);
		shader.vertexShader = shader.vertexShader
			.replace(commonHook, `${commonHook}\nvarying vec3 vSweepAt;`)
			.replace(vertexHook, `${vertexHook}\n${place}`);
		shader.fragmentShader = shader.fragmentShader
			.replace(commonHook, `${commonHook}\n${declarations}`)
			.replace(
				fragmentHook,
				`${fragmentHook}\nfloat sweep = sweepDistance();\nif (sweep < 0.) discard;`,
			)
			.replace(
				colorHook,
				`outgoingLight += uSweepEdge * smoothstep(uSweepWidth, 0., sweep);\n${colorHook}`,
			);
	};
	copy.customProgramCacheKey = () =>
		`${original.customProgramCacheKey()}|genavfx-sweep`;
	return copy;
}
