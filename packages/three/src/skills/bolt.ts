import { pieces, strips } from "./skill-geometry";
import type { PoolOptions } from "./skill-pool";
import { glossy, puff } from "./skill-shapes";

/**
 * Projectiles. `form` holds the kind (blade 0, saw 1, spit 2, shard 3), the width, the way flown so far and the turn,
 * `wake` the end of the trail and whether the game turns the body.
 */
export const bolt: PoolOptions = {
	capacity: 60,
	extra: ["wake"],
	order: 1.75,
	fade: 0.16,
	parts: (level) => [
		...pieces(0, 1),
		...strips(1, 1, [8, 12, 16][level], 2),
		...pieces(4, [4, 8, 13][level], 2),
		...strips(2, 1, [14, 22, 30][level], 2, 4),
		...pieces(3, 1, 2),
	],
	vertex: `
    /** Outline of the blade of water: \`x\` across from -1 to 1, \`v\` up from 0 to 1. */
    vec3 crescent(float x, float v, float size, float age) {
      float bow = 1. - x * x, high = size * .74 * pow(max(0., bow), .6) * (1. + .07 * sin(age * 21. + x * 5.));
      vec3 f = ahead(place.w), side = aside(place.w);
      // The middle runs in front and the crest curls forward.
      return vec3(place.x, uFloor, place.z) + side * x * size * .5 + f * size * (.42 * bow - .24 + .3 * v * v * bow) + vec3(0., v * high, 0.);
    }
    void main() {
      float kind = form.x, size = form.y, age = when.x, layer = part.w, rim_ = layer < .5 ? 1. : 0.;
      float born = spring(age / .12), leave = 1. - when.z;
      vAt = corner;
      vPart = vec4(part.xw, kind, one(when.w));
      vTint = tint;
      vShow = vec2(1.);
      vInk = vec4(0.);
      if (age < 0. || tint.w <= 0.) { hide(); return; }
      size *= mix(.35, 1., born) * mix(1., kind < .5 ? .7 : .4, when.z);
      vec3 f = ahead(place.w), side = aside(place.w), middle = place.xyz;
      vec3 tail = wake.xyz;
      float turn = wake.w > .5 ? form.w : age * (kind > 2.5 ? 17. : 24.) + when.w;
      if (part.x < .5) {
        // Foam behind the blade, or a shadow on the floor.
        if (kind < .5) {
          float long_ = min(form.z, size * 1.7) + size * .35;
          float y = corner.y * .5 + .5;
          vec3 at = vec3(middle.x, uFloor, middle.z) - f * (y * long_ - size * .2) + side * corner.x * size * .62;
          vInk = vec4(corner.x, y, age, long_ / size);
          vShow.x = leave;
          lie(at, .05);
        } else {
          vShow.x = leave * (1. - soft((middle.y - uFloor - .4) / 2.4)) * .5;
          lie(vec3(middle.x, uFloor, middle.z) + vec3(corner.x, 0., corner.y) * size * .62, .04);
        }
      } else if (part.x < 1.5) {
        // Trail from the end of the wake to the body, bent when the body has turned.
        if (kind < .5 || form.z < .05) { hide(); return; }
        float u = corner.x * .5 + .5;
        vec3 bend = middle - f * length(tail - middle) * .5;
        vec3 at = mix(mix(tail, bend, u), mix(bend, middle, u), u), next = mix(bend - tail, middle - bend, u);
        vec2 along = (viewMatrix * vec4(next, 0.)).xy;
        along = length(along) > 1e-4 ? normalize(along) : vec2(1., 0.);
        float wide = size * (kind < 1.5 ? .34 : kind < 2.5 ? .4 : .3) * pow(u, kind < 2.5 ? .8 : 1.2) * leave + rim_ * .03 * soft(u * 5.);
        vec4 view = viewMatrix * vec4(at, 1.);
        view.xy += vec2(-along.y, along.x) * corner.y * wide;
        vInk = vec4(u, age, wide, 0.);
        vShow.y = at.y - uFloor;
        show(closer(view, 0.));
      } else if (part.x < 2.5) {
        if (kind > .5) { hide(); return; }
        // The outline is the same wall, a little larger.
        float grow = rim_ * .045;
        vec3 at = crescent(corner.x * .999, corner.y * .5 + .5, size + grow * 2., age);
        at -= f * grow * (corner.y > 0. ? -1. : 1.) + vec3(0., grow * .3, 0.);
        vInk = vec4(corner.x, corner.y * .5 + .5, age, size);
        vShow = vec2(leave, 1.);
        show(closer(viewMatrix * vec4(at, 1.), .12 - rim_ * .02));
      } else if (part.x < 3.5) {
        if (kind < .5) { hide(); return; }
        if (kind < 1.5) {
          // A disc that leans into its flight. Its outline sits lower and gives it thickness.
          vec3 up = normalize(vec3(0., 1., 0.) + side * .22 - f * .16), u = normalize(cross(up, f)), v = cross(u, up);
          float big = size * .5 + rim_ * .035;
          vec3 at = middle + (u * corner.x + v * corner.y) * big - vec3(0., rim_ * size * .07, 0.);
          vInk = vec4(turn, big, 0., 0.);
          vShow.x = leave;
          vShow.y = 1.;
          show(closer(viewMatrix * vec4(at, 1.), .15 - rim_ * .02));
        } else if (kind < 2.5) {
          // Wobbles as it flies, longer along its way.
          float wob = sin(age * 19. + when.w) * .1;
          vec3 way = middle - tail;
          way = length(way) > .02 ? normalize(way) : f;
          float big = size * .5, long_ = big * (1.12 + wob);
          vInk = vec4(0., 0., 0., 1.);
          face(middle, corner * vec2(big * (1. - wob * .7), long_) + corner * rim_ * .04, 0., size * .3);
          vShow.x = leave;
        } else {
          // A plate that spins and tumbles.
          float a = turn, b = sin(age * 7. + when.w) * .7;
          vec3 u = f * cos(a) + side * sin(a), n = normalize(vec3(0., 1., 0.) + side * b * .8 + f * cos(age * 5. + when.w) * .4);
          u = normalize(u - n * dot(u, n));
          vec3 v = cross(n, u);
          float big = size * .5 + rim_ * .03;
          vec3 at = middle + (u * corner.x + v * corner.y) * big - vec3(0., rim_ * size * .09, 0.);
          vInk = vec4(dot(normalize(cameraPosition - middle), n), 0., 0., 0.);
          vShow = vec2(leave, 1.);
          show(closer(viewMatrix * vec4(at, 1.), .15 - rim_ * .02));
        }
      } else {
        vec3 r = three(when.w * 3.9 + part.y * 6.1);
        vPart.w = r.x;
        if (kind < .5) {
          // Foam at the foot of the blade and spray from both ends.
          float x = (part.y + .5) / part.z * 2. - 1., q = fract(age * mix(1.9, 2.8, r.y) + r.z);
          vec3 at = crescent(x * .97, 0., size, age) - f * size * q * .42 + side * x * size * .16 * q;
          float big = size * mix(.075, .13, r.x) * (1. - soft((q - .35) / .65) * .85) * soft(q * 8. + .4) * leave;
          at.y += big * .5 + size * .16 * r.y * 4. * q * (1. - q);
          face(at, corner * (big + rim_ * .032), r.y * 6., .2);
        } else {
          if (form.z < .1) { hide(); return; }
          float q = fract(age * mix(2.2, 3.4, r.y) + r.z);
          vec3 at = mix(middle, tail, q * (kind < 2.5 ? .95 : .8));
          float spread = size * (kind < 1.5 ? .5 : .22);
          at += side * (r.x - .5) * 2. * spread * (kind < 1.5 ? .5 + q : 1.) + vec3(0., (r.y - .5) * spread + (kind < 1.5 ? size * .9 * q * (1. - q) * r.z : -size * .5 * q * q), 0.);
          float big = size * mix(.07, .14, r.x) * (kind < 1.5 ? .55 : kind < 2.5 ? 1.25 : .5) * (1. - q) * leave + rim_ * .022;
          vInk = vec4(q, 0., 0., 1.);
          if (kind < 1.5) reach(at + f * big * 2., at - f * big * 2. + vec3(0., big * 1.5, 0.), big, .02, .1);
          else face(at, corner * big * (kind < 2.5 ? 1. : 1.8), r.y * 6. * step(2.5, kind), .1);
        }
      }
    }
  `,
	fragment: `
    ${glossy}
    ${puff}
    void main() {
      begin();
      vec3 c = vTint.rgb;
      float kind = vPart.z, layer = vPart.y, seed = vPart.w;
      if (vPart.x < .5) {
        if (kind > .5) {
          paint(vec3(.012, .03, .01), inside(length(vAt) - .92, px.x * 2.) * .8, 0.);
          return;
        }
        // A wet track that runs out in a point, with foam along both sides and ripples between them.
        float x = abs(vInk.x), y = vInk.y, t = vInk.z, long_ = vInk.w, along = y * long_ + t * 9.;
        float wide = .82 * pow(max(0., 1. - y), .6) * (.9 + .2 * noise(vec2(along * 2.6, 3.)));
        // It begins at the foot of the blade, which is bent in the same way.
        float d = max(x - wide, (.02 + .65 * x * x - y * long_) * 1.6), foam = .05 + .13 * noise(vec2(along * 5., 9.)) * (1. - y);
        float ripple = abs(fract((y * long_ - x * x * .5 + t * 7.) * 2.) - .5) - .17 * (1. - y);
        vec4 picture = vec4(0.);
        over(picture, night(c), inside(d - .06, px.x) * .7);
        over(picture, mix(dusk(c), c, .4), inside(d, px.x) * .92);
        over(picture, pale(c, .4), inside(ripple, px.y * long_ * 2.) * inside(d + foam + .06, px.x));
        over(picture, vec3(1.), inside(-d - foam, px.x) * inside(d, px.x));
        paint(picture, 0.);
      } else if (vPart.x < 1.5) {
        float u = vInk.x, v = abs(vAt.y);
        if (layer < .5) paint(night(c), inside(v - 1., px.y) * .75 * soft(u * 2.5), 0.);
        else {
          vec3 tone = kind < 1.5 ? pale(c, .5) : c;
          tone = mix(tone, pale(c, kind < 1.5 ? .85 : .5), inside(abs(vAt.y - .15) - .42, px.y));
          float cut = kind < 1.5 ? inside(noise(vec2(u * 4. - vInk.y * 12., vAt.y * 2.4)) - u * 1.5, .1) : 1.;
          paint(tone, inside(v - 1., px.y) * cut * soft(u * 1.6), .05);
        }
      } else if (vPart.x < 2.5) {
        float x = vInk.x, v = vInk.y, t = vInk.z;
        float wavy = noise(vec2(x * 7. + 20., t * 5.)) - .5, tips = soft((1. - abs(x)) * 7.);
        if (layer < .5) { paint(night(c), tips * .92, 0.); return; }
        float pixel = px.y * .5, flow = noise(vec2(x * 9. + 3., v * 2.2 + t * 4.5));
        // Dark water below, light above, a crest of foam with a scalloped lower edge.
        vec3 tone = mix(dusk(c), c, inside(.26 + .16 * wavy - v, pixel * 2.));
        tone = mix(tone, pale(c, .42), inside(.52 + .22 * (flow - .5) - v, pixel * 2.));
        tone = mix(tone, pale(c, .62), inside(abs(flow - .5) - .035, .03) * step(v, .7));
        float scallop = abs(sin(x * 11. + t * 6. + seed * 9.));
        tone = mix(tone, blaze(vec3(1.), 1.25), inside(.74 + .13 * scallop - v, pixel));
        paint(tone, tips * mix(.88, 1., v), 0.);
      } else if (vPart.x < 3.5) {
        if (kind < 1.5) {
          // A blade with raked teeth, a dark ring, a hub, and two glints that stand still while it turns.
          float a = atan(vAt.x, vAt.y), r = length(vAt), n = 9., tooth = fract((a + vInk.x) / TAU * n);
          float d = (r - mix(.985, .74, tooth)) * .85;
          if (layer < .5) { paint(night(c), inside(d - .03), 0.); return; }
          vec3 steel = pale(c, .55), tone = steel;
          tone = mix(tone, c, inside(.63 - r));
          tone = mix(tone, dusk(c), inside(abs(r - .56) - .035));
          float spokes = abs(fract((a + vInk.x) / TAU * 3.) - .5) * 2.;
          tone = mix(tone, dusk(c), inside(abs(r - .4) - .1) * inside(.42 - spokes, .05));
          tone = mix(tone, steel, inside(r - .24));
          tone = mix(tone, night(c), inside(r - .1));
          float glint = inside(abs(abs(a - .75) - PI * .5) * r - .1 * r - .02, .04);
          tone = mix(tone, blaze(vec3(1.), 1.35), max(glint * inside(.27 - r) * .85, inside(abs(d + .05) - .028)));
          paint(tone, inside(d), 0.);
        } else if (kind < 2.5) {
          float d = length(vAt) - .97;
          paint(layer < .5 ? vec4(night(c), 1.) * inside(d) : glossy(vAt, d, c), 0.);
        } else {
          // A chip of shell with three ribs.
          vec2 p = vAt;
          float a = atan(p.x, p.y), b = mod(a, TAU / 5.) - TAU / 10.;
          float d = length(p) * cos(b) - .76 + .13 * one(floor(a / TAU * 5. + 5.) + seed * 9.);
          if (layer < .5) { paint(night(c), inside(d - .03), 0.); return; }
          vec3 tone = mix(c, pale(c, .55), soft(abs(vInk.x) * 2.4 - 1.3));
          tone = mix(tone, dusk(c), inside(abs(fract(length(p - vec2(0., -1.1)) * 2.6) - .5) - .1, .09) * inside(d + .12));
          tone = mix(tone, blaze(pale(c, .8), 1.2), inside(abs(d + .07) - .05));
          paint(tone, inside(d), 0.);
        }
      } else {
        if (kind < .5) {
          paint(puff(vAt, seed, 0., blaze(vec3(1.), 1.15), pale(c, .82), dusk(c), layer), 0.);
        } else if (kind < 1.5) paint(layer < .5 ? night(c) : blaze(mix(vec3(1., .85, .4), vec3(1.), .4), 1.6), inside((abs(vAt.x) + abs(vAt.y) - .95) * .7), .1);
        else if (kind < 2.5) {
          float d = length(vAt) - .95;
          paint(layer < .5 ? vec4(night(c), 1.) * inside(d) : glossy(vAt, d, c), 0.);
        } else paint(layer < .5 ? night(c) : blaze(pale(c, .8), 1.4), inside(star(vAt, 4., .34)), .1);
      }
    }
  `,
};
