import { pieces, strips } from "./skill-geometry";
import type { PoolOptions } from "./skill-pool";

/** Strokes. `form` holds radius, signed opening, width and tilt, `rim` the color of the cutting edge. */
export const slash: PoolOptions = {
	capacity: 40,
	extra: ["rim"],
	order: 1.6,
	parts: (level) => [
		...strips(0, 1, [20, 32, 40][level]),
		...strips(1, level, 26),
		...pieces(2, [0, 6, 10][level], 2),
	],
	vertex: `
    flat varying vec4 vRim;
    /** A point of the stroke: distance from the middle and share of the opening from -.5 to .5. */
    vec3 along(float r, float turn, float up) {
      float a = turn * form.y, side = sin(a) * r;
      return place.xyz + ahead(place.w) * cos(a) * r + aside(place.w) * (side * cos(form.w) - up * sin(form.w))
        + vec3(0., side * sin(form.w) + up * cos(form.w), 0.);
    }
    void main() {
      float p = when.x / max(when.y, 1e-3);
      vAt = corner;
      vPart = vec4(part.x, part.w, part.y, one(when.w + part.y * 7.));
      vTint = tint;
      vRim = rim;
      vShow = vec2(1.);
      vInk = vec4(0.);
      if (when.x < 0. || tint.w <= 0.) { hide(); return; }
      float u = corner.x * .5 + .5, v = corner.y * .5 + .5;
      if (part.x < .5) {
        float head = rush(p / .4), tail = pow(clamp((p - .1) / .8, 0., 1.), 1.5) * .93;
        // Fat behind the head, pointed at both ends.
        float body = pow(u, .75) * (1. - pow(u, 9.)) * 1.28;
        body *= mix(1., .45, soft((p - .35) / .6)) * mix(.55, 1., soft(p / .16));
        float wide = form.z * body;
        float r = form.x * mix(.9, 1.03, rush(p)) - wide * (1. - v);
        vInk = vec4(u, p, wide, form.x * abs(form.y));
        stand(along(r, mix(tail, head, u) * 1.06 - .53, wide * .25 * v), 1.5);
      } else if (part.x < 1.5) {
        // Thin lines that follow later, one outside and one inside of the stroke.
        float late = .05 + .05 * part.y, q = clamp((p - late) / (1. - late), 0., 1.);
        float from = pow(q, 1.2) * .9, to = rush(q / .55) * mix(.82, .94, part.y);
        float wide = form.z * .1 * sin(PI * pow(u, .7)) * (1. - q);
        float r = form.x * mix(1.12, .5, part.y) * mix(.94, 1.03, q);
        vInk = vec4(u, q, wide, 0.);
        stand(along(r + corner.y * wide, mix(from, to, u) - .5, .05), 1.4);
      } else {
        // Chips that leave the edge where the head has passed.
        vec3 r3 = three(when.w * 3.1 + part.y);
        float born = mix(.12, .95, (part.y + r3.x) / part.z);
        float q = (p - born * .3) / (.32 + .3 * r3.y);
        if (q <= 0. || q >= 1.) { hide(); return; }
        float bend = 1. / max(.4, form.x * abs(form.y));
        float way = rush(q) * form.x * (.14 + .26 * r3.z), high = .06 + .5 * way * (1. - q);
        float turn = born - .5 + way * .5 * bend, size = form.z * (.09 + .08 * r3.y) * (1. - q * q);
        vec3 a = along(form.x * .97 + way, turn, high);
        vec3 b = along(form.x * .97 + way + size, turn + size * 3. * bend, high);
        float rim_ = part.w < .5 ? .03 : 0.;
        reach(a, b, size + rim_, size * 3. + rim_ * 3., 1.5);
      }
    }
  `,
	fragment: `
    flat varying vec4 vRim;
    void main() {
      begin();
      vec3 c = vTint.rgb;
      if (vPart.x < .5) {
        float u = vInk.x, p = vInk.y, v = vAt.y * .5 + .5, wide = max(vInk.z, 1e-3), pixel = px.y * .5;
        // Lines of speed eat into the inner side and into the tail.
        float fine = noise(vec2(u * vInk.w * 1.1 - p * 3., v * wide * 26.));
        float broad = noise(vec2(u * vInk.w * .8 + 9., v * wide * 11. + 3.));
        float cut = (1. - u) * .55 + soft((p - .3) / .65) * .8;
        float left = v - cut * (.35 + .65 * broad) * .8 + (fine - .5) * .3 * (1. - v);
        float shape = clamp(left / (.05 + pixel * 2.), 0., 1.) * soft(u * 9.);
        float ragged = v + (fine - .5) * .2;
        vec3 tone = mix(dusk(c), c, inside(.3 - ragged, pixel * 2.));
        tone = mix(tone, pale(c, .55), inside(.56 - ragged, pixel * 2.));
        tone = mix(tone, blaze(vRim.rgb, 1.9), inside(.8 - v - .08 * u, pixel));
        tone = mix(tone, dusk(c), inside(.96 - v, pixel));
        paint(tone, shape * mix(.75, 1., soft(v * 3.)) * (1. - soft((p - .74) / .26)), .1);
      } else if (vPart.x < 1.5) {
        paint(mix(pale(c, .5), vRim.rgb, .5), inside(abs(vAt.y) - 1., px.y) * .85, .2);
      } else {
        float d = (abs(vAt.x) + abs(vAt.y) - 1.) * .7;
        paint(vPart.y < .5 ? night(c) : blaze(mix(c, vRim.rgb, .6), 1.4), inside(d), .1);
      }
    }
  `,
};
