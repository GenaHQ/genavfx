import { beside, type ShaderText } from "./material-patch";

/** Chunks that `editXray` stands on. All lit and unlit mesh materials of Three.js have them. */
export const xrayChunks = {
	vertex: ["common", "project_vertex"],
	fragment: ["common", "opaque_fragment"],
} as const;

const varyings = `
  varying vec3 vXrayAt, vXrayNormal, vXrayView;
`;
const place = `
  {
    vec4 xrayAt = vec4(transformed, 1.);
    vec3 xrayNormal = normal;
    #ifdef USE_SKINNING
      xrayNormal = objectNormal;
    #endif
    #ifdef USE_BATCHING
      mat3 xrayBatch = mat3(batchingMatrix);
      xrayNormal = xrayBatch * (xrayNormal / vec3(dot(xrayBatch[0], xrayBatch[0]), dot(xrayBatch[1], xrayBatch[1]), dot(xrayBatch[2], xrayBatch[2])));
      xrayAt = batchingMatrix * xrayAt;
    #endif
    #ifdef USE_INSTANCING
      mat3 xrayTurn = mat3(instanceMatrix);
      xrayNormal = xrayTurn * (xrayNormal / vec3(dot(xrayTurn[0], xrayTurn[0]), dot(xrayTurn[1], xrayTurn[1]), dot(xrayTurn[2], xrayTurn[2])));
      xrayAt = instanceMatrix * xrayAt;
    #endif
    vXrayAt = (modelMatrix * xrayAt).xyz;
    vXrayNormal = normalMatrix * xrayNormal;
    vXrayView = isOrthographic ? vec3(0., 0., 1.) : -mvPosition.xyz;
  }
`;
const glass = `
  ${varyings}
  uniform vec3 uXrayCenter, uXrayRim;
  /** Meters covered, width of the soft edge, power of the rims, opacity of the bodies. */
  uniform vec4 uXrayShape;
  /** Presence of the glass, light of the moving ring, 0–1 once the ring has arrived. */
  uniform vec3 uXrayState;
  /** Highest opacity of dark print, and the least opacity that is drawn while glass writes depth. */
  uniform vec2 uXrayPrint;
  vec4 xrayGlass(vec4 solid, vec3 base) {
    vec3 normal = normalize(vXrayNormal);
    float rim = pow(1. - min(1., abs(dot(normal, normalize(vXrayView)))), uXrayShape.z);
    // One over the radius of the surface: rounded edges of a box turn fast, its sides do not.
    float bend = length(fwidth(normal)) / max(length(fwidth(vXrayAt)), 1e-6);
    rim = max(rim, .85 * smoothstep(2.5, 7., bend));
    // Dark print stays as a drawing.
    float ink = uXrayPrint.x * (1. - smoothstep(.05, .2, dot(base, vec3(.2126, .7152, .0722))));
    float body = uXrayShape.w * uXrayState.z;
    float alpha = 1. - (1. - body) * (1. - ink) * (1. - .8 * rim);
    vec3 color = mix(mix(solid.rgb, uXrayRim, .4), solid.rgb, ink / max(alpha, 1e-3));
    color = mix(color, uXrayRim, rim);
    float behind = uXrayShape.x - distance(vXrayAt, uXrayCenter);
    float level = smoothstep(0., uXrayShape.y, behind) * uXrayState.x;
    vec4 shown = mix(solid, vec4(color, alpha * solid.a), level);
    float ring = 4. * level * (1. - level) * uXrayState.y;
    shown = mix(shown, vec4(uXrayRim * 1.25, solid.a), ring * .9);
    // Glass still writes depth while the ring moves. Only its lines may do so, or it would hide what is behind it.
    if (level > 0. && shown.a < mix(uXrayPrint.y, .004, uXrayState.z)) discard;
    return shown;
  }
`;
/** Runs after the color has its final alpha, so a shader that was built for a solid material can show glass. */
const show = `
  if (uXrayState.x > 0.) gl_FragColor = xrayGlass(gl_FragColor, diffuseColor.rgb);
`;

/** Let a mesh shader turn to glass near a point. With `uXrayState.x` at 0 it draws the same picture as before. */
export function editXray(shader: ShaderText): void {
	const { vertexShader, fragmentShader } = shader;
	shader.vertexShader = beside(
		beside(vertexShader, "common", { after: varyings }),
		"project_vertex",
		{ after: place },
	);
	shader.fragmentShader = beside(
		beside(fragmentShader, "common", { after: glass }),
		"opaque_fragment",
		{ after: show },
	);
}
