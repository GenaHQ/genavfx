import { pieces, strips } from "./skill-geometry";
import type { PoolOptions } from "./skill-pool";
import { crystal, puff } from "./skill-shapes";

/** Waves over the floor. `form` holds the kind (dust 0, shock 1, energy 2, frost 3) and the radius. */
export const ring: PoolOptions = {
	capacity: 24,
	order: 1.2,
	parts: (level) => [
		...pieces(0, 1),
		...strips(1, 1, [32, 48, 64][level]),
		...pieces(2, [14, 20, 26][level], 2),
		...pieces(3, [0, 8, 14][level], 2),
	],
	vertex: `
    /** Where the wave is, as a share of its reach. */
    float front(float p) { return rush(p / .66); }
    void main() {
      float p = when.x / max(when.y, 1e-3), kind = form.x, size = form.y;
      float random = one(when.w * 1.7 + part.y * 3.);
      vAt = corner;
      vPart = vec4(part.xw, kind, random);
      vTint = tint;
      vShow = vec2(1.);
      vInk = vec4(0., 0., p, size);
      if (when.x < 0. || tint.w <= 0.) { hide(); return; }
      vec3 r3 = three(when.w * 5.3 + part.y * 1.7);
      if (part.x < .5) {
        vInk.xy = corner * 1.22;
        lie(place.xyz + vec3(corner.x, 0., corner.y) * size * 1.22, .05);
      } else if (part.x < 1.5) {
        if (kind < .5 || kind > 1.5) { hide(); return; }
        float v = corner.y * .5 + .5, high = size * .2 * (1. - soft(p / .8)) + .02;
        vec3 out_ = ahead(corner.x * PI);
        vInk = vec4(corner.x * PI, v, p, size);
        stand(place.xyz + out_ * size * (front(p) + v * v * .1) + vec3(0., v * high, 0.), .04);
      } else if (part.x < 2.5) {
        float slot = placeOf(part.y, part.z, place.xyz);
        r3 = three(when.w * 5.3 + slot * 1.7);
        vPart.w = r3.x;
        float turn = (slot + .5 * r3.x) / part.z * TAU;
        vec3 out_ = ahead(turn);
        float rim_ = part.w < .5 ? 1. : 0.;
        if (kind < .5) {
          // Rolling balls of dust, big in the middle of the run.
          float q = clamp((p - .1 * r3.y) / .9, 0., 1.);
          float ball = size * mix(.13, .22, r3.z) * soft(q / .22) * (1. - .3 * soft((q - .45) / .55));
          vec3 at = place.xyz + out_ * size * (front(q) * mix(.8, 1., r3.y) - .1) + vec3(0., ball * .75 + size * .1 * q, 0.);
          vInk.x = soft((q - .42) / .56);
          if (ball < .01) { hide(); return; }
          face(at, corner * (ball + rim_ * .045), q * 3. * (r3.x - .5), .1);
        } else if (kind < 1.5) {
          // Strokes that shoot out in front of the wave.
          float q = clamp((p - .22 * r3.y) / .5, 0., 1.);
          if (q <= 0. || q >= 1.) { hide(); return; }
          float from = size * mix(.55, 1.02, rush(q)), long_ = size * .3 * (1. - q) * (.6 + .8 * r3.z);
          vec3 at = place.xyz + vec3(0., .06, 0.);
          reach(at + out_ * (from - rim_ * .03), at + out_ * (from + long_ + rim_ * .05), size * .035 * (1. - q * .6) + rim_ * .028, .02, .08);
        } else if (kind < 2.5) {
          // Prongs of energy on the ring.
          float q = p + .1 * r3.x, high = size * mix(.16, .34, r3.y) * (1. - soft(q / .85)) * (.6 + .6 * step(.4, fract(when.x * 14. + r3.z)));
          if (high < size * .07 || mod(slot, 2.) > .5) { hide(); return; }
          vec3 at = place.xyz + ahead(turn + when.x * .9) * size * front(p);
          reach(at, at + out_ * (high * .6 + rim_ * .05) + vec3(0., high + rim_ * .05, 0.), size * .07 + rim_ * .03, size * .22 * (1. - soft(q / .85)), .06);
        } else {
          // Splinters that break out where the wave passes.
          float far = mix(.52, .98, fract(slot * .618 + .3)), born = .62 * (1. - pow(1. - far, 1. / 3.));
          float q = (p - born) / (1. - born);
          if (q <= 0.) { hide(); return; }
          float grow = spring(q / .3) * (1. - soft((q - .6) / .4));
          float tall = size * mix(.2, .36, r3.y) * mix(.7, 1.1, far) * grow;
          if (tall < .01) { hide(); return; }
          vec3 at = place.xyz + out_ * size * far * .96, up = normalize(vec3(0., 1., 0.) + out_ * (.35 + .5 * r3.z));
          reach(at - up * (.05 + rim_ * .02), at + up * (tall + rim_ * .06), tall * .24 + rim_ * .032, .02, .05);
          vShow.x = 1. - soft((q - .75) / .25);
        }
      } else {
        // Crumbs that fly up from the wave.
        float born = .3 * r3.x, q = (p - born) / (.6 + .3 * r3.y);
        if (q <= 0. || q >= 1.) { hide(); return; }
        vec3 out_ = ahead(part.y / part.z * TAU + r3.z * 2.);
        float high = size * (.22 + .3 * r3.y) * 4. * q * (1. - q);
        vec3 at = place.xyz + out_ * size * mix(front(born), 1.12, rush(q)) + vec3(0., high + .05, 0.);
        float crumb = size * mix(.022, .042, r3.x) * (1. - q * q) + (part.w < .5 ? .022 : 0.);
        face(at, corner * crumb, q * 9. * (r3.z - .5), .05);
      }
    }
  `,
	fragment: `
    ${crystal}
    ${puff}
    float front(float p) { return rush(p / .66); }
    float wave(float x) { return abs(fract(x) - .5) * 2.; }
    void decal(vec3 c, float kind) {
      vec2 m = vInk.xy;
      float p = vInk.z, size = vInk.w, r = length(m), a = atan(m.x, m.y), f = front(p);
      float pixel = max(length(vec2(dFdx(m.x), dFdy(m.x))), length(vec2(dFdx(m.y), dFdy(m.y))));
      float fade = 1. - soft((p - .5) / .5), seed = vPart.w * 50.;
      vec4 picture = vec4(0.);
      if (kind < .5) {
        // Swept lines behind the dust.
        float id = floor((a / TAU + .5) * 34.), tooth = abs(fract((a / TAU + .5) * 34.) - .5) * 2.;
        float tail = mix(.35, 1.12, soft(p / .74)) + .35 * (one(id + seed) - .5) * (1. - p);
        float spike = f * .95 * (1. - (1. - tail) * (1. - tooth));
        over(picture, dusk(c), inside(max(r - f * .95, spike - .02 - r), pixel) * .55);
        over(picture, pale(c, .15), inside(max(r - f * .95, spike + .03 - r), pixel) * .6);
        paint(picture, 0.);
      } else if (kind < 1.5) {
        // Behind the front run spikes that get shorter with time. They keep their color instead of turning pale.
        float thick = mix(.13, .03, p), id = floor((a / TAU + .5) * 38.), tooth = abs(fract((a / TAU + .5) * 38.) - .5) * 2.;
        float tail = mix(.5, 1., soft(p / .62)) + .32 * (one(id + seed) - .5) * (1. - p);
        float spike = f * (1. - (1. - tail) * (1. - tooth));
        over(picture, night(c), inside(max(r - f, spike - .035 - r), pixel) * .75 * fade);
        over(picture, mix(c, dusk(c), .25), inside(max(r - f, spike - r), pixel) * fade);
        over(picture, pale(c, .3), inside(max(r - f, spike + (f - spike) * .45 - r), pixel) * fade);
        // A dark contour, a band in two tones and a white front.
        over(picture, night(c), inside(abs(r - f + thick * .5) - thick * .5 - .02, pixel) * .85 * fade);
        over(picture, c, inside(abs(r - f + thick * .5) - thick * .5, pixel) * fade);
        over(picture, pale(c, .5), inside(abs(r - f + thick * .36) - thick * .34, pixel) * fade);
        over(picture, blaze(vec3(1.), 1.7), inside(abs(r - f + thick * .2) - thick * .18, pixel) * fade);
        float late = front(max(0., p - .12)) * .74;
        over(picture, night(c), inside(abs(r - late) - thick * .3 - .012, pixel) * .6 * fade);
        over(picture, pale(c, .65), inside(abs(r - late) - thick * .26, pixel) * fade);
        paint(picture, .08);
      } else if (kind < 2.5) {
        float thick = mix(.075, .035, p), teeth = floor(10. + size * 2.);
        float zig = wave((a / TAU + p * .45) * teeth) * .1 - .05;
        float d = abs(r - f * .97 - zig);
        over(picture, night(c), inside(r - f * .97 - zig, pixel) * .3 * fade);
        over(picture, night(c), inside(d - thick - .022, pixel) * .9 * fade);
        over(picture, c, inside(d - thick, pixel) * fade);
        over(picture, blaze(pale(c, .75), 1.7), inside(d - thick * .42, pixel) * fade);
        // Dashes that turn the other way.
        float dash = inside(abs(fract((a / TAU - p * .8) * teeth * .5) - .5) - .3, pixel * teeth * .5 / max(r, .1) / TAU);
        float d2 = abs(r - f * .72);
        over(picture, night(c), inside(d2 - .045, pixel) * dash * .8 * fade);
        over(picture, pale(c, .35), inside(d2 - .025, pixel) * dash * fade);
        paint(picture, .2);
      } else {
        // A floe with a broken edge and veins that branch like a snowflake.
        float broken = (wave((a / TAU + .1) * 11.) * .5 + wave((a / TAU + seed) * 17.) * .5) * .16;
        float edge_ = r - f * (1.02 - broken);
        float b = abs(mod(a + seed, TAU / 6.) - TAU / 12.);
        vec2 q = r * vec2(sin(b), cos(b));
        float vein = q.x - .012 * (1.3 - r);
        float twig = abs(mod(q.y - q.x * .7, .17) - .085) - .013;
        vein = min(vein, max(twig, q.x - .34 * (1.15 - r)));
        fade = 1. - soft((p - .6) / .4);
        float body = inside(edge_, pixel);
        over(picture, night(c), inside(edge_ - .025, pixel) * .75 * fade);
        // Facets that meet in the middle.
        float facet = one(floor((a / TAU + .5) * 14. + .8 * step(f * .52, r)) + 5. * step(f * .52, r) + floor(seed));
        over(picture, facet < .36 ? mix(c, dusk(c), .3) : facet < .7 ? c : pale(c, .4), body * .8 * fade);
        over(picture, pale(c, .8), body * inside(-.055 - edge_, pixel) * fade);
        over(picture, blaze(vec3(1.), 1.2), body * inside(vein, pixel) * fade * .95);
        paint(picture, .0);
      }
    }
    void main() {
      begin();
      vec3 c = vTint.rgb;
      float kind = vPart.z, layer = vPart.y, p = vInk.z;
      if (vPart.x < .5) decal(c, kind);
      else if (vPart.x < 1.5) {
        // A low wall of light with a torn upper edge.
        float a = vInk.x, v = vInk.y, seed = vPart.w * 60.;
        float torn = .25 + .75 * roundNoise(a + p * .6, 40., seed);
        float d = (v - torn) * 1.2;
        vec3 tone = mix(blaze(vec3(1.), 1.5), pale(c, .35), inside(.16 - v, .05));
        tone = mix(tone, c, inside(torn * .55 - v, .05));
        paint(tone, inside(d, .06) * mix(.95, .5, v) * (1. - soft((p - .3) / .5)), .25);
      } else if (vPart.x < 2.5) {
        if (kind < .5) {
          paint(puff(vAt, vPart.w, vInk.x, pale(c, .55), c, dusk(c) * .7, layer), 0.);
        } else if (kind < 1.5) {
          float d = abs(vAt.x) - (1. - vAt.y) * .5 * soft((vAt.y + 1.) * 3.);
          paint(layer < .5 ? night(c) : blaze(pale(c, .8), 1.4), inside(d * .8), .05);
        } else if (kind < 2.5) {
          float tall = vAt.y * .5 + .5, x = vAt.x + (wave(tall * 1.5 + vPart.w) - .5) * 1.1 * soft(tall * 4.);
          float d = abs(x) - .55 * (1. - tall);
          paint(layer < .5 ? night(c) : mix(blaze(vec3(1.), 1.7), c, inside(-.22 * (1. - tall) - d)), inside(d * .7), .1);
        } else paint(crystal(vAt, vPart.w, c, layer), 0.);
      } else {
        if (kind < .5 || kind > 2.5) {
          float d = (abs(vAt.x) * .8 + abs(vAt.y) - .95) * .75;
          paint(layer < .5 ? night(c) : mix(pale(c, .6), c, step(0., vAt.x + vAt.y * .3)), inside(d), 0.);
        } else {
          float d = star(vAt, 4., .36);
          paint(layer < .5 ? night(c) : blaze(pale(c, .7), 1.6), inside(d), .1);
        }
      }
    }
  `,
};
