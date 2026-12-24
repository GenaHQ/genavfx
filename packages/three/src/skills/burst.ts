import { pieces } from "./skill-geometry";
import type { PoolOptions } from "./skill-pool";
import { crystal, glossy } from "./skill-shapes";

/**
 * Impacts made of shapes. `form` holds the kind (goo 0, ice 1, spark 2, shell 3, star 4), the reach, and whether the
 * pieces fly to one side.
 */
export const burst: PoolOptions = {
	capacity: 40,
	order: 1.9,
	parts: (level) => [
		...pieces(0, 1),
		...pieces(1, [7, 10, 12][level], 2),
		...pieces(2, [4, 10, 16][level], 2),
		...pieces(3, 1, 2),
	],
	vertex: `
    void main() {
      float p = when.x / max(when.y, 1e-3), kind = form.x, size = form.y, layer = part.w;
      float rim_ = layer < .5 ? 1. : 0.;
      vAt = corner;
      vPart = vec4(part.xw, kind, one(when.w * 1.9));
      vTint = tint;
      vShow = vec2(1.);
      vInk = vec4(0., 0., p, 1.);
      if (when.x < 0. || tint.w <= 0.) { hide(); return; }
      vec3 middle = place.xyz;
      if (part.x < .5) {
        // What it leaves on the floor.
        vec3 at = vec3(middle.x, uFloor, middle.z) + ahead(place.w) * size * .3 * form.z;
        float wide = size * (kind < 1.5 ? 1.15 : 1.05);
        // High above the floor it leaves nothing there.
        vShow.x = 1. - soft((middle.y - uFloor - size * 1.2) / size);
        vInk.xy = corner * 1.2;
        lie(at + vec3(corner.x, 0., corner.y) * wide * 1.2, .05);
      } else if (part.x < 1.5) {
        float slot = form.z > .5 ? part.y : placeOf(part.y, part.z, middle);
        vec3 r = three(when.w * 3.7 + slot * 5.1), r2 = three(when.w * 7.1 + slot * 2.3);
        vPart.w = r.x;
        float yaw = form.z > .5 ? place.w + ((slot + r.x) / part.z - .5) * 2.1 : (slot + .7 * r.x) / part.z * TAU;
        vec3 out_ = ahead(yaw);
        if (kind < .5) {
          // Tongues of the crown rise, lean out and fall back.
          float q = clamp(p / (.7 + .25 * r.y), 0., 1.), rise = 4. * q * (1. - q);
          vec3 base = middle + out_ * size * mix(.12, .5, rush(q * 1.2));
          vec3 tip = middle + out_ * size * mix(.2, 1., rush(q)) * mix(.7, 1.05, r.y) + vec3(0., size * mix(.35, .75, r.z) * rise - size * .12 * q, 0.);
          // The foot lets go and follows, which turns the tongue into a flying drop.
          base = mix(base, tip, .9 * soft((q - .22) / .5));
          float fat = size * mix(.09, .16, r.z) * (1. - .8 * soft((q - .68) / .32)) * soft(q * 9.);
          if (q >= 1. || fat < .004) { hide(); return; }
          vec4 a = viewMatrix * vec4(base, 1.), b = viewMatrix * vec4(tip, 1.);
          vInk.w = max(1., .5 * length(a.xy - b.xy) / fat + 1.);
          vec3 way = normalize(tip - base + 1e-4);
          reach(base - way * (fat + rim_ * .035), tip + way * (fat + rim_ * .035), fat + rim_ * .035, fat * 2., .15);
        } else if (kind < 1.5) {
          float late = .05 * r2.x, q = clamp((p - late) / (1. - late), 0., 1.);
          float grow = spring(q / .16) * (1. - .85 * soft((q - .62) / .38));
          float tall = size * mix(.55, 1.05, r.y) * grow;
          vec3 up = normalize(out_ + vec3(0., mix(.35, 1.5, r2.y), 0.));
          vec3 base = middle + out_ * size * .06;
          if (tall < .02) { hide(); return; }
          reach(base - up * rim_ * .03, base + up * (tall + rim_ * .07), size * mix(.1, .17, r.z) * min(1., grow) + rim_ * .034, .03, .1);
          vShow.x = 1. - soft((q - .82) / .18);
        } else if (kind < 2.5) {
          // Long rays of a spark.
          float q = p / (.45 + .4 * r.y);
          if (q >= 1.) { hide(); return; }
          vec3 up = normalize(out_ + vec3(0., mix(-.1, 1.1, r2.y), 0.));
          float from = size * mix(.12, .95, rush(q)) * mix(.65, 1., r.z), long_ = size * .85 * (1. - q) * mix(.6, 1.1, r2.x);
          reach(middle + up * (from - rim_ * .03), middle + up * (from + long_ + rim_ * .06), size * .07 * (1. - q * .5) + rim_ * .026, .03, .4);
        } else if (kind < 3.5) {
          // Plates that tumble away.
          float q = p, life_ = .75 + .25 * r.y;
          if (q >= life_) { hide(); return; }
          q /= life_;
          float far = size * mix(.35, 1.1, r.z) * rush(q * 1.1), high = size * mix(.35, .95, r.y) * 4. * q * (1. - q * 1.05);
          vec3 at = middle + out_ * far + vec3(0., high, 0.);
          float a = when.x * mix(5., 11., r2.x) + r2.y * TAU, b = when.x * mix(-7., 7., r2.z) + r2.z * TAU;
          vec3 u = vec3(cos(b), 0., sin(b)), n = vec3(sin(b) * sin(a), cos(a), -cos(b) * sin(a)), v = cross(n, u);
          float plate = size * mix(.15, .27, r2.x) * (1. - soft((q - .75) / .25)) * soft(q * 12.);
          vec4 view = viewMatrix * vec4(at, 1.);
          vec3 vu = mat3(viewMatrix) * u, vv = mat3(viewMatrix) * v;
          view.xyz += (vu * corner.x + vv * corner.y) * (plate + rim_ * .035);
          // The outline sits lower, so that the plate looks thick.
          view.y -= rim_ * plate * .22;
          vInk.x = abs((mat3(viewMatrix) * n).z);
          vShow.y = 1.;
          show(closer(view, .2));
        } else {
          float q = p / (.8 + .2 * r.y);
          if (q >= 1. || part.y > part.z * .6) { hide(); return; }
          yaw = form.z > .5 ? yaw : (part.y + .4 * r.x) / floor(part.z * .6 + 1.) * TAU;
          vec3 at = middle + ahead(yaw) * size * mix(.25, 1., rush(q)) + vec3(0., size * (.15 + .75 * r.z) * 3. * q * (1. - q), 0.);
          float big = size * mix(.17, .26, r.y) * spring(q / .2) * (1. - soft((q - .6) / .4)) + rim_ * .04;
          face(at, corner * big, (r2.x - .5) * 9. * q + r2.y * TAU, .25);
        }
      } else if (part.x < 2.5) {
        // Small things that fly in a curve.
        vec3 r = three(when.w * 9.3 + part.y * 4.7), r2 = three(when.w * 2.9 + part.y * 8.3);
        vPart.w = r.y;
        float yaw = form.z > .5 ? place.w + (r.x - .5) * 2. : (part.y + r.x) / part.z * TAU;
        float q = p / (.55 + .45 * r.y);
        if (q >= 1.) { hide(); return; }
        vec3 out_ = ahead(yaw);
        float far = size * mix(.5, 1.35, r.z), high = size * mix(.3, 1.05, r2.x);
        vec3 at = middle + out_ * far * rush(q * .9) + vec3(0., high * 4. * q * (1. - q), 0.);
        float big = size * mix(.035, .08, r2.y) * (1. - soft((q - .55) / .45)) + rim_ * .026;
        if (kind < .5) {
          // Drops are longer while they are fast.
          vec3 way = normalize(out_ * far * (1. - q) + vec3(0., high * 4. * (1. - 2. * q), 0.) * .6);
          float long_ = big * (1. + .8 * (1. - q));
          vInk.w = long_ / big;
          reach(at - way * long_, at + way * long_, big, big * 2., .15);
        } else if (kind < 1.5 || kind > 2.5 && kind < 3.5) face(at, corner * big * vec2(1., 1.35), q * 12. * (r2.z - .5) + r2.z * 6., .15);
        else face(at, corner * big * 1.5, r2.z * 3. + q * 2., .15);
      } else {
        // The first moment.
        vec3 at = middle + vec3(0., .02, 0.);
        float q = p / (kind > 3.5 ? .62 : kind < .5 ? .42 : .34);
        if (q >= 1.) { hide(); return; }
        float big = size * (kind > 3.5 ? .92 : kind < .5 ? .7 : .85) * mix(.35, 1., spring(q / .4));
        vInk.x = q;
        face(at, corner * (big + rim_ * .06), (vPart.w - .5) * .9 + (kind > 3.5 ? 0. : q * .25), .8 + size * .5);
      }
    }
  `,
	fragment: `
    ${crystal}
    ${glossy}
    void decal(vec3 c, float kind) {
      vec2 m = vInk.xy;
      float p = vInk.z, r = length(m), a = atan(m.x, m.y), seed = vPart.w * 70.;
      float pixel = length(vec2(dFdx(m.x), dFdy(m.x))) + .003;
      vec4 picture = vec4(0.);
      if (kind < .5) {
        // A splat with arms, shining like the drops.
        float f = spring(p / .22) * (1. - .25 * soft((p - .5) / .5));
        float arms = roundNoise(a, 9., seed), fine = roundNoise(a, 17., seed + 3.);
        float d = r - f * (.42 + .42 * arms * arms + .1 * fine);
        float fade = 1. - soft((p - .68) / .32);
        over(picture, night(c), inside(d - .035, pixel) * .8 * fade);
        over(picture, dusk(c), inside(d, pixel) * fade);
        over(picture, c, inside(d + .06, pixel) * fade);
        float shine = inside(abs(r - f * .3) - .03, pixel) * step(.5, sin(a * 1. + 2.2) * .5 + .5);
        over(picture, blaze(pale(c, .8), 1.2), shine * fade);
        paint(picture, 0.);
      } else if (kind < 1.5) {
        float f = rush(p / .22), fade = 1. - soft((p - .6) / .4);
        // A sharp star of rime with a bright ridge along every arm and a smaller star between them.
        float turn = seed * TAU, s = sin(turn), k = cos(turn), half_ = PI / 7.;
        vec2 q = mat2(k, s, -s, k) * m / f;
        float d = min(star(q, 7., .34), star(mat2(cos(half_), sin(half_), -sin(half_), cos(half_)) * q * 1.6, 7., .4) / 1.6);
        float arm = abs(mod(atan(q.x, q.y) + half_, 2. * half_) - half_) * length(q);
        over(picture, night(c), inside(d - .035, pixel) * .75 * fade);
        over(picture, mix(c, pale(c, .5), step(0., mod(atan(q.x, q.y) + half_, 2. * half_) - half_)), inside(d, pixel) * .9 * fade);
        over(picture, pale(c, .85), inside(arm - .016, pixel) * inside(d + .02, pixel) * fade);
        paint(picture, 0.);
      } else {
        // The floor lights up in a jagged patch that shrinks.
        float n = 13., t = a / TAU + .5, f = mix(.5, 1., rush(p * 4.)) * (1. - soft(p / .6));
        float tooth = pow(abs(fract(t * n) - .5) * 2., 1.9), tip = mix(.65, 1., one(mod(floor(t * n + .5), n) + seed));
        over(picture, c, inside(r - f * mix(.42, tip, tooth), pixel) * .5);
        over(picture, pale(c, .5), inside(r - f * mix(.3, tip * .65, tooth), pixel) * .5);
        paint(picture, .5);
      }
    }
    void main() {
      begin();
      vec3 c = vTint.rgb;
      float kind = vPart.z, layer = vPart.y;
      if (vPart.x < .5) { decal(c, kind); return; }
      if (vPart.x < 1.5) {
        if (kind < .5) {
          float d = drop(vec2(vAt.x, vAt.y * vInk.w), .42, .96, vInk.w);
          // The light sits in the round end.
          vec2 head = vec2(vAt.x, vAt.y * vInk.w - vInk.w + 1.);
          vec4 body = glossy(head, d, c);
          if (layer < .5) paint(night(c), inside(d), 0.);
          else paint(body, 0.);
        } else if (kind < 1.5) paint(crystal(vAt, vPart.w, c, layer), 0.);
        else if (kind < 2.5) {
          float tall = vAt.y * .5 + .5, d = abs(vAt.x) - sin(PI * pow(tall, .6)) * .96;
          paint(layer < .5 ? night(c) : mix(blaze(c, 1.4), blaze(vec3(1.), 2.2), inside(d + .42)), inside(d * .8), .1);
        } else if (kind < 3.5) {
          // A broken plate: one side is straight, the others are not.
          float seed = vPart.w, a = atan(vAt.x, vAt.y), n = floor(4. + seed * 2.9);
          float side = TAU / n, b = mod(a + seed * 9., side) - side * .5;
          float d = length(vAt) * cos(b) - mix(.66, .8, one(floor((a + seed * 9.) / side) + seed * 20.));
          if (layer < .5) paint(night(c), inside(d - .06), 0.);
          else {
            vec3 tone = mix(dusk(c) * 1.4, c, soft(vInk.x * 1.6 - .1));
            tone = mix(tone, pale(c, .5), inside(abs(d + .13) - .05));
            tone = mix(tone, pale(tone, .35), inside(abs(vAt.x + vAt.y * .4 - .1) - .07) * inside(d + .22));
            paint(tone, inside(d), 0.);
          }
        } else {
          float d = star(vAt * 1.04, 5., .5) - .04;
          vec3 tone = mix(c, pale(c, .62), inside(star(vAt * 1.04, 5., .5) + .16));
          paint(layer < .5 ? night(c) : tone, inside(d), 0.);
        }
      } else if (vPart.x < 2.5) {
        if (kind < .5) {
          float d = drop(vec2(vAt.x, vAt.y * vInk.w), .4, .94, vInk.w);
          if (layer < .5) paint(night(c), inside(d), 0.);
          else paint(glossy(vec2(vAt.x, vAt.y * vInk.w - vInk.w + 1.), d, c), 0.);
        } else if (kind < 1.5 || kind > 2.5 && kind < 3.5) {
          float d = (abs(vAt.x) * 1.1 + abs(vAt.y) - .95) * .7;
          paint(layer < .5 ? night(c) : mix(pale(c, .7), c, step(0., vAt.x + .2 * vAt.y)), inside(d), 0.);
        } else paint(layer < .5 ? night(c) : blaze(pale(c, .7), 1.7), inside(star(vAt, 4., .34)), .1);
      } else {
        float q = vInk.x, seed = vPart.w;
        if (kind < .5) {
          // A fat splat with round lobes. It opens to a ring of goo.
          float a = atan(vAt.y, vAt.x), r = length(vAt), hole = mix(-.35, .96, soft(q * 1.15));
          float edge_ = .72 + .2 * abs(sin(a * 3.5 + seed * 30.)) + .05 * sin(a * 2. + seed * 50.);
          float d = max(r - edge_, hole * (edge_ + .06 * sin(a * 5. + seed * 11.)) - r), fade = 1. - soft((q - .85) / .15);
          if (layer < .5) paint(night(c), inside(d - .05) * fade, 0.);
          else {
            vec3 tone = mix(dusk(c) * 1.2, c, inside(length(vAt - vec2(-.05, .08)) - edge_ * .86));
            tone = mix(tone, pale(c, .45), inside(length(vAt - vec2(-.08, .14)) - edge_ * .6));
            tone = mix(tone, blaze(vec3(1.), 1.4), inside(length((vAt - vec2(-.27, .37)) * vec2(1., 1.45)) - .15));
            tone = mix(tone, blaze(vec3(1.), 1.4), inside(length((vAt - vec2(-.02, .47)) * vec2(1., 1.3)) - .06));
            paint(tone, inside(d) * fade, 0.);
          }
        } else {
          // Comic star: spikes of two lengths. It opens from the inside at the end.
          float n = kind > 3.5 ? 11. : 8., a = atan(vAt.x, vAt.y) + seed * 3.;
          float tooth = abs(fract(a / TAU * n) - .5) * 2., id = floor(a / TAU * n + .5);
          float longer = mix(.7, 1., one(mod(id, n) + seed * 30.)), r = length(vAt);
          float d = (r - mix(kind > 3.5 ? .56 : .32, longer, pow(tooth, kind > 3.5 ? 1.45 : 1.8))) * .6;
          // The hole of the outline is wider, or its dark color would show along the soft edge.
          float hole = mix(.14, 1.02, soft((q - .5) / .5)) + (layer < .5 ? .04 : 0.);
          float open_ = q < .5 ? 1. : inside(hole * longer - r + (tooth - .5) * .12 * min(1., hole * 3.), .02 + px.x);
          if (layer < .5) paint(night(c), inside(d - .02) * open_, 0.);
          else {
            vec3 tone = mix(c, pale(c, .5), inside((r - mix(.42, longer * .8, tooth)) * .6));
            tone = mix(tone, blaze(vec3(1.), 1.6), inside((r - mix(.3, longer * .62, tooth)) * .6));
            paint(tone, inside(d + .02) * open_, .08);
          }
        }
      }
    }
  `,
};
