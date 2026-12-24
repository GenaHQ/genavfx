import { pieces, strips } from "./skill-geometry";
import type { PoolOptions } from "./skill-pool";
import { crystal, glossy } from "./skill-shapes";

/** Beams between two points. `form` holds the kind (frost 0, leech 1), the width and the pressure, `goal` the far end. */
export const beam: PoolOptions = {
	capacity: 24,
	extra: ["goal"],
	order: 1.65,
	fade: 0.25,
	parts: (level) => [
		...pieces(0, 1),
		// Half of a spiral lies behind the ray, the other half in front of it.
		...(level > 0 ? strips(1, 2, 44) : []),
		...strips(2, 1, [20, 32, 40][level]),
		...(level > 0 ? strips(3, 2, 44) : []),
		...pieces(4, [4, 8, 12][level], 2),
		...pieces(5, [5, 7, 9][level], 2),
		...pieces(6, 1, 2),
	],
	vertex: `
    /** Middle of the beam at a share of its way. The string hangs and swings, the ray is straight. */
    vec3 way_(float u) {
      vec3 at = mix(place.xyz, goal.xyz, u);
      if (form.x > .5) {
        float len = length(goal.xyz - place.xyz), free = sin(PI * u);
        vec3 side = normalize(cross(goal.xyz - place.xyz, vec3(0., 1., 0.)) + vec3(1e-4, 0., 0.));
        at.y -= free * min(.35, len * .07);
        at += side * free * len * .035 * sin(when.x * 9. + u * 7.) + vec3(0., free * len * .02 * sin(when.x * 13. - u * 9.), 0.);
      }
      return at;
    }
    void main() {
      float kind = form.x, thick = form.y * .5 * mix(.5, 1., form.z), age = when.x, layer = part.w, rim_ = layer < .5 ? 1. : 0.;
      vAt = corner;
      vPart = vec4(part.xw, kind, one(when.w + part.y * 2.9));
      vTint = tint;
      vShow = vec2(1.);
      vInk = vec4(0.);
      if (age < 0. || tint.w <= 0. || form.z < .02) { hide(); return; }
      // It shoots out in a moment. At the end a ray gets thin and a string lets go of its prey.
      float head = kind < .5 ? min(1., age / .09) : rush(age / .16) * (1. - when.z), leave = kind < .5 ? 1. - when.z : 1. - when.z * when.z;
      vec3 span = goal.xyz - place.xyz;
      float len = max(.05, length(span));
      vec3 f = span / len, side = normalize(cross(f, vec3(0., 1., 0.)) + vec3(1e-4, 0., 0.)), up = cross(side, f);
      float u = (corner.x * .5 + .5) * head;
      if (part.x < .5) {
        // Ice or slime on the floor below the prey.
        if (head < .98) { hide(); return; }
        float grow = rush((age - .09) / .5) * leave;
        float wide = form.y * (kind < .5 ? 3.4 : 2.) * grow;
        vInk = vec4(corner, age, 0.);
        vShow.x = leave * (1. - soft((goal.y - uFloor - 1.6) / 1.5));
        lie(vec3(goal.x, uFloor, goal.z) + vec3(corner.x, 0., corner.y) * wide, .05);
      } else if (part.x < 1.5 || part.x > 2.5 && part.x < 3.5) {
        if (kind > .5) { hide(); return; }
        float a = u * len * 5.2 - age * 13. + part.y * PI, near = part.x > 2. ? 1. : -1.;
        float round_ = thick * mix(1.15, 1.75, sin(PI * u));
        vec3 at = way_(u) + (side * cos(a) + up * sin(a)) * round_;
        // Which half of the turn faces the camera?
        float facing = dot(side * cos(a) + up * sin(a), normalize(cameraPosition - at));
        vec2 along = (viewMatrix * vec4(f, 0.)).xy;
        along = length(along) > 1e-4 ? normalize(along) : vec2(1., 0.);
        vec4 view = viewMatrix * vec4(at, 1.);
        view.xy += vec2(-along.y, along.x) * corner.y * thick * .3 * (.45 + .55 * abs(facing)) * leave;
        vInk = vec4(u, facing * near, near, 0.);
        vShow.y = at.y - uFloor;
        show(closer(view, mix(.05, .9, u)));
      } else if (part.x < 2.5) {
        vec3 at = way_(u), next = way_(u + .01);
        vec2 along = (viewMatrix * vec4(next - at, 0.)).xy;
        along = length(along) > 1e-5 ? normalize(along) : vec2(1., 0.);
        float wide = thick;
        if (kind < .5) wide *= mix(.8, 1.1, u) * leave * (1. + .08 * sin(age * 40.)) * min(1., (head - u) * len * 2.6 + .3);
        else {
          // Swallowed lumps run back along the string.
          float lump = pow(.5 + .5 * sin(u * len * 3.4 + age * 11.), 5.);
          wide *= (.52 + .75 * lump * form.z) * mix(1.25, .9, u) * leave;
          vInk.z = lump;
        }
        vec4 view = viewMatrix * vec4(at, 1.);
        view.xy += vec2(-along.y, along.x) * corner.y * wide;
        vInk = vec4(u * len, age, vInk.z, wide);
        vShow.y = at.y - uFloor;
        // It reaches the middle of its prey, so its end comes out in front of the body.
        show(closer(view, mix(.05, .9, u)));
      } else if (part.x < 4.5) {
        // Glints that run to the prey, or drops that run back.
        vec3 r = three(when.w * 5.1 + part.y * 7.9);
        float q = fract(age * mix(1.5, 2.6, r.x) * 2.4 / max(1., len * .5) + r.y);
        float where_ = kind < .5 ? q : 1. - q;
        if (where_ > head) { hide(); return; }
        float a = r.z * TAU + q * (kind < .5 ? 9. : 3.);
        vec3 at = way_(where_) + (side * cos(a) + up * sin(a)) * thick * mix(1.3, 2.2, r.x) * (kind < .5 ? 1. : sin(PI * q) * .8 + .5);
        float big = thick * mix(.42, .8, r.z) * sin(PI * pow(q, .7)) * leave + rim_ * .024;
        if (kind < .5) face(at, corner * big * 1.5, age * 2. + r.x * 6., .12);
        else reach(at + f * big * 1.5, at - f * big * 1.5, big, big * 2., .12);
        vInk = vec4(q, 0., 0., 1.5);
      } else if (part.x < 5.5) {
        // Splinters on the prey, or lips that hold it.
        if (head < .98) { hide(); return; }
        float slot = placeOf(part.y, part.z, goal.xyz);
        vec3 r = three(when.w * 6.1 + slot * 3.3);
        vPart.w = r.x;
        float since = age - .09;
        vec3 out_ = ahead((slot + .6 * r.x) / part.z * TAU);
        if (kind < .5) {
          float beat = fract(since * mix(1.1, 1.7, r.y) + r.z), grow = spring(beat / .25) * (1. - soft((beat - .7) / .3));
          vec3 up_ = normalize(out_ + vec3(0., mix(.3, 1.2, r.y), 0.) - f * .5);
          float tall = form.y * mix(1.4, 2.6, r.z) * grow * leave;
          if (tall < .03) { hide(); return; }
          reach(goal.xyz + up_ * form.y * .1, goal.xyz + up_ * (tall + form.y * .1 + rim_ * .05), tall * .24 + rim_ * .03, .03, .95);
        } else {
          vec3 round_ = side * cos((slot + .5) / part.z * TAU) + up * sin((slot + .5) / part.z * TAU);
          float beat = .8 + .2 * sin(age * 11. + slot);
          vec3 at = goal.xyz - f * form.y * .35;
          float big = form.y * .34 * leave + rim_ * .03;
          reach(at + round_ * form.y * .1, at + round_ * form.y * .8 * beat + f * form.y * .4, big, big * 1.6, .95);
          vInk = vec4(0., 0., 0., 1.35);
        }
      } else {
        if (kind > .5) { hide(); return; }
        float big = form.y * mix(.95, 1.15, step(.5, fract(age * 17.))) * leave * rush(age / .1) + rim_ * .04;
        face(place.xyz + f * form.y * .3, corner * big, age * 2.2, .1);
      }
    }
  `,
	fragment: `
    ${crystal}
    ${glossy}
    float wave(float x) { return abs(fract(x) - .5) * 2.; }
    void main() {
      begin();
      vec3 c = vTint.rgb;
      float kind = vPart.z, layer = vPart.y;
      if (vPart.x < .5) {
        vec2 m = vInk.xy;
        float r = length(m), a = atan(m.x, m.y), seed = vPart.w * 30.;
        vec4 picture = vec4(0.);
        if (kind < .5) {
          float jag = wave(a / TAU * 9. + seed), d = r - mix(.95, .6, jag);
          over(picture, dusk(c), inside(d) * .7);
          over(picture, pale(c, .55), inside(d + .07) * .8);
          over(picture, vec3(1.), inside(d + .07) * inside(abs(jag - .03) - .07, .06) * .9);
        } else {
          float d = r - .55 - .4 * roundNoise(a + vInk.z * .4, 8., seed);
          over(picture, night(c), inside(d - .06) * .7);
          over(picture, dusk(c) * 1.3, inside(d) * .9);
        }
        paint(picture, 0.);
      } else if (vPart.x < 1.5 || vPart.x > 2.5 && vPart.x < 3.5) {
        float v = abs(vAt.y);
        vec3 tone = vInk.z > 0. ? mix(c, blaze(vec3(1.), 1.7), inside(v - .6, px.y)) : dusk(c);
        paint(tone, inside(v - 1., px.y) * soft(vInk.y * 6. + .2) * soft(vInk.x * 12.), .1);
      } else if (vPart.x < 2.5) {
        float v = vAt.y, x = vInk.x, t = vInk.y;
        if (kind < .5) {
          // Facets run along a ray of ice.
          float saw = wave(x * 1.7 - t * 6.) * .5 + wave(x * 2.9 - t * 9. + .3) * .5;
          float edge_ = .8 + .2 * saw, a = abs(v);
          vec3 tone = mix(night(c), c, inside(a - edge_ + .14, px.y));
          tone = mix(tone, pale(c, .5), inside(a - edge_ * .7 + .06 * step(0., v), px.y));
          tone = mix(tone, blaze(vec3(1.), 1.6), inside(a - .32 - .14 * wave(x * 1.1 - t * 11.), px.y));
          paint(tone, inside(a - edge_, px.y), .12);
        } else {
          float a = abs(v), rings = wave(x * 4.2 + t * 7.);
          vec3 tone = mix(dusk(c), c, inside(abs(v - .12) - .62, .12));
          tone = mix(tone, dusk(c) * 1.2, step(.72, rings) * .55);
          tone = mix(tone, pale(c, .45), inside(abs(v - .3) - .2, .1));
          tone = mix(tone, blaze(vec3(1.), 1.3), inside(abs(v - .38) - .08, .08) * step(.3, vInk.z));
          tone = mix(night(c), tone, inside(a - 1. + .03 / max(vInk.w, .03), px.y));
          paint(tone, inside(a - 1., px.y), 0.);
        }
      } else if (vPart.x < 4.5) {
        if (kind < .5) {
          float d = star(vAt, 4., .32);
          paint(layer < .5 ? dusk(c) : blaze(vec3(1.), 1.5), inside(d), .1);
        } else {
          float d = drop(vec2(vAt.x, vAt.y * vInk.w), .4, .94, vInk.w);
          if (layer < .5) paint(night(c), inside(d), 0.);
          else paint(glossy(vec2(vAt.x, vAt.y * vInk.w - vInk.w + 1.), d, c), 0.);
        }
      } else if (vPart.x < 5.5) {
        if (kind < .5) paint(crystal(vAt, vPart.w, c, layer), 0.);
        else {
          float d = drop(vec2(vAt.x, vAt.y * vInk.w), .6, .94, vInk.w);
          if (layer < .5) paint(night(c), inside(d), 0.);
          else paint(glossy(vec2(vAt.x, vAt.y * vInk.w - vInk.w + 1.), d, c), 0.);
        }
      } else {
        float d = star(vAt, 6., .55);
        paint(layer < .5 ? c : blaze(vec3(1.), 1.6), inside(layer < .5 ? d : star(vAt * 1.4, 6., .55)), .15);
      }
    }
  `,
};
