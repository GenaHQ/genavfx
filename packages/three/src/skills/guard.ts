import { pieces, strips } from "./skill-geometry";
import type { PoolOptions } from "./skill-pool";

/** Curved shields. `form` holds half the opening, the distance, the height and the hit, `state` what is left of it. */
export const guard: PoolOptions = {
	capacity: 40,
	extra: ["state"],
	order: 2.1,
	fade: 0.3,
	parts: (level) => [
		...pieces(0, 1),
		...strips(1, 1, [14, 20, 28][level], 1, [3, 5, 6][level]),
		...pieces(2, [0, 5, 9][level], 2),
	],
	vertex: `
    void main() {
      float half_ = form.x, far = form.y, high = form.z, hit = form.w;
      vAt = corner;
      vPart = vec4(part.xw, 0., one(when.w));
      vTint = tint;
      vShow = vec2(1.);
      vInk = vec4(0.);
      if (when.x < 0. || tint.w <= 0.) { hide(); return; }
      float born = spring(when.x / .22), leave = 1. - when.z;
      if (part.x < .5) {
        // A band of light on the floor below the plate.
        vec2 at = corner * far * 1.35;
        vInk = vec4(at / far, half_ * born, hit);
        vShow.x = leave;
        lie(vec3(place.x, uFloor, place.z) + aside(place.w) * at.x + ahead(place.w) * at.y, .06);
      } else if (part.x < 1.5) {
        float v = corner.y * .5 + .5, a = corner.x * half_ * born;
        // The plate bulges out in the middle and leans over the body at the top. A hit pushes it in.
        float r = far * (1. + .13 * sin(PI * min(1., v * 1.15)) - .3 * v * v - .07 * hit) + when.z * far * .25;
        vec3 at = place.xyz + ahead(place.w + a) * r + vec3(0., .04 + v * high * mix(.6, 1., born), 0.);
        vInk = vec4(a * far, v * high, half_ * born * far, high);
        vPart.y = hit;
        vShow.x = leave;
        vShow.y = at.y - uFloor + .1;
        show(closer(viewMatrix * vec4(at, 1.), .1));
      } else {
        // Crumbs that a hit knocks loose.
        vec3 r = three(when.w + part.y * 5.1);
        float q = 1. - hit;
        if (hit < .02 || state.x > .995) { hide(); return; }
        float a = place.w + (r.x * 2. - 1.) * half_ * .8;
        vec3 at = place.xyz + ahead(a) * far * (1.1 + .55 * rush(q) * (.4 + r.y)) + vec3(0., high * (.25 + .6 * r.z) + high * (.6 * q - 1.1 * q * q), 0.);
        float big = far * mix(.035, .075, r.y) * hit + (part.w < .5 ? .022 : 0.);
        face(at, corner * big, q * 9. * (r.x - .5) + r.z * 6., .1);
      }
      vPart.z = state.x;
    }
  `,
	fragment: `
    /** Distance to the cracks between the pieces of a broken plate, and a number for the piece. */
    float crack(vec2 p, out float id) {
      vec2 n = floor(p), f = fract(p), near = vec2(0.), away = vec2(0.);
      float best = 9.;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y)), o = vec2(grain(n + g), grain(n + g + 71.)) * .8 + .1, d = g + o - f;
        float l = dot(d, d);
        if (l < best) { best = l; near = d; away = n + g; }
      }
      id = grain(away + 13.);
      float edge_ = 9.;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y)), o = vec2(grain(n + g), grain(n + g + 71.)) * .8 + .1, d = g + o - f, w = d - near;
        if (dot(w, w) > 1e-4) edge_ = min(edge_, dot(.5 * (near + d), normalize(w)));
      }
      return edge_;
    }
    void main() {
      begin();
      vec3 c = vTint.rgb;
      float whole = clamp(vPart.z, 0., 1.), hurt = 1. - whole;
      if (vPart.x < .5) {
        float r = length(vInk.xy), a = abs(atan(vInk.x, vInk.y)), pixel = length(vec2(dFdx(vInk.x), dFdy(vInk.x)));
        float band = inside(max(abs(r - 1.02) - .05, (a - vInk.z) * r), pixel);
        vec4 picture = vec4(0.);
        over(picture, night(c), inside(max(abs(r - 1.02) - .09, (a - vInk.z) * r - .04), pixel) * .7);
        over(picture, mix(c, vec3(1.), .3 + .6 * vInk.w), band * .9);
        paint(picture, 0.);
        return;
      }
      if (vPart.x > 1.5) {
        float d = (abs(vAt.x) * 1.1 + abs(vAt.y) - .95) * .7;
        paint(vPart.y < .5 ? night(c) : pale(c, .5), inside(d), 0.);
        return;
      }
      vec2 m = vInk.xy;
      float pixel = max(length(vec2(dFdx(m.x), dFdy(m.x))), length(vec2(dFdx(m.y), dFdy(m.y))));
      vec2 half_ = vec2(vInk.z, vInk.w * .5), p = m - vec2(0., half_.y);
      // A fan like the shell of a scallop: ribs that spread from below, with a bow between two of them at the edge.
      float seed = vPart.w * 40., hit = vPart.y, fan = vInk.w * .5, wide = 2. * atan(half_.x / (vInk.w + fan)) / 7.;
      float turn = atan(m.x, m.y + fan), groove = abs(fract(turn / wide) - .5) * 2.;
      float round_ = min(half_.x, half_.y) * .5;
      vec2 b = abs(p) - half_ + round_;
      float d = length(max(b, 0.)) + min(max(b.x, b.y), 0.) - round_;
      d += vInk.w * .1 * groove * groove * groove * soft(m.y / vInk.w * 2.);
      float thick = vInk.w * .085;
      float id, line_ = crack(m / (vInk.w * .36) + seed, id) * vInk.w * .36;
      // Damage begins on one side and eats into the plate. Loose pieces drop out near the end.
      float eaten = noise(m / vInk.w * 1.9 + seed) * .55 + id * .45;
      float broken = soft((hurt * 1.25 - eaten) / .1), lost = step(.55, hurt) * soft((hurt * 1.12 - .42 - id) / .06) * inside(d + thick * 1.2, pixel);
      float ribs = (1. - groove) * wide * .5 * (m.y + fan);
      float body = inside(d, pixel), light = clamp(m.y / vInk.w, 0., 1.);
      vec4 picture = vec4(0.);
      over(picture, mix(dusk(c), c, light), mix(.8, .56, light));
      over(picture, pale(c, .35), step(.5, fract(turn / wide)) * .22);
      over(picture, mix(c, dusk(c), .3), inside(ribs - .022, pixel) * .85);
      // A window of light that slides over the plate.
      float slide = abs(m.x + m.y * .55 + vInk.z * .35);
      over(picture, pale(c, .85), max(inside(slide - vInk.w * .09, pixel), inside(abs(slide - vInk.w * .2) - vInk.w * .03, pixel)) * .5 * step(d, -thick));
      over(picture, night(c), inside(line_ - .035 * broken, pixel) * step(.02, broken) * .9);
      over(picture, blaze(vec3(1.), 1.5), inside(line_ - .014 * broken, pixel) * step(.02, broken));
      picture *= 1. - lost;
      over(picture, night(c), inside(-d - thick * 1.22, pixel) * body * .85);
      over(picture, mix(c, pale(c, .7), inside(-d - thick * .5, pixel)), inside(-d - thick, pixel) * body);
      over(picture, night(c), inside(-d - .022, pixel) * body * .9);
      // A hit lights up the whole plate and sends a ring through it.
      float wave_ = length(p) / vInk.w - (1. - hit) * 1.5;
      over(picture, blaze(pale(c, .8), 1.7), hit * hit * .85);
      over(picture, blaze(vec3(1.), 1.9), inside(abs(wave_) - .07, pixel / vInk.w) * step(.02, hit) * soft(hit * 3.));
      paint(picture * body, .04);
    }
  `,
};
