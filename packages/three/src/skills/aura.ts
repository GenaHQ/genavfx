import { pieces, strips } from "./skill-geometry";
import type { PoolOptions } from "./skill-pool";
import { crystal } from "./skill-shapes";

/** Things around a creature. `form` holds the kind (overload 0, frozen 1, stun 2, charge 3), its radius and the power. */
export const aura: PoolOptions = {
	capacity: 24,
	order: 1.4,
	fade: 0.35,
	parts: (level) => [
		...pieces(0, 1),
		...strips(3, 1, [24, 36, 48][level]),
		...pieces(1, [8, 12, 16][level], 3),
		...pieces(2, [4, 8, 12][level], 2),
	],
	vertex: `
    void main() {
      float kind = form.x, size = form.y, power = form.z, age = when.x, layer = part.w, rim_ = layer < .5 ? 1. : 0.;
      vAt = corner;
      vPart = vec4(part.xw, kind, one(when.w));
      vTint = tint;
      vShow = vec2(1.);
      vInk = vec4(0.);
      if (age < 0. || tint.w <= 0. || power < .01) { hide(); return; }
      float leave = 1. - when.z, born = spring(age / .3) * leave;
      vec3 middle = place.xyz;
      if (part.x < .5) {
        float wide = size * (kind < .5 ? 2.1 : kind < 1.5 ? 1.95 : kind < 2.5 ? 1.2 : 2.4);
        if (kind > 1.5 && kind < 2.5) { hide(); return; }
        vInk = vec4(corner * 1.1, age, power);
        vShow.x = leave;
        lie(middle + vec3(corner.x, 0., corner.y) * wide * 1.1 * mix(.5, 1., born), .06);
        return;
      }
      if (part.x > 2.5) {
        // A swirl above a stunned head.
        if (kind < 1.5 || kind > 2.5) { hide(); return; }
        float u = corner.x * .5 + .5, a = age * 5.5 + u * TAU * .92;
        float wide = size * .055 * sin(PI * u) * born;
        vec3 at = middle + vec3(sin(a) * size * .82, size * 2.35 + sin(a + age * 2.) * size * .06, cos(a) * size * .82);
        at += normalize(vec3(sin(a), 0., cos(a))) * corner.y * wide * 1.6;
        at.y += corner.y * wide * .6;
        vInk = vec4(u, 0., 0., 0.);
        stand(at, .05);
        return;
      }
      float slot = placeOf(part.y, part.z, middle);
      vec3 r = three(when.w * 2.9 + slot * 4.3), r2 = three(when.w * 6.7 + slot * 2.1);
      vec3 out_ = ahead((slot + .6 * r.x) / part.z * TAU);
      if (part.x < 1.5) {
        vPart.w = r.x;
        if (kind < .5) {
          // Spikes of power that shoot up around the body and are torn off.
          float turn = age * mix(2.1, 3.2, r.y) + r.z, q = fract(turn);
          vec3 r3 = three(when.w + slot * 3.9 + mod(floor(turn), 499.) * 5.7);
          float inner = layer < .5 ? 1. : layer < 1.5 ? 1. : .55;
          float tall = size * mix(1., 2., r3.x) * mix(.6, 1., power) * soft(q / .35) * inner * born, lift = size * .9 * q * q;
          float wide = size * mix(.17, .27, r3.y) * (1. - q * q) * inner * born + rim_ * .038;
          if (tall < .06 || wide < .012) { hide(); return; }
          vec3 base = middle + out_ * size * mix(1.12, 1.3, r3.z) + vec3(0., lift, 0.);
          vInk = vec4(q, r3.x, 0., 0.);
          reach(base - vec3(0., rim_ * .03, 0.), base + vec3(0., tall + rim_ * .08, 0.) + out_ * size * .12, wide, .03, .0);
        } else if (kind < 1.5) {
          if (layer > 1.5) { hide(); return; }
          // A crown of ice that has grown over the feet.
          float late = r2.x * .18, grow = spring((age - late) / .24) * leave * mix(.4, 1., power);
          float tall = size * mix(.75, 1.7, r.y * r.y) * grow;
          vec3 up = normalize(vec3(0., 1., 0.) + out_ * mix(.15, .75, r.z));
          vec3 base = middle + out_ * size * mix(.78, 1.12, r2.y);
          if (tall < .04) { hide(); return; }
          reach(base - up * (.06 + rim_ * .02), base + up * (tall + rim_ * .07), size * mix(.2, .34, r2.z) * min(1., grow + .2) + rim_ * .036, .03, .05);
        } else if (kind < 2.5) {
          if (layer > 1.5 || part.y > 4.5) { hide(); return; }
          // Five stars that run around the head.
          float a = (part.y + .5) / 5. * TAU + age * 5.5;
          vec3 at = middle + vec3(sin(a) * size * .82, size * 2.35 + sin(a + age * 2.) * size * .06, cos(a) * size * .82);
          float big = size * .34 * (.86 + .14 * sin(age * 9. + part.y * 2.)) * born + rim_ * .045;
          vInk.x = one(part.y + when.w);
          face(at, corner * big, sin(age * 6. + part.y * 1.7) * .5, 0.);
        } else {
          // Splinters of light that fly into the body, faster and closer with more power.
          if (layer > 1.5) { hide(); return; }
          float turn = age * mix(1.3, 2., r.y) * mix(.8, 1.5, power) + r.z, q = fract(turn), id = floor(turn);
          vec3 r3 = three(when.w + slot * 3.9 + mod(id, 499.) * 5.7);
          vec3 way = normalize(out_ + vec3(0., mix(.0, 1.3, r3.x), 0.));
          float far = size * mix(2.5, .75, q * q), long_ = size * mix(.35, .85, q) * mix(.6, 1.2, r3.y);
          float wide = size * .09 * sin(PI * pow(q, .8)) * leave * mix(.6, 1.2, power) + rim_ * .026;
          vec3 heart = middle + vec3(0., size * .85, 0.);
          reach(heart + way * (far + long_), heart + way * (far - rim_ * .04), wide, .03, .05);
          vShow.x = soft(q * 5.);
        }
      } else {
        vPart.w = r.y;
        float turn = age * mix(.9, 1.6, r.x) + r.y, q = fract(turn), id = floor(turn);
        vec3 r3 = three(when.w * 3.3 + part.y * 5.9 + mod(id, 499.) * 2.7);
        vec3 side = ahead(r3.x * TAU);
        if (kind > 1.5 && kind < 2.5) { hide(); return; }
        vec3 at = middle + side * size * mix(1.05, 1.5, r3.y) + vec3(0., size * (.3 + 2.1 * q * (kind < .5 ? 1. : .45) + r3.z * .5), 0.);
        float big = size * mix(.07, .14, r3.z) * pow(sin(PI * q), kind < .5 ? 1. : 2.) * leave * mix(.5, 1., power);
        if (kind > 2.5) {
          at = middle + side * size * mix(2.2, .8, q) + vec3(0., size * mix(.1, .9, q), 0.);
          big *= .9;
        }
        if (big < .012) { hide(); return; }
        face(at, corner * (big + rim_ * .024) * vec2(1., kind < .5 ? 1.5 : 1.), kind < .5 ? 0. : age + r3.x * 6., .1);
      }
    }
  `,
	fragment: `
    ${crystal}
    float wave(float x) { return abs(fract(x) - .5) * 2.; }
    void decal(vec3 c, float kind) {
      vec2 m = vInk.xy;
      float t = vInk.z, power = vInk.w, r = length(m), a = atan(m.x, m.y), seed = vPart.w * 30.;
      float pixel = length(vec2(dFdx(m.x), dFdy(m.x)));
      vec4 picture = vec4(0.);
      if (kind < .5) {
        // Two toothed wheels that turn against each other.
        float d = abs(r - .74 - .12 * wave(a / TAU * 12. + t * .5)), d2 = abs(r - .52 + .05 * wave(a / TAU * 8. - t * .8));
        over(picture, night(c), inside(r - .72, pixel) * .32);
        over(picture, night(c), max(inside(d - .085, pixel), inside(d2 - .05, pixel)) * .85);
        over(picture, c, max(inside(d - .055, pixel), inside(d2 - .025, pixel)));
        over(picture, blaze(pale(c, .8), 1.7), inside(d - .024, pixel));
        paint(picture, .1);
      } else if (kind < 1.5) {
        float jag = wave(a / TAU * 11. + seed) * .6 + wave(a / TAU * 7. + seed * 2.) * .4, d = r - mix(.98, .66, jag);
        over(picture, night(c), inside(d - .03, pixel) * .65);
        over(picture, pale(c, .3), inside(d, pixel) * .85);
        over(picture, pale(c, .8), inside(abs(d + .05) - .025, pixel));
        over(picture, vec3(1.), inside(abs(jag - .02) - .05, .04) * inside(d + .08, pixel) * .8);
        paint(picture, 0.);
      } else {
        // Rings that close in, and an arc that fills with the power.
        float f = fract(t * mix(.8, 1.5, power)), ring_ = mix(1., .42, f);
        over(picture, night(c), inside(r - .9, pixel) * .34);
        over(picture, night(c), inside(abs(r - ring_) - .045, pixel) * soft(f * 4.) * .7);
        over(picture, pale(c, .5), inside(abs(r - ring_) - .026, pixel) * soft(f * 4.));
        float turn_ = fract(a / TAU + .5), full = inside(turn_ - power, .01);
        float notch = inside(.12 - abs(fract(turn_ * 16.) - .5), .03);
        over(picture, night(c), inside(abs(r - .9) - .075, pixel) * .85);
        over(picture, mix(dusk(c), blaze(pale(c, .35), 1.3), full), inside(abs(r - .9) - .046, pixel) * max(notch, 0.));
        paint(picture, .05);
      }
    }
    void main() {
      begin();
      vec3 c = vTint.rgb;
      float kind = vPart.z, layer = vPart.y;
      if (vPart.x < .5) { decal(c, kind); return; }
      if (vPart.x > 2.5) {
        paint(mix(c, pale(c, .7), inside(abs(vAt.y) - .4, px.y)), inside(abs(vAt.y) - 1., px.y) * soft(vInk.x * 1.6) * .9, .05);
        return;
      }
      if (vPart.x < 1.5) {
        if (kind < .5) {
          // Angular flames: straight flanks with one step.
          float tall = vAt.y * .5 + .5, step_ = step(.42 + .15 * vInk.y, tall);
          float x = vAt.x + (vInk.y - .5) * .5 * step_, wide = mix(1. - tall * .62, (1. - tall) * 1.05, step_) * soft(tall * 6. + .15);
          float d = (abs(x) - wide * .92) * .8, fade = 1. - soft((vInk.x - .6) / .4);
          vec3 tone = layer < .5 ? night(c) : layer < 1.5 ? c : blaze(pale(c, .75), 1.8);
          paint(tone, inside(d) * (layer < .5 ? .85 : 1.) * fade, layer > .5 ? .1 : 0.);
        } else if (kind < 1.5) paint(crystal(vAt, vPart.w, c, layer), 0.);
        else if (kind < 2.5) {
          float d = star(vAt * 1.05, 5., .52) - .05;
          vec3 tone = mix(c, pale(c, .6), inside(star(vAt * 1.05, 5., .52) + .17));
          tone = mix(tone, dusk(c) * 1.5, inside(d + .02) * step(vAt.y, -.35) * .5);
          paint(layer < .5 ? night(c) : tone, inside(d), 0.);
        } else {
          float tall = vAt.y * .5 + .5, d = (abs(vAt.x) - sin(PI * pow(tall, 1.7))) * .8;
          paint(layer < .5 ? night(c) : mix(c, blaze(vec3(1.), 1.9), inside(d + .35)), inside(d), .1);
        }
        return;
      }
      if (kind < .5 || kind > 2.5) {
        float d = (abs(vAt.x) + abs(vAt.y) - .95) * .7;
        paint(layer < .5 ? night(c) : blaze(pale(c, .7), 1.8), inside(d), .1);
      } else paint(layer < .5 ? dusk(c) : blaze(vec3(1.), 1.8), inside(star(vAt, 4., .26)), .1);
    }
  `,
};
