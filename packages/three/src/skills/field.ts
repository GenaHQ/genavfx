import { pieces } from "./skill-geometry";
import type { PoolOptions } from "./skill-pool";
import { glossy, puff, tongue } from "./skill-shapes";

/** Areas on the floor. `form` holds the kind (fire 0, stink 1, web 2, dust 3, goo 4), the radius and the seconds left. */
export const field: PoolOptions = {
	capacity: 40,
	order: 1,
	fade: 0.45,
	parts: (level) => [
		...pieces(0, 1),
		...pieces(1, [9, 15, 22][level], 4),
		...pieces(2, [4, 8, 13][level], 2),
	],
	vertex: `
    /** Even places in a disc. */
    vec2 spread(float i, float n) {
      float r = sqrt((i + .6) / n), a = i * 2.39996 + when.w;
      return vec2(cos(a), sin(a)) * r;
    }
    void main() {
      float kind = form.x, size = form.y, age = when.x, layer = part.w, rim_ = layer < .5 ? 1. : 0.;
      vAt = corner;
      vPart = vec4(part.xw, kind, one(when.w));
      vTint = tint;
      vShow = vec2(1.);
      vInk = vec4(0.);
      if (age < 0. || tint.w <= 0.) { hide(); return; }
      // It spreads at once and shrinks over its last moments.
      float left = soft(form.z / .7) * (1. - when.z), whole = spring(age / .32) * mix(.35, 1., left);
      vec3 middle = place.xyz;
      if (part.x < .5) {
        vInk = vec4(corner * 1.25, age, left);
        vShow.x = soft(left * 2.);
        lie(middle + vec3(corner.x, 0., corner.y) * size * 1.25 * whole, .05);
        return;
      }
      vec3 r = three(when.w * 3.1 + part.y * 7.3), r2 = three(when.w * 5.9 + part.y * 2.7);
      if (part.x < 1.5) {
        if (kind < .5) {
          // Flames that rise and go out again, each time a little elsewhere.
          float turn = age * mix(1.1, 1.8, r.x) + r.y, q = fract(turn), id = floor(turn);
          vec3 r3 = three(when.w + part.y * 3.3 + mod(id, 499.) * 9.7) - .5;
          vec2 at = spread(part.y, part.z) * .88 + r3.xy * .22;
          float inner = 1. - .55 * dot(at, at);
          float big = min(size, 1.8);
          float tall = big * mix(.5, .95, r.z) * inner * soft(q / .3) * (1. - soft((q - .55) / .45)) * left * min(1., age / .2) + .04;
          float share = layer < .5 ? 1. : layer < 1.5 ? 1. : layer < 2.5 ? .68 : .36;
          tall *= share;
          float wide = big * mix(.15, .24, r.x) * inner * share * left * soft(q / .2) * (1. - soft((q - .7) / .3)) + rim_ * .04;
          if (tall < .06 || wide < .012) { hide(); return; }
          vPart.w = r.y;
          vInk = vec4(q, age, 0., 0.);
          vec3 base = middle + vec3(at.x, 0., at.y) * size * whole;
          reach(base - vec3(0., .05 + rim_ * .03, 0.), base + vec3(0., tall + rim_ * .07, 0.), wide, .02, .12);
        } else if (kind < 1.5) {
          if (layer > 1.5) { hide(); return; }
          // A low cloud that rolls around the middle.
          vec2 at = spread(part.y, part.z);
          float q = fract(age * mix(.22, .38, r.x) + r.y), a = age * .5 * (r.z > .5 ? 1. : -.8);
          at = vec2(cos(a) * at.x - sin(a) * at.y, sin(a) * at.x + cos(a) * at.y) * .82;
          float ball = size * mix(.15, .26, r.z) * soft(q / .3) * (1. - soft((q - .6) / .4)) * left * min(1., age / .3);
          if (ball < .03) { hide(); return; }
          vPart.w = r.x;
          vec3 where_ = middle + vec3(at.x, 0., at.y) * size * whole + vec3(0., size * (.1 + .22 * q), 0.);
          face(where_, corner * (ball + rim_ * .045), age * (r.x - .5), .15);
        } else if (kind > 2.5 && kind < 3.5) {
          if (layer > 1.5) { hide(); return; }
          // Scales that hang in the air and turn.
          vec2 at = spread(part.y, part.z) * .95;
          float q = fract(age * mix(.3, .5, r.x) + r.y), flip = cos(age * mix(3., 6., r.z) + r.x * 9.);
          float big = min(size, 2.5) * mix(.04, .075, r.z) * sin(PI * q) * left + rim_ * .024;
          vec3 where_ = middle + vec3(at.x, 0., at.y) * size * whole + vec3(sin(age * 2. + r.x * 9.) * .1, size * (.08 + .4 * q * r2.x), cos(age * 1.7 + r.y * 9.) * .1);
          vInk = vec4(flip, 0., 0., 0.);
          face(where_, corner * big * vec2(1., .3 + .7 * abs(flip)) , r2.y * 6. + age * .8, .1);
        } else hide();
        return;
      }
      vPart.w = r2.x;
      if (kind < .5) {
        // Embers
        float q = fract(age * mix(.8, 1.4, r.x) + r.y);
        vec2 at = spread(part.y + .5, part.z) * .8;
        vec3 where_ = middle + vec3(at.x + sin(age * 4. + r.z * 9.) * .08, 0., at.y) * size + vec3(0., size * (.2 + .9 * r.z) * q, 0.);
        float big = size * mix(.022, .04, r.x) * (1. - q) * left + rim_ * .018;
        if (left < .05) { hide(); return; }
        face(where_, corner * big, age * 3. + r.x * 6., .15);
        vInk.x = q;
      } else if (kind < 1.5 || kind > 3.5) {
        // Bubbles that swell on the surface and burst.
        float turn = age * mix(.6, 1.1, r.x) + r.y, q = fract(turn), id = floor(turn);
        vec3 r3 = three(when.w * 2.3 + part.y * 5.3 + mod(id, 499.) * 3.9);
        float a = r3.x * TAU, far = sqrt(r3.y) * .74;
        float ball = size * mix(.055, .125, r3.z) * soft(q / .6) * left;
        float pop = soft((q - .82) / .18);
        ball *= 1. + .45 * pop;
        if (ball < .015) { hide(); return; }
        vInk = vec4(pop, 0., 0., 0.);
        vec3 where_ = middle + vec3(sin(a), 0., cos(a)) * far * size * whole + vec3(0., ball * .55, 0.);
        face(where_, corner * (ball + rim_ * .03), 0., .1);
      } else {
        // Glints: dew on the web, sparkle in the dust.
        float turn = age * mix(.7, 1.3, r.x) + r.y, q = fract(turn), id = floor(turn);
        vec3 r3 = three(when.w * 2.3 + part.y * 5.3 + mod(id, 499.) * 3.9);
        float a = r3.x * TAU, far = sqrt(r3.y) * .85;
        float big = size * mix(.06, .13, r3.z) * pow(sin(PI * q), 3.) * left + rim_ * .02;
        if (big < .03) { hide(); return; }
        face(middle + vec3(sin(a) * far * size, .08 + size * .2 * step(2.5, kind) * r3.z, cos(a) * far * size), corner * big, .3 + q * .8, .1);
      }
    }
  `,
	fragment: `
    ${glossy}
    ${puff}
    ${tongue}
    /** Distance to the threads of a web between uneven anchors. \`body\` is the distance to its outer edge. */
    float web(vec2 m, float seed, out float body, out float knot) {
      const float arms = 9.;
      float a = atan(m.x, m.y) + seed, r = length(m), k = floor(a / TAU * arms), x = fract(a / TAU * arms);
      float a0 = k + (one(mod(k, arms) + seed * 9.) - .5) * .5, a1 = k + 1. + (one(mod(k + 1., arms) + seed * 9.) - .5) * .5;
      // The cell may start a little before or after its even place.
      float here = a / TAU * arms;
      if (here < a0) { a1 = a0; k -= 1.; a0 = k + (one(mod(k + arms, arms) + seed * 9.) - .5) * .5; }
      else if (here > a1) { a0 = a1; k += 1.; a1 = k + 1. + (one(mod(k + 1., arms) + seed * 9.) - .5) * .5; }
      float r0 = mix(.78, 1.12, one(mod(k + arms, arms) + seed * 4.)), r1 = mix(.78, 1.12, one(mod(k + 1. + arms, arms) + seed * 4.));
      float t = clamp((here - a0) / max(a1 - a0, .05), 0., 1.), wide = (a1 - a0) * TAU / arms * r;
      float spoke = min(t, 1. - t) * wide, limit = mix(r0, r1, t);
      // Threads across sag toward the middle between two arms.
      float sag = 1. - .8 * t * (1. - t), turnR = r / (limit * sag);
      body = (turnR - 1.) * limit * sag;
      float rows = 5.4, across = abs(fract(pow(turnR, .85) * rows + .12) - .5) / rows * limit * .95;
      float thread = body < .02 ? across : 1.;
      // Every arm is glued to the floor at its own distance.
      float tip = t < .5 ? r0 : r1;
      knot = length(vec2(spoke, r - tip));
      return min(r > tip ? 1. : spoke, thread);
    }
    void decal(vec3 c, float kind) {
      vec2 m = vInk.xy;
      float t = vInk.z, left = vInk.w, r = length(m), a = atan(m.x, m.y), seed = vPart.w;
      float pixel = length(vec2(dFdx(m.x), dFdy(m.x)));
      vec4 picture = vec4(0.);
      if (kind < .5) {
        // Scorched ground with glowing cracks and a burning edge.
        float torn = roundNoise(a, 13., seed * 40.) * .16 + roundNoise(a, 31., seed * 20. + t * 3.) * .06, d = r - .86 - torn;
        float n = noise(m * 5.5 + seed * 40.), crack = abs(noise(m * 4.2 + seed * 90.) - .5);
        over(picture, vec3(.045, .012, .008), inside(d, .05) * .88);
        over(picture, vec3(.13, .03, .012), inside(d, pixel) * step(.55, n) * .85);
        float hot = .5 + .5 * sin(t * 5. + n * 9.);
        over(picture, blaze(vec3(1., .3, .02), 1.5), inside(d + .06, .03) * inside(crack - .035 - .02 * hot, .02));
        over(picture, blaze(vec3(1., .2, .01), 1.4), inside(abs(d + .02) - .045, pixel));
        over(picture, blaze(vec3(1., .72, .16), 1.7), inside(abs(d + .015) - .018, pixel));
        paint(picture, .05);
      } else if (kind < 1.5 || kind > 3.5) {
        // A puddle with a moving edge, a dark rim and light that slides over it.
        float edge_ = .82 + .13 * sin(a * 3. + seed * 20. + t * .9) * .6 + .1 * (roundNoise(a, 9., seed * 30.) - .3) + .015 * sin(a * 11. - t * 3.);
        float d = r - edge_;
        vec3 dark = kind < 1.5 ? vec3(.075, .012, .14) : night(c);
        over(picture, dark, inside(d - .035, pixel) * .95);
        over(picture, kind < 1.5 ? vec3(.2, .06, .3) : dusk(c), inside(d, pixel));
        vec2 q = m + vec2(noise(m * 3. + t * .5), noise(m * 3. + 30. - t * .45)) * .22;
        over(picture, mix(dusk(c), c, kind < 1.5 ? .55 : 1.), inside(d + .075, pixel) * .95);
        float swirl = noise(q * 3.4 + seed * 60.);
        over(picture, kind < 1.5 ? c : pale(c, .16), inside(d + .13, pixel) * inside(.55 - swirl, .02) * .9);
        // Light from the upper left.
        float shine = inside(abs(d + .16 + .02 * sin(a * 5. + t)) - .026, pixel) * inside(abs(mod(a + 1.9 + PI, TAU) - PI) - .5, .05);
        shine = max(shine, inside(length((m - vec2(-.28, -.36)) * vec2(1., 1.5)) - .075, pixel));
        over(picture, blaze(pale(c, .85), 1.2), shine);
        paint(picture, 0.);
      } else if (kind < 2.5) {
        float grow = rush(t / .3), body, knot, low, low2;
        vec2 p = m / max(grow, .1);
        float wide = .017, line_ = web(p, seed * 6., body, knot), under = web(p - vec2(.018, .03), seed * 6., low, low2);
        // Sticky film, the shadow of the threads, then the threads.
        over(picture, dusk(c) * .5, inside(body, .03) * .3);
        over(picture, vec3(.02, .05, .03), max(inside(under - wide * 1.4, pixel * 1.5), inside(low2 - .075, pixel)) * .6);
        over(picture, dusk(c), max(inside(line_ - wide - .011, pixel), inside(knot - .078, pixel)));
        over(picture, blaze(pale(c, .8), 1.15), max(inside(line_ - wide, pixel), inside(knot - .058, pixel)));
        over(picture, pale(c, .8), inside(length(p) - .085, pixel));
        paint(picture, 0.);
      } else {
        // Powder in dots that get smaller outward, stirred into a slow whirl of three arms.
        float whirl = a / TAU * 3. + r * 1.15 - t * .3 + seed * 9., arm = 1. - abs(fract(whirl) - .5) * 2.;
        float limit = .84 + .14 * arm, thin = clamp((limit - r) / .5, 0., 1.);
        over(picture, mix(c, dusk(c), .6), inside(r - limit * .8 + .1 * (1. - arm), pixel) * .5);
        const mat2 turned = mat2(.866, .5, -.5, .866);
        vec2 g = turned * m * 11.;
        float dots = length(fract(g) - .5) - mix(.1, .62, arm) * sqrt(thin);
        over(picture, night(c), inside(dots - .13, pixel * 11.) * step(.02, thin) * .55);
        over(picture, mix(c, pale(c, .45), step(.62, arm)), inside(dots, pixel * 11.) * step(.02, thin));
        paint(picture, 0.);
      }
    }
    void main() {
      begin();
      vec3 c = vTint.rgb;
      float kind = vPart.z, layer = vPart.y, seed = vPart.w;
      if (vPart.x < .5) { decal(c, kind); return; }
      if (vPart.x < 1.5) {
        if (kind < .5) {
          vec3 tone = layer < .5 ? vec3(.2, .012, .008) : layer < 1.5 ? vec3(1., .13, .012) : layer < 2.5 ? blaze(vec3(1., .5, .02), 1.35) : blaze(vec3(1., .93, .5), 2.);
          paint(tone, inside(tongue(vAt, seed, vInk.y), max(px.x, .04)), layer > 1.5 ? .1 : 0.);
        } else if (kind < 1.5) {
          paint(puff(vAt, seed, 0., pale(c, .5), mix(c, vec3(.75, .72, .08), .35), layer < .5 ? vec3(.075, .012, .14) : dusk(c) * .75, layer), 0.);
        } else {
          // Wing scales
          float d = max(length(vAt - vec2(.5, 0.)), length(vAt + vec2(.5, 0.))) - 1.12;
          paint(layer < .5 ? night(c) : mix(c, blaze(vec3(1., .96, .8), 1.4), soft(vInk.x)), inside(d), 0.);
        }
        return;
      }
      if (kind < .5) paint(layer < .5 ? vec3(.2, .012, .008) : blaze(vec3(1., .75, .2), 1.8), inside((abs(vAt.x) + abs(vAt.y) - .95) * .7), .1);
      else if (kind < 1.5 || kind > 3.5) {
        float pop = vInk.x, r = length(vAt), hole = pop * .96;
        float shape = inside(r - .95) * inside(hole - r, .03 + px.x);
        vec3 dark = kind < 1.5 ? vec3(.075, .012, .14) : night(c);
        if (layer < .5) paint(dark, inside(r - .98) * inside(hole - r, .03 + px.x), 0.);
        else {
          vec4 ball = glossy(vAt, r - .95, kind < 1.5 ? pale(c, .15) : c);
          paint(ball.rgb / max(ball.a, .01), shape, 0.);
        }
      } else paint(layer < .5 ? dusk(c) : blaze(vec3(1.), 1.8), inside(star(vAt, 4., .24)), .1);
    }
  `,
};
