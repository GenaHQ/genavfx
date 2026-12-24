import { pieces } from "./skill-geometry";
import type { PoolOptions } from "./skill-pool";
import { crystal } from "./skill-shapes";

/** Seconds that a breath needs from the nozzle to its end. A cone fades as long as its last puff flies. */
const breath = 0.44;

/** Flames and cold breath. `form` holds the kind (fire 0, frost 1), the reach, half the opening and the pressure. */
export const cone: PoolOptions = {
	capacity: 24,
	order: 1.7,
	fade: breath,
	parts: (level) => [
		...pieces(0, 1),
		...pieces(2, [0, 6, 10][level], 2),
		// One layer for all outlines, then a layer for each tone, so that the puffs melt into one body.
		...pieces(1, [12, 18, 24][level], 4),
		...pieces(2, [4, 7, 12][level], 2),
		...pieces(3, 1, 2),
	],
	vertex: `
    const float LIFE = ${breath};
    void main() {
      float kind = form.x, size = form.y * mix(.55, 1., form.w), layer = part.w, age = when.x;
      vAt = corner;
      vPart = vec4(part.xw, kind, 0.);
      vTint = tint;
      vShow = vec2(1.);
      vInk = vec4(0.);
      if (age < 0. || tint.w <= 0. || form.w < .02) { hide(); return; }
      float gone = when.z * LIFE;
      vec3 f = ahead(place.w);
      if (part.x < .5) {
        // Light or frost on the floor below.
        float grow = rush(age / LIFE);
        vec2 at = vec2(corner.x * (sin(min(form.z, 1.5)) + .16) * 1.12, corner.y * .56 + .5);
        vInk = vec4(at, grow, age);
        vPart.w = form.z;
        vShow.x = 1. - soft(when.z);
        lie(vec3(place.x, uFloor, place.z) + (aside(place.w) * at.x + f * at.y) * size, .04);
      } else if (part.x < 1.5) {
        // Puffs in the order of their birth, the youngest on top. A number belongs to a birth and not to a sheet.
        float flow = age / LIFE * part.z, k = part.z - 1. - part.y, q = (k + fract(flow)) / part.z;
        float id = floor(flow) - k;
        if (q * LIFE > age || q * LIFE < gone) { hide(); return; }
        vec3 r = three(when.w * 3.3 + mod(id, 997.) * 7.3), r2 = three(when.w * 1.1 + mod(id, 997.) * 3.7);
        vPart.w = r2.x;
        float share = r.x * 2. - 1., yaw = place.w + share * form.z * mix(.3, .84, q);
        float far = size * (1. - pow(1. - q, 1.7)) * mix(.8, .94, r.y);
        vec3 way = ahead(yaw), at = place.xyz + way * far;
        float wide = mix(.07, .27, pow(q, .75)) * size * mix(.6, 1.2, min(1., form.z * 1.6)) * mix(.75, 1.25, r.z);
        if (kind < .5) at.y += q * q * size * .16 * (r.y + .3);
        else at.y = mix(at.y, uFloor + wide * .8, q * .75);
        wide *= soft(q * 7.) * (1. - soft((q - .62) / .38) * (kind < .5 ? .82 : .7));
        float inner = layer < .5 ? 1. : layer < 1.5 ? 1. : layer < 2.5 ? .76 - .5 * q : .52 - .95 * q;
        float body = wide * inner + (layer < .5 ? .045 : 0.);
        if (body < .008) { hide(); return; }
        vInk = vec4(q, age, 0., 0.);
        // Bright tones sit closer to the nozzle.
        at -= way * wide * (1. - min(1., inner)) * .5;
        if (kind < .5) reach(at - way * body * 1.05 , at + way * body * 1.75 + vec3(0., body * .3 * q, 0.), body, body * 1.7, .15);
        else face(at, corner * body, r2.z * 6. + q * 2. * (r2.x - .5), .15);
      } else if (part.x < 2.5) {
        // Embers, or needles and flakes of ice.
        vec3 r = three(when.w * 8.7 + part.y * 5.3);
        float turn = age / (LIFE * mix(.8, 1.35, r.y)) + r.x, q = fract(turn), id = floor(turn);
        r = three(when.w * 4.7 + part.y * 5.3 + mod(id, 499.) * 11.);
        float life_ = LIFE * mix(.8, 1.35, three(when.w * 8.7 + part.y * 5.3).y);
        if (q * life_ > age || q * life_ < gone) { hide(); return; }
        vPart.w = r.y;
        float yaw = place.w + (r.x * 2. - 1.) * form.z;
        vec3 way = ahead(yaw), at = place.xyz + way * size * mix(.1, 1.12, rush(q)) * mix(.75, 1., r.y);
        float big = size * mix(.018, .036, r.z) * sin(PI * pow(q, .5)) + (layer < .5 ? .02 : 0.);
        at.y += kind < .5 ? size * (.1 + .3 * r.z) * q : -(at.y - uFloor - .15) * q + size * .16 * r.z;
        vInk = vec4(q, r.z, 0., 0.);
        if (kind < .5) reach(at - way * big * 1.6, at + (way + vec3(0., .5, 0.)) * big * 1.6, big, big * 2., .15);
        else if (r.z < .5) reach(at - way * big * 3.4, at + way * big * 3.4, big * 1.15, big * 2., .15);
        else face(at, corner * big * 2.1, q * 5. + r.x * 6., .15);
      } else {
        // The mouth of the nozzle.
        float beat = .85 + .15 * sin(age * 47.);
        float big = size * .07 * beat * (1. - when.z) * rush(age / .08) + (layer < .5 ? .05 : 0.);
        face(place.xyz + f * big * .6, corner * big * 1.3, age * 3., .2);
      }
    }
  `,
	fragment: `
    ${crystal}
    void main() {
      begin();
      float kind = vPart.z, layer = vPart.y;
      vec3 deep_ = kind < .5 ? vec3(.2, .012, .008) : vec3(.012, .1, .3);
      vec3 low = kind < .5 ? vec3(1., .13, .012) : vec3(.12, .5, .95);
      vec3 mid = kind < .5 ? vec3(1., .5, .02) : vec3(.42, .82, 1.);
      vec3 high = kind < .5 ? vec3(1., .93, .5) : vec3(.93, 1., 1.);
      if (vPart.x < .5) {
        // How far the point is outside of the opening, with flames or icicles along the edge.
        vec2 m = vInk.xy;
        float r = length(m), a = atan(m.x, m.y), wave;
        float pixel = length(vec2(dFdx(m.x), dFdy(m.x))) + .002;
        if (kind < .5) wave = noise(vec2(a * 9., r * 5. - vInk.w * 7.)) * .9 + .1;
        else wave = abs(fract(a * 5. + .2 * r) * 2. - 1.) * (.5 + .5 * one(floor(a * 5. + .2 * r) + 31.));
        float d = max(r - vInk.z * (1.06 - .24 * wave), r * (abs(a) - vPart.w) + .11 * wave - .05);
        d = max(d, .1 - r);
        vec4 picture = vec4(0.);
        if (kind < .5) {
          over(picture, low, inside(d, pixel) * .42);
          over(picture, mid, inside(d + .07 + .05 * wave, pixel) * .55);
          paint(picture, .7);
        } else {
          float vein = abs(fract(a * 10. + .4 * r) - .5) * r * .1, twig = abs(fract(r * 7. - abs(fract(a * 10. + .4 * r) - .5) * 1.6) - .5) / 7.;
          over(picture, dusk(low), inside(d, pixel) * .5);
          over(picture, mix(low, mid, .5), inside(d + .018, pixel) * .75);
          over(picture, high, inside(d + .018, pixel) * inside(min(vein, twig) - .007, pixel) * .8);
          paint(picture, 0.);
        }
        return;
      }
      if (vPart.x < 1.5) {
        float q = vInk.x, seed = vPart.w;
        float d;
        vec2 p = vAt;
        if (kind < .5) {
          // A lick of fire: wide behind, narrow in front, torn by the noise.
          p.x /= 1. - .38 * clamp(p.y, -1., 1.);
          float torn = noise(vec2(p.x * 2.3 + seed * 40., p.y * 2. - vInk.y * 8. + seed * 9.));
          d = length(p) - .93 + (torn - .32) * (.3 + .75 * q);
        } else {
          // Cold breath has corners.
          float a = atan(p.y, p.x), b = mod(a, TAU / 6.) - TAU / 12.;
          d = length(p) * cos(b) - .8 + .16 * (one(floor(a / TAU * 6. + 6.) + floor(seed * 40.)) - .3);
        }
        float alpha = inside(d, max(px.x, .03));
        vec3 tone = layer < .5 ? deep_ : layer < 1.5 ? mix(low, low * .55, soft((q - .55) / .45)) : layer < 2.5 ? blaze(mid, 1.3) : blaze(high, 1.6);
        float fill = kind < .5 ? (layer < .5 ? .9 : 1.) : (layer < .5 ? 1. : layer < 1.5 ? .94 : 1.);
        paint(tone, alpha * fill * (1. - soft((q - .8) / .2) * .6), layer > 1.5 ? .12 : 0.);
      } else if (vPart.x < 2.5) {
        float q = vInk.x;
        if (kind < .5) {
          float d = (abs(vAt.x) + abs(vAt.y) - .95) * .7;
          paint(layer < .5 ? deep_ : blaze(mix(high, mid, q), 1.7), inside(d), .1);
        } else if (vInk.y < .5) paint(crystal(vAt, vPart.w, low, layer), 0.);
        else {
          // A flake with six arms.
          float a = abs(mod(atan(vAt.x, vAt.y) + TAU / 12., TAU / 6.) - TAU / 12.), r = length(vAt);
          vec2 m = r * vec2(sin(a), cos(a));
          float d = min(max(m.x - .13, r - .95), segment(m, vec2(0., .5), vec2(.3, .74)) - .1);
          paint(layer < .5 ? deep_ : blaze(high, 1.2), inside(layer < .5 ? d - .1 : d), 0.);
        }
      } else {
        float d = star(vAt, kind < .5 ? 7. : 6., .62);
        paint(layer < .5 ? low : blaze(high, 2.), inside(d), .1);
      }
    }
  `,
};
