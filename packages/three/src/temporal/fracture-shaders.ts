/**
 * Finds the place of an instance. The pool repeats along the way, and an instance that leaves at one end continues at
 * the other with other random numbers, which follow from the number of the repetition.
 */
const along = `
  uniform vec3 uCenter, uRight, uUp, uNormal;
  uniform float uPhase, uCell, uSpan, uBehind, uWidth, uTime, uIntensity;
  vec4 chance;
  /** Meters in front of the edge. Negative behind it. */
  float ahead() {
    float rel = info.y * uSpan - uPhase;
    float cell = uCell;
    if (rel < -uBehind) { rel += uSpan; cell += 1.; }
    else if (rel >= uSpan - uBehind) { rel -= uSpan; cell -= 1.; }
    cell = mod(cell, 64.);
    chance = fract(random + cell * vec4(.754877, .569840, .618034, .324718));
    return rel;
  }
  vec3 ground(float across, float forward) {
    return uCenter + uRight * across + uNormal * forward;
  }
`;

/** Cracks, the glowing edge and dust. */
export const flatVertex = `
      ${along}
      varying vec2 vAt;
      varying float vAlpha;
      flat varying float vKind;
      flat varying float vChance;
      void main() {
        vKind = info.x;
        vAt = position.xy;
        vec4 view;
        if (info.x > .5 && info.x < 1.5) {
          vChance = random.x;
          vAlpha = 1.;
          view = viewMatrix * vec4(ground(position.x * uWidth * .5, position.y * .55) + uUp * .02, 1.);
        } else {
          float rel = ahead();
          float front = uSpan - uBehind;
          vChance = chance.x;
          float across = (chance.y - .5) * uWidth;
          if (info.x < .5) {
            // A crack opens while the front comes closer, and leaves with the ground.
            float open = 1. - smoothstep(0., front, rel);
            vAlpha = open * smoothstep(-.7, .1, rel);
            float angle = (chance.z - .5) * 2.2;
            vec2 corner = position.xy * vec2(.32, .5 + 1.1 * chance.w) * (.35 + .65 * open);
            float s = sin(angle), c = cos(angle);
            corner = vec2(c * corner.x - s * corner.y, s * corner.x + c * corner.y);
            vec3 at = ground(clamp(across + corner.x, -uWidth * .5, uWidth * .5), rel + corner.y);
            view = viewMatrix * vec4(at + uUp * .015, 1.);
          } else {
            float d = max(0., .4 - rel);
            float t = d / (uBehind * .8);
            vAlpha = smoothstep(0., .12, t) * pow(max(0., 1. - t), 1.5) * .5;
            float size = .35 + 1.3 * t + .5 * chance.z;
            vec3 at = ground(across * 1.1, rel) + uUp * (.1 + d * (.14 + .22 * chance.w));
            view = viewMatrix * vec4(at, 1.);
            view.xy += position.xy * size;
          }
        }
        gl_Position = projectionMatrix * view;
      }
    `;
/** Colors of cracks, edge and dust. */
export const flatFragment = `
      uniform vec3 uGlow, uDust;
      uniform float uTime, uIntensity;
      varying vec2 vAt;
      varying float vAlpha;
      flat varying float vKind;
      flat varying float vChance;
      void main() {
        float alpha, additive = 0.;
        vec3 color;
        if (vKind < .5) {
          // A crooked line with a dark core and light along it.
          float x = vAt.x + .32 * sin(vAt.y * 5. + vChance * 40.) + .16 * sin(vAt.y * 13. + vChance * 90.);
          float width = (1. - vAt.y * vAt.y) * .2;
          float core = smoothstep(width, width * .4, abs(x));
          float glow = smoothstep(width * 3.5, 0., abs(x)) * (1. - vAt.y * vAt.y);
          color = mix(uGlow, vec3(.02, .02, .04), core);
          alpha = max(core * .95, glow * .5) * smoothstep(1., .9, abs(vAt.x));
          additive = .5 * (1. - core);
        } else if (vKind < 1.5) {
          float jag = .28 * sin(vAt.x * 17. + vChance * 9.) + .2 * sin(vAt.x * 41.);
          float d = abs(vAt.y + jag * .6);
          alpha = (smoothstep(.12, .02, d) + smoothstep(.55, 0., d) * .45) * smoothstep(1., .94, abs(vAt.x));
          alpha *= .85 + .15 * sin(uTime * 7. + vAt.x * 9.);
          color = uGlow;
          additive = .6;
        } else {
          float r = length(vAt);
          alpha = smoothstep(1., .25, r + .08 * sin(atan(vAt.y, vAt.x) * 5. + vChance * 6.));
          color = uDust;
        }
        alpha = clamp(alpha, 0., 1.) * vAlpha * uIntensity;
        if (alpha < .003) discard;
        gl_FragColor = present(color, alpha, additive);
      }
    `;
/** Falling fragments. */
export const solidVertex = `
      ${along}
      uniform float uDepth, uSize;
      varying float vLight;
      varying float vGlow;
      vec3 turn(vec3 v, vec3 axis, float angle) {
        return mix(axis * dot(axis, v), v, cos(angle)) + cross(axis, v) * sin(angle);
      }
      void main() {
        float rel = ahead();
        float d = max(0., -rel);
        float t = d / uBehind;
        vec3 axis = normalize(chance.xyz - .5 + vec3(.01, .02, .03));
        float angle = d * (.35 + .9 * chance.w);
        // Fragments grow just below the ground before it breaks, and shrink away far below.
        float size = smoothstep(.7, 0., rel) * (1. - smoothstep(.75, 1., t)) * smoothstep(0., .05, uIntensity);
        vec3 box = uSize * (.45 + .55 * chance.zwx) * vec3(1., .5, 1.) * size;
        vec3 v = turn(position * box, axis, angle);
        vec3 n = turn(normal, axis, angle);
        vec3 at = ground((chance.y - .5) * (uWidth - uSize), rel) - uUp * (box.y * .5 + .01 + uDepth * t * t);
        at += uRight * v.x + uUp * v.y + uNormal * v.z;
        // Light from above and a little from the side, because the pool takes no lights of the scene.
        vLight = .55 + .4 * n.y + .15 * n.x;
        vGlow = smoothstep(1.2, 0., d) * .55;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.);
      }
    `;
/** Colors of the fragments. */
export const solidFragment = `
      uniform vec3 uGround, uGlow;
      varying float vLight;
      varying float vGlow;
      void main() {
        gl_FragColor = present(uGround * vLight + uGlow * vGlow, 1., 0.);
      }
    `;
