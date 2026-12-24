import { pieces, strips } from "./skill-geometry";
import type { PoolOptions } from "./skill-pool";

/** Strokes of wind that roll up at their end. `form` holds the reach and half the opening. */
export const gust: PoolOptions = {
	capacity: 16,
	order: 1.5,
	parts: (level) => [
		...strips(0, [4, 6, 8][level], [18, 26, 34][level], 2),
		...pieces(1, [0, 5, 9][level], 2),
	],
	vertex: `
    /** Point of a stroke: \`s\` runs from its start to the middle of its curl. */
    vec3 stroke(float s, float id, float count) {
      vec3 r = three(when.w * 2.1 + id * 6.7);
      float share = count < 1.5 ? 0. : (id + .5) / count * 2. - 1., yaw = place.w + share * form.y * .86;
      vec3 f = ahead(yaw), side = aside(yaw) * (share + (r.x - .5) * .3 > 0. ? 1. : -1.);
      float far = form.x * mix(.58, .86, r.y), turn = .56 + .1 * r.z, near = form.x * .14;
      vec3 at = place.xyz;
      if (s < turn) {
        float k = s / turn;
        at += f * mix(near, far, k) + side * sin(k * PI * 1.5 + r.x * 2.) * form.x * .035 * sin(k * PI);
        at.y += form.x * .1 * k;
      } else {
        float k = (s - turn) / (1. - turn), a = k * TAU * 1.3;
        float size = form.x * mix(.09, .15, r.z);
        float now = size * (1. - .78 * k);
        at += f * (far + sin(a) * now) + side * (size - cos(a) * now);
        at.y += form.x * (.1 + .05 * k);
      }
      return at;
    }
    void main() {
      float p = when.x / max(when.y, 1e-3), rim_ = part.w < .5 ? 1. : 0.;
      vAt = corner;
      vPart = vec4(part.xw, part.y, one(when.w + part.y * 3.1));
      vTint = tint;
      vShow = vec2(1.);
      vInk = vec4(0.);
      if (when.x < 0. || tint.w <= 0.) { hide(); return; }
      if (part.x < .5) {
        float late = .22 * one(when.w * 1.3 + part.y * 5.9), q = clamp((p - late) / (1. - late), 0., 1.);
        float u = corner.x * .5 + .5, head = rush(q / .75) * 1.02, tail = pow(q, 1.5) * 1.05;
        float s = clamp(mix(tail, head, u), 0., 1.);
        vec3 at = stroke(s, part.y, part.z), next = stroke(min(1., s + .012), part.y, part.z), last = stroke(max(0., s - .012), part.y, part.z);
        vec2 way = (viewMatrix * vec4(next - last, 0.)).xy;
        way = length(way) > 1e-5 ? normalize(way) : vec2(1., 0.);
        // Thick in the middle, pointed at both ends.
        float wide = form.x * mix(.022, .042, one(when.w + part.y * 11.)) * pow(sin(PI * pow(u, .85)), .7) * (1. - soft((q - .6) / .4) * .75);
        wide = wide * (rim_ > .5 ? 1.15 : 1.) + rim_ * .026 * step(.002, wide);
        vec4 view = viewMatrix * vec4(at, 1.);
        view.xy += vec2(-way.y, way.x) * corner.y * wide;
        vInk = vec4(u, q, wide, s);
        vShow.y = at.y - uFloor;
        show(closer(view, .1));
        vShow.x = 1. - soft((q - .85) / .15);
      } else {
        // Crumbs that the wind carries.
        vec3 r = three(when.w * 4.1 + part.y * 3.9);
        float q = (p - .25 * r.x) / (.55 + .2 * r.y);
        if (q <= 0. || q >= 1.) { hide(); return; }
        float yaw = place.w + (r.z * 2. - 1.) * form.y;
        vec3 at = place.xyz + ahead(yaw) * form.x * mix(.2, 1.02, rush(q)) + aside(yaw) * sin(q * 7. + r.x * 6.) * form.x * .05;
        at.y += form.x * (.05 + .22 * r.x * sin(PI * q));
        float big = form.x * mix(.016, .03, r.y) * sin(PI * pow(q, .6)) + rim_ * .02;
        face(at, corner * big * vec2(1., .55 + .4 * sin(when.x * 20. + r.z * 9.)), q * 8. + r.y * 6., .1);
      }
    }
  `,
	fragment: `
    void main() {
      begin();
      vec3 c = vTint.rgb;
      float layer = vPart.y;
      if (vPart.x < .5) {
        float d = abs(vAt.y) - 1.;
        if (layer < .5) paint(dusk(c) * .8, inside(d, px.y) * .62, 0.);
        else paint(mix(pale(c, .9), mix(c, pale(c, .4), .4), inside(vAt.y + .25, px.y)), inside(d, px.y) * .96, .05);
      } else {
        float d = max(length(vAt - vec2(.45, 0.)), length(vAt + vec2(.45, 0.))) - 1.05;
        paint(layer < .5 ? dusk(c) * .8 : pale(c, .7), inside(d), 0.);
      }
    }
  `,
};
