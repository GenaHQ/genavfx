import { strips } from "./skills/skill-geometry";
import type { PoolOptions } from "./skills/skill-pool";

/**
 * Waves as meshes. `form` holds the kind (crest 0, dome 1, pulse 2), the radius, the height and the width, the fourth
 * number of `place` where the wave begins as a share of the radius, and `edge` the second color and the lobes.
 */
export const shockwavePool: PoolOptions = {
	capacity: 24,
	order: 1.3,
	extra: ["edge"],
	parts: (level) => strips(0, 1, [40, 64, 96][level], 1, [5, 8, 12][level]),
	vertex: `
    varying vec3 vTurned;
    flat varying vec4 vEdge;
    void main() {
      float p = when.x / max(when.y, 1e-3), kind = form.x, size = form.y;
      vAt = vec2(corner.x, corner.y * .5 + .5);
      vPart = vec4(0., 0., kind, when.w);
      vTint = tint;
      vEdge = edge;
      vInk = vec4(size, form.z, form.w, p);
      // A wave that is ended early fades where it is.
      vShow = vec2(1. - when.z, 1.);
      vTurned = vec3(0., 1., 0.);
      if (when.x < 0. || p >= 1. || tint.w <= 0.) { hide(); return; }
      float yaw = corner.x * PI, v = vAt.y, far = size * mix(place.w, 1., rush(p));
      vec3 way = ahead(yaw);
      if (kind < .5) {
        // A half round profile that leans outward. It swells at the start and sinks at the end.
        float swell = soft(p / .16) * (1. - soft((p - .3) / .7));
        float hump = 1. + (edge.w > 0. ? .16 * cos(yaw * edge.w + when.w * TAU) : 0.);
        float high = form.z * swell * hump, wide = form.w * (.35 + .65 * swell) * hump * min(1., far / form.w);
        float a = v * PI, up = sin(a);
        float outward = far + cos(a) * wide * .5 + up * up * wide * .3;
        vTurned = normalize(way * cos(a) / max(wide * .5, .01) + vec3(0., up / max(high, .01), 0.));
        stand(place.xyz + way * outward + vec3(0., up * high + .02, 0.), .02);
      } else if (kind < 1.5) {
        float a = v * PI * .5;
        vTurned = way * cos(a) + vec3(0., sin(a), 0.);
        stand(place.xyz + vTurned * far, .02);
      } else {
        lie(place.xyz + way * max(0., far - v * form.w) + vec3(0., .03, 0.), .04);
      }
      vShow.y = 1.;
    }
  `,
	fragment: `
    varying vec3 vTurned;
    flat varying vec4 vEdge;
    void main() {
      begin();
      vec3 c = vTint.rgb, bright = vEdge.rgb, n = normalize(vTurned + vec3(0., 1e-5, 0.));
      float kind = vPart.z, p = vInk.w, v = vAt.y;
      if (kind < .5) {
        // Three flat tones and a bright crest line, like a wave in a comic.
        float lit = dot(n, normalize(vec3(-.35, .85, .5)));
        float soft_ = max(fwidth(lit), .02);
        vec3 tone = mix(mix(c, dusk(c), .55), c, smoothstep(-.1 - soft_, -.1 + soft_, lit));
        tone = mix(tone, mix(c, bright, .45), smoothstep(.62 - soft_, .62 + soft_, lit));
        float line = smoothstep(.3, .36, v) * (1. - smoothstep(.56, .62, v));
        tone = mix(tone, blaze(bright, 1.35), line);
        float feet = smoothstep(0., .1, v) * (1. - .55 * smoothstep(.62, 1., v));
        paint(tone, feet * (1. - soft((p - .55) / .45)), 0.);
      } else if (kind < 1.5) {
        vec3 eye = normalize((vec4(0., 0., 1., 0.) * viewMatrix).xyz);
        float rim = 1. - abs(dot(n, eye));
        float band = smoothstep(.45, .8, rim);
        paint(mix(c, blaze(bright, 1.3), smoothstep(.72, .92, rim)), (.1 + .8 * band) * (1. - soft(p)), .35);
      } else {
        float k = abs(v - .28);
        vec3 tone = mix(c, blaze(bright, 1.4), smoothstep(.16, .1, k));
        float body = smoothstep(0., .06, v) * (1. - smoothstep(.45, 1., v));
        paint(tone, body * (1. - soft((p - .35) / .65)), .2);
      }
    }
  `,
};
