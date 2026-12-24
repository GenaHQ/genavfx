import { pieces } from "./skill-geometry";
import type { PoolOptions } from "./skill-pool";

/**
 * Warnings on the floor. `form` holds the shape (circle 0, lane 1, cone 2), the radius, the length and half the
 * opening, `state` the progress, whether the place is final and whether it threatens the player. One sheet each, the
 * same at every quality.
 */
export const telegraph: PoolOptions = {
	capacity: 64,
	extra: ["state"],
	order: 3,
	fade: 0.18,
	keep: true,
	parts: () => pieces(0, 1),
	vertex: `
    flat varying vec4 vForm;
    flat varying vec4 vState;
    flat varying vec2 vTime;
    void main() {
      vAt = corner;
      vPart = vec4(part.xw, form.x, one(when.w));
      vTint = tint;
      vForm = form;
      vState = state;
      vTime = when.xz;
      vShow = vec2(1.);
      vInk = vec4(0.);
      if (when.x < 0. || tint.w <= 0.) { hide(); return; }
      // Meters across and along, with room for the outline.
      const float room = .3;
      vec2 at = corner * (form.y + room);
      if (form.x > .5 && form.x < 1.5) at.y = mix(-room, form.z + room, corner.y * .5 + .5);
      else if (form.x > 1.5) {
        float side = form.w < PI * .5 ? sin(form.w) * form.y : form.y;
        at = vec2(corner.x * (side + room), mix(min(0., cos(form.w) * form.y) - room, form.y + room, corner.y * .5 + .5));
      }
      vInk.xy = at;
      lie(place.xyz + aside(place.w) * at.x + ahead(place.w) * at.y, .1);
    }
  `,
	fragment: `
    flat varying vec4 vForm;
    flat varying vec4 vState;
    flat varying vec2 vTime;
    float stripe(float x, float share, float pixel) {
      // Triangle wave, so that both edges are as sharp as a pixel allows.
      return inside((abs(fract(x) - .5) - share * .5) / pixel, 1.);
    }
    void main() {
      vec2 m = vInk.xy;
      float pixel = max(length(vec2(dFdx(m.x), dFdy(m.x))), length(vec2(dFdx(m.y), dFdy(m.y))));
      float shape = vForm.x, reach_ = vForm.y, r = length(m), turn = atan(m.x, m.y);
      // Way of the filling in meters.
      float way = shape > .5 && shape < 1.5 ? vForm.z : reach_;
      float d, q, round_, marks;
      float danger = vState.z, fixed_ = vState.y, progress = clamp(vState.x, 0., 1.), age = vTime.x;
      float dense = mix(1., 1.45, danger), pace = mix(.35, .8, fixed_);
      if (shape < .5) {
        d = r - reach_;
        q = r / reach_;
        round_ = (turn / TAU + .5) * max(6., floor(reach_ * TAU / .62 + .5)) + age * .35;
        // Slanted hatching.
        float scale = dense * 1.55;
        marks = stripe((m.x + m.y) * scale * .7071 - age * pace, .42, pixel * scale);
      } else if (shape < 1.5) {
        vec2 box = abs(m - vec2(0., vForm.z * .5)) - vec2(reach_, vForm.z * .5) + .12;
        d = length(max(box, 0.)) + min(max(box.x, box.y), 0.) - .12;
        q = m.y / vForm.z;
        round_ = (box.x > box.y ? m.y : m.x) / .62 - age * .6;
        // Chevrons that run toward the end.
        float scale = dense * 1.15;
        marks = stripe((m.y + abs(m.x) * .8 - age * 2.6 * pace) * scale, .42, pixel * 1.3 * scale);
      } else {
        float a = vForm.w;
        vec2 p = vec2(abs(m.x), m.y), side = vec2(sin(a), cos(a));
        float arcs = r - reach_, edges = length(p - side * clamp(dot(p, side), 0., reach_));
        d = max(arcs, edges * sign(side.y * p.x - side.x * p.y));
        q = r / reach_;
        round_ = (arcs > -edges ? turn * reach_ : r) / .62 + age * .4;
        // Arrow heads that run outward.
        float scale = dense * 1.15;
        marks = stripe((r * (1. + .45 * abs(turn)) - age * 2.6 * pace) * scale, .42, pixel * 1.4 * scale);
      }
      float body = inside(d, pixel), late = soft((progress - .8) / .2);
      float beat = late * (.5 + .5 * cos((1. - progress) * 38.));
      vec3 main_ = mix(vec3(1., .46, .03), vec3(1., .055, .03), danger);
      vec3 light = mix(vec3(1., .83, .36), vec3(1., .93, .84), danger);
      vec3 dark = mix(vec3(.16, .05, .004), vec3(.12, .002, .006), danger);
      float filled = inside(q - progress, pixel / way);
      vec4 picture = vec4(0.);
      over(picture, dark, body * mix(.3, .42, danger));
      over(picture, mix(main_, light, .35 * beat), body * filled * mix(.62, .72, danger));
      // Marks stay clear of the outline.
      float inner = inside(d + mix(.2, .3, danger), pixel);
      over(picture, mix(mix(main_, dark, .15), mix(light, dark, .1), filled), marks * inner * mix(.5, .78, filled));
      // The front of the filling.
      float line_ = abs(q - progress) * way - .045;
      over(picture, light, inside(line_, pixel) * body * step(.02, progress));
      over(picture, light, body * beat * .45);
      // Outline: dark contour, bright band, and a second line for a danger. Dashed until the place is final.
      float thick = .1 + .05 * beat;
      float dash = mix(stripe(round_, .58, pixel / .62), 1., fixed_);
      over(picture, dark, inside(abs(d + thick * .5) - thick * .5 - .055, pixel) * .92);
      over(picture, mix(light, main_, danger * (1. - beat)), inside(abs(d + thick * .5) - thick * .5, pixel) * dash);
      over(picture, light, danger * inside(abs(d + thick + .1) - .032, pixel) * dash);
      // It flares once when it is over.
      over(picture, light, body * vTime.y * .7);
      paint(picture * soft(age / .08) * (1. - vTime.y * vTime.y), 0.);
    }
  `,
};
