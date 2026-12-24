import { outline, type Part, pieces, strips } from "./skill-geometry";
import type { PoolOptions } from "./skill-pool";

/** Most points of a chain, and the kinks between two of them. */
export const chainPoints = 6;
const kinks = 8;

/** Lightning through points. `form` holds the number of points and the width, `p0` to `p5` the points. */
export const chain: PoolOptions = {
	capacity: 24,
	extra: ["p0", "p1", "p2", "p3", "p4", "p5"],
	order: 1.8,
	parts: (level) => {
		// All glows, then all bodies, then all cores, so that branches grow out of the bolt.
		const bolt = [outline, 1, 2].flatMap((layer) =>
			[
				...strips(0, 1, kinks * (chainPoints - 1)),
				...strips(1, [5, 10, 15][level], 5),
			].map((part): Part => ({ ...part, layer })),
		);
		return [
			...pieces(2, chainPoints),
			...pieces(4, [0, 12, 24][level], 2),
			...bolt,
			...pieces(3, chainPoints, 2),
		];
	},
	vertex: `
    const float KINKS = ${kinks}.;
    vec3 node(float i) {
      return i < .5 ? p0.xyz : i < 1.5 ? p1.xyz : i < 2.5 ? p2.xyz : i < 3.5 ? p3.xyz : i < 4.5 ? p4.xyz : p5.xyz;
    }
    /** Corner number \`k\` of the bolt. It keeps its large shape and trembles in steps. */
    vec3 kink(float k, float last, float beat) {
      k = clamp(k, 0., last);
      float s = min(floor(k / KINKS), form.x - 2.), t = k / KINKS - s;
      vec3 a = node(s), b = node(s + 1.), d = b - a;
      float len = max(length(d), 1e-3);
      vec3 side = normalize(cross(d, vec3(0., 1., 0.)) + vec3(1e-4, 0., 0.)), up = cross(side, d) / len;
      vec3 r = three(when.w + k * 3.1) - .5 + (three(when.w * 1.3 + k * 5.7 + beat * 41.) - .5) * .55;
      // Corners alternate, which gives the bolt its zigzag.
      r.x += (mod(k, 2.) - .5) * .75;
      float free = min(1., 5.5 * t * (1. - t));
      return a + d * t + (side * r.x + up * r.y * .7) * min(.62, .1 + len * .15) * free + vec3(0., sin(PI * t) * len * .06, 0.);
    }
    vec2 flat_(vec3 world) { return (viewMatrix * vec4(world, 1.)).xy; }
    void main() {
      float p = when.x / max(when.y, 1e-3), last = (form.x - 1.) * KINKS, beat = floor(when.x / .055);
      float head = clamp(p / .2, 0., 1.) * last, layer = part.w;
      vAt = corner;
      vPart = vec4(part.xw, part.y, one(when.w + part.y * 2.3));
      vTint = tint;
      vShow = vec2(1.);
      vInk = vec4(p, 0., 0., 0.);
      if (when.x < 0. || tint.w <= 0.) { hide(); return; }
      // Full at the strike, then thinner with every tremble.
      float power = mix(1., .3, soft((p - .3) / .7)) * mix(.75, 1.2, one(beat * 7. + when.w));
      float thick = form.y * .5 * power * (layer < 1.5 ? 1.15 : .5);
      if (part.x < .5) {
        float k = min(floor((corner.x * .5 + .5) * ${kinks * (chainPoints - 1)}. + .5), last);
        k = min(k, head);
        vec3 at = kink(k, last, beat);
        vec2 mid = flat_(at), before = mid - flat_(kink(floor(k - .001), last, beat)), after = flat_(kink(ceil(k + .001), last, beat)) - mid;
        before = length(before) > 1e-4 ? normalize(before) : normalize(after + 1e-5);
        after = length(after) > 1e-4 ? normalize(after) : before;
        vec2 way = normalize(before + after + 1e-5), across = vec2(-way.y, way.x);
        float miter = 1. / max(.55, dot(across, vec2(-before.y, before.x)));
        float swell = mix(.7, 1.25, one(k * 3.7 + when.w)) * mix(1.1, .8, k / last);
        vec4 view = viewMatrix * vec4(at, 1.);
        view.xy += across * corner.y * (thick * swell + (layer < .5 ? .045 : 0.)) * miter;
        vInk = vec4(p, k, when.w, 0.);
        show(closer(view, .5));
      } else if (part.x < 1.5) {
        // Side branches that thin out.
        vec3 r = three(when.w * 2.7 + part.y * 9.1 + floor(beat * .5) * 13.);
        float root = floor((part.y + r.x) / part.z * last), step_ = floor((corner.x * .5 + .5) * 5. + .5);
        if (root > head) { hide(); return; }
        vec3 at = kink(root, last, beat), way = normalize(kink(root + 2., last, beat) - at + 1e-4);
        way = normalize(way * .7 + (r - .5) * vec3(2.2, 1.1, 2.2));
        float long_ = form.y * mix(3.2, 7., r.z) * power;
        vec3 side = normalize(cross(way, vec3(.3, 1., .2)));
        float jag = step_ < .5 ? 0. : (mod(step_, 2.) - .5) * long_ * .22;
        vec3 here = at + way * long_ * step_ / 5. + side * jag;
        vec2 along = normalize(flat_(at + way) - flat_(at) + 1e-5);
        vec4 view = viewMatrix * vec4(here, 1.);
        view.xy += vec2(-along.y, along.x) * corner.y * (thick * .7 * (1. - step_ / 5.) + (layer < .5 ? .03 * (1.1 - step_ / 5.) : 0.));
        vInk = vec4(p, root, when.w, 1.);
        show(closer(view, .5));
      } else {
        float i = part.x > 3.5 ? floor(part.y / part.z * form.x) : part.y;
        float since = when.x - .2 * when.y * i / (form.x - 1.);
        if (i > form.x - .5 || since < 0.) { hide(); return; }
        vec3 at = node(i);
        vec3 r = three(when.w + part.y * 7.7);
        if (part.x < 2.5) {
          // Light on the floor below the point.
          float q = since / (when.y * .8);
          vInk.x = q;
          at.y = uFloor;
          vec2 m = corner * form.y * 6.5;
          lie(at + vec3(m.x, 0., m.y), .05);
        } else if (part.x < 3.5) {
          float q = since / min(.24, when.y * .75);
          if (q >= 1.) { hide(); return; }
          float size = form.y * (i < .5 ? 2.6 : 3.9) * spring(q / .35) * (1. - q * q) + (layer < .5 ? .07 : 0.);
          vInk.x = q;
          face(at, corner * size, r.x * TAU + floor(when.x / .055) * 1.3, 1.4);
        } else {
          float q = since / (when.y * mix(.6, 1.1, r.y));
          if (q >= 1.) { hide(); return; }
          vec3 r2 = three(when.w * 1.9 + part.y * 3.3) - .5;
          vec3 way = normalize(vec3(r2.x, abs(r2.y) + .25, r2.z));
          float far = rush(q) * form.y * mix(3., 7., r.z);
          vec3 b = at + way * far - vec3(0., q * q * form.y * 3., 0.);
          float size = form.y * .16 * (1. - q) + (layer < .5 ? .025 : 0.);
          reach(b - way * size * 3., b + way * size * 3., size, .02, .8);
        }
      }
    }
  `,
	fragment: `
    void main() {
      begin();
      vec3 c = vTint.rgb;
      float layer = vPart.y, p = vInk.x;
      if (vPart.x < 1.5) {
        // Late in its life the bolt breaks into pieces.
        float gap = noise(vec2(vInk.y * .9 + vInk.z, p * 5.));
        float v = abs(vAt.y);
        // The ends of the pieces are sharp and pointed.
        float left = gap - soft((p - .5) / .5) * 1.1 + .1 - .12 * v + (layer < .5 ? .04 : 0.);
        float whole = inside(-left, fwidth(left) + .01);
        if (layer < .5) paint(night(c), inside(v - .96, px.y) * whole, .0);
        else if (layer < 1.5) paint(c, inside(v - .96, px.y) * whole, .08);
        else paint(blaze(vec3(1.), 1.8), inside(v - .96, px.y) * whole, .1);
      } else if (vPart.x < 2.5) {
        // The floor lights up in a jagged patch that shrinks.
        float r = length(vAt), a = atan(vAt.y, vAt.x) / TAU + .5, n = 11., big = rush(vInk.x * 4.) * (1. - vInk.x * vInk.x);
        float tooth = abs(fract(a * n) - .5) * 2., tip = mix(.6, 1., one(mod(floor(a * n + .5), n) + vPart.w * 50.));
        tooth = pow(tooth, 1.9);
        float d = r - big * mix(.34, tip, tooth);
        vec3 tone = mix(blaze(pale(c, .5), 1.3), c, inside(big * mix(.2, tip * .6, tooth) - r));
        paint(tone, inside(d) * .45, .5);
      } else if (vPart.x < 3.5) {
        float d = star(vAt, 8., .36 + .08 * sin(vPart.w * 30.));
        if (layer < .5) paint(night(c), inside(d), 0.);
        else {
          vec3 tone = mix(c, pale(c, .45), inside(star(vAt * 1.35, 8., .4)));
          tone = mix(tone, blaze(vec3(1.), 1.6), inside(star(vAt * 1.9, 8., .5)));
          paint(tone, inside(d), .1);
        }
      } else paint(layer < .5 ? night(c) : blaze(pale(c, .7), 1.8), inside((abs(vAt.x) + abs(vAt.y) - .95) * .7), .1);
    }
  `,
};
