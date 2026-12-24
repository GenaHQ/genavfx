/** Drawn bodies that several effects share. They return colors that are scaled by their opacity. */

/**
 * Ice splinter on a sheet of `reach`: base at y -1, tip at y 1. Two facets, a bright ridge and a cut tip give it a
 * body without lighting.
 */
export const crystal = `
  vec4 crystal(vec2 p, float seed, vec3 c, float layer) {
    float tall = p.y * .5 + .5, neck = .52 + .2 * seed;
    float bend = (seed - .5) * .9 * max(0., tall - neck) / (1. - neck), x = p.x - bend;
    float wide = tall < neck ? mix(.62, 1., tall / neck) : (1. - tall) / (1. - neck);
    float body = inside((abs(x) - wide) * .9);
    if (layer < .5) return vec4(night(c) * body, body);
    float ridge = x - (seed - .5) * .7 * (1. - tall * .6);
    vec3 tone = mix(pale(c, .72), mix(c, dusk(c), .25), inside(-ridge));
    // The cut tip: brighter on the left, as bright as the lit side on the right.
    float cut = tall - neck - .1 * x;
    tone = mix(tone, mix(blaze(vec3(1.), 1.1), pale(c, .45), inside(-ridge)), inside(-cut, px.y));
    tone = mix(tone, dusk(c) * 1.3, soft((.3 - tall) / .3) * .55);
    tone = mix(tone, blaze(vec3(1.), 1.35), inside(abs(ridge) - .045));
    return vec4(tone * body, body);
  }
`;

/**
 * Ball of smoke or dust with a lit and a shaded side. `light` and `shadow` are its tones. `eaten` 0 to 1 takes a round
 * bite that grows until nothing is left, so that smoke ends as thin crescents and not as a faint blob.
 */
export const puff = `
  vec4 puff(vec2 p, float seed, float eaten, vec3 light, vec3 body, vec3 shadow, float layer) {
    float a = atan(p.y, p.x), lobes = floor(5. + 2.99 * seed) * .5;
    float r = length(p) + .13 * (1. - abs(sin(a * lobes + seed * 40.))) - .03;
    float b = seed * TAU;
    vec2 bite = p - vec2(cos(b), sin(b) * .5 - .75) * 1.9 * (1. - eaten);
    float shape = inside(max(r - .92, (layer < .5 ? .96 : 1.1) * soft(eaten * 9.) - length(bite) - .06 * sin(a * 4. + seed * 9.)));
    if (layer < .5) return vec4(shadow * shape, shape);
    vec3 tone = mix(shadow * 1.6, body, inside(length(p - vec2(-.16, .26)) - .84, .1));
    tone = mix(tone, light, inside(length(p - vec2(-.26, .36)) - .44 - .05 * sin(a * 4. + seed * 9.), .08));
    return vec4(tone * shape, shape);
  }
`;

/** Glossy ball of goo at the origin with radius 1: dark below, a lit side, a window of light and a rim. */
export const glossy = `
  vec4 glossy(vec2 p, float d, vec3 c) {
    float shape = inside(d);
    vec3 tone = mix(dusk(c), c, inside(length(p - vec2(-.1, .2)) - .84, .12));
    tone = mix(tone, pale(c, .38), inside(length(p - vec2(-.2, .34)) - .5, .1));
    tone = mix(tone, blaze(vec3(1.), 1.5), inside(length((p - vec2(-.34, .46)) * vec2(1., 1.35)) - .2));
    tone = mix(tone, pale(c, .55), inside(abs(length(p) - .78) - .045) * step(.35, dot(p, vec2(.6, -.62))));
    return vec4(tone * shape, shape);
  }
`;

/** Tongue of fire on a sheet of `reach`: wide and round below, licking at the tip. Returns a distance. */
export const tongue = `
  float tongue(vec2 p, float seed, float time) {
    float tall = p.y * .5 + .5;
    float sway = (noise(vec2(tall * 2.2 - time * 3.2, seed * 31.)) - .5) * 1.5 * tall * tall;
    float x = p.x - sway, wide = .86 * pow(max(0., 1. - tall), .62) * sqrt(max(0., min(1., tall * 5. + .04)));
    wide *= .8 + .42 * noise(vec2(tall * 4. - time * 4.6, seed * 17. + 5.));
    return (abs(x) - wide) * .8;
  }
`;
