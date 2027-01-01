import { pieces } from "./skills/skill-geometry";
import type { PoolOptions } from "./skills/skill-pool";

/**
 * Sprites whose way is calculated from their age. `form` holds the size, the aspect, the additivity and the beat, the
 * fourth number of `place` the lift toward the camera, `fly` the velocity and the gravity, `clip` the first cell, the
 * number of cells, their speed and whether they repeat, `ways` the drag, the roll, the spin and the time to grow,
 * `ease` the sway, the rhythm and the time to go.
 */
export const atlasPool: PoolOptions = {
	capacity: 128,
	order: 2.2,
	extra: ["fly", "clip", "ways", "ease"],
	parts: () => pieces(0, 1),
	fade: 0.2,
	vertex: `
    void main() {
      float t = when.x, life = when.y;
      vAt = corner;
      vTint = tint;
      vShow = vec2(1.);
      vPart = vec4(0.);
      if (t < 0. || tint.w <= 0.) { hide(); return; }
      // Way under drag and gravity, exact at any time.
      float k = max(ways.x, 1e-3), slowed = (1. - exp(-k * t)) / k;
      vec3 at = place.xyz + fly.xyz * slowed;
      at.y -= fly.w * (t - slowed) / k;
      float wave = sin((t * ease.y + when.w) * TAU);
      float going = when.z;
      if (life > 0.) going = max(going, soft((t - life + ease.z) / max(ease.z, 1e-3)));
      float grown = ways.w > 0. ? spring(t / ways.w) : 1.;
      float size = form.x * .5 * grown * (1. - .45 * going) * (1. + form.w * wave);
      vShow.x = 1. - going;
      float step_ = floor(t * clip.z);
      vPart.x = clip.x + (clip.w > .5 ? mod(step_, clip.y) : min(step_, clip.y - 1.));
      vPart.y = 0.;
      vPart.z = form.z;
      // Sway to the sides of the picture, whatever way the camera looks.
      at += ease.x * wave * vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      face(at, corner * vec2(size * form.y, size), ways.y + ways.z * t, place.w);
      vShow.y = 1.;
    }
  `,
	fragment: `
    uniform sampler2D uAtlas;
    uniform vec2 uGrid;
    void main() {
      float cell = floor(vPart.x + .5);
      vec2 uv = vec2(mod(cell, uGrid.x), uGrid.y - 1. - floor(cell / uGrid.x)) + clamp(vAt * .5 + .5, .004, .996);
      vec4 seen = texture2D(uAtlas, uv / uGrid);
      if (seen.a < .004) discard;
      vec3 color = sRGBTransferEOTF(vec4(seen.rgb / seen.a, 1.)).rgb;
      paint(color * vTint.rgb, seen.a, vPart.z);
    }
  `,
};
