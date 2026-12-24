import { Color, type ColorRepresentation, MeshStandardMaterial } from "three";
import { beside } from "./material-patch";

/** Tape on a panel: none, half a strip along the free edge of a flap, or its end on the wall below. */
export const tape = { none: 0, seam: 1, end: 2 } as const;

const vertex = `
  /** Width, height and thickness in meters, and the tape. */
  attribute vec4 panel;
  varying vec3 vPanelAt, vPanelSide;
  flat varying vec4 vPanel;
`;
const fragment = `
  varying vec3 vPanelAt, vPanelSide;
  flat varying vec4 vPanel;
  uniform vec3 uOutside, uInside, uTape;
  uniform float uTapeWidth;
  float panelTape() {
    if (vPanelSide.z < .5 || vPanel.w < .5) return 0.;
    float soft = max(fwidth(vPanelAt.x) + fwidth(vPanelAt.y), 1e-5);
    float down = vPanel.y * .5 - vPanelAt.y;
    // The end that was torn off is a little ragged.
    float ragged = .06 * uTapeWidth * sin(vPanelAt.x / uTapeWidth * 21.);
    float over = vPanel.w < 1.5
      ? uTapeWidth * .5 - down + ragged * .5
      : min(uTapeWidth * .5 - abs(vPanelAt.x), uTapeWidth * 1.15 - down + ragged);
    return clamp(.5 + over / soft, 0., 1.);
  }
  vec3 panelColor(float taped) {
    vec3 at = vPanelAt;
    if (abs(vPanelSide.z) < .5) {
      // The cut edge shows the wave between the two sheets.
      float along = abs(vPanelSide.x) > .5 ? at.y : at.x;
      float across = at.z / vPanel.z;
      float phase = along / vPanel.z * 3.6;
      float wave = 1. - smoothstep(.1, .24, abs(across - .3 * sin(phase)));
      float sheet = smoothstep(.36, .42, abs(across));
      float detail = 1. - smoothstep(1., 2.6, fwidth(phase));
      return uInside * mix(.72, mix(.5, 1.12, max(wave, sheet)), detail);
    }
    vec3 color = vPanelSide.z > 0. ? uOutside : uInside;
    vec2 rim = vPanel.xy * .5 - abs(at.xy);
    // Worn edges are a little lighter, and faint lines tell of the wave inside.
    float worn = 1. - smoothstep(0., vPanel.z * .8, min(rim.x, rim.y));
    float line = at.x / vPanel.z * 2.2;
    float faint = 1. - smoothstep(.6, 1.6, fwidth(line));
    color *= 1. + .1 * worn + .025 * sin(line) * faint;
    return mix(color, uTape, taped);
  }
`;

/** Colors of the cardboard. */
export interface PanelColors {
	color: ColorRepresentation;
	insideColor: ColorRepresentation;
	tapeColor: ColorRepresentation;
}

/** Lit material of cardboard panels. Their unit box has its outer side at +Z. The caller disposes it. */
export function panelMaterial(
	colors: PanelColors,
	tapeWidth: number,
): MeshStandardMaterial {
	const material = new MeshStandardMaterial({ roughness: 0.88 });
	const uniforms = {
		uOutside: { value: new Color(colors.color) },
		uInside: { value: new Color(colors.insideColor) },
		uTape: { value: new Color(colors.tapeColor) },
		uTapeWidth: { value: tapeWidth },
	};
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms);
		shader.vertexShader = beside(
			beside(shader.vertexShader, "common", { after: vertex }),
			"begin_vertex",
			{
				after:
					"vPanel = panel; vPanelAt = position * panel.xyz; vPanelSide = normal;",
			},
		);
		shader.fragmentShader = beside(
			beside(
				beside(shader.fragmentShader, "common", { after: fragment }),
				"color_fragment",
				{
					after:
						"float taped = panelTape();\ndiffuseColor.rgb *= panelColor(taped);",
				},
			),
			"roughnessmap_fragment",
			{ after: "roughnessFactor = mix(roughnessFactor, .38, taped);" },
		);
	};
	material.customProgramCacheKey = () => "genavfx-parcel-panel";
	return material;
}
