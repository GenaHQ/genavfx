/** Numbers that both shaders of an effect use. */
const shared = `
  const float PI = 3.14159265;
  const float TAU = 6.2831853;
  uniform float uCalm;
  /** Random number from 0 to 1 that belongs to a number. */
  float one(float n) {
    n = fract(n * .1031 + .117);
    n *= n + 33.33;
    n *= n + n;
    return fract(n);
  }
  vec3 three(float n) {
    vec3 p = fract(vec3(n) * vec3(.1031, .1030, .0973) + .071);
    p += dot(p, p.yzx + 33.33);
    return fract((p.xxy + p.yzz) * p.zyx);
  }
  float soft(float x) { x = clamp(x, 0., 1.); return x * x * (3. - 2. * x); }
  /** Fast start and long rest. */
  float rush(float x) { x = 1. - clamp(x, 0., 1.); return 1. - x * x * x; }
  /** Rush that shoots over the goal a little and comes back. */
  float spring(float x) { x = clamp(x, 0., 1.) - 1.; return 1. + x * x * (2.7 * x + 1.7); }
`;

/**
 * Start of every vertex shader: attributes, varyings and ways to stand in the world. \`corner\` is the place on the
 * sheet, \`part\` its type, number, count and layer, \`when\` the age, the life, the share that has faded and the seed.
 */
export const skillVertex = `
  attribute vec2 corner;
  attribute vec4 part;
  attribute vec4 when;
  attribute vec4 place;
  attribute vec4 tint;
  attribute vec4 form;
  uniform float uFloor;
  varying vec2 vAt;
  varying vec4 vInk;
  /** Opacity, and height above the floor. */
  varying vec2 vShow;
  /** Type, layer, kind and a random number. */
  flat varying vec4 vPart;
  flat varying vec4 vTint;
  ${shared}
  vec3 ahead(float yaw) { return vec3(sin(yaw), 0., cos(yaw)); }
  vec3 aside(float yaw) { return vec3(cos(yaw), 0., -sin(yaw)); }
  /** Move a point toward the camera without moving it on the screen, so that nothing sinks into the floor. */
  vec4 closer(vec4 view, float meters) {
    if (isOrthographic) view.z += meters;
    else view.xyz *= 1. - min(.5, meters / max(1e-3, length(view.xyz)));
    return view;
  }
  void show(vec4 view) { gl_Position = projectionMatrix * view; }
  void hide() { gl_Position = vec4(2., 2., 2., 1.); }
  /** A point of a sheet that lies on the floor. */
  void lie(vec3 world, float lift) {
    vShow.y = 1.;
    show(closer(viewMatrix * vec4(world, 1.), lift));
  }
  /** A point of a sheet that stands somewhere in the world. */
  void stand(vec3 world, float lift) {
    vShow.y = world.y - uFloor + lift * viewMatrix[1][2];
    show(closer(viewMatrix * vec4(world, 1.), lift));
  }
  /** A sheet that faces the camera. */
  void face(vec3 at, vec2 offset, float turn, float lift) {
    float s = sin(turn), c = cos(turn);
    vec4 view = viewMatrix * vec4(at, 1.);
    offset = vec2(c * offset.x - s * offset.y, s * offset.x + c * offset.y);
    view.xy += offset;
    vShow.y = at.y - uFloor + offset.y * viewMatrix[1][1] + lift * viewMatrix[1][2];
    show(closer(view, lift));
  }
  /** A sheet from one point to another whose width faces the camera. \`least\` keeps it from getting too short. */
  void reach(vec3 base, vec3 tip, float width, float least, float lift) {
    vec4 a = viewMatrix * vec4(base, 1.), b = viewMatrix * vec4(tip, 1.);
    vec2 way = b.xy - a.xy;
    float size = length(way);
    way = size > 1e-4 ? way / size : vec2(0., 1.);
    float grow = max(0., least - size) * .5;
    vec4 view = mix(a, b, corner.y * .5 + .5);
    view.xy += way * corner.y * grow + vec2(way.y, -way.x) * corner.x * width;
    vShow.y = mix(base.y, tip.y, corner.y * .5 + .5) - uFloor + lift * viewMatrix[1][2];
    show(closer(view, lift));
  }
  /**
   * Number of the place on a circle of \`count\` for the sheet \`index\`, so that sheets which are drawn later stand
   * closer to the camera. The places themselves stay where they are.
   */
  float placeOf(float index, float count, vec3 middle) {
    vec2 eye = cameraPosition.xz - middle.xz;
    float first = floor(atan(eye.x, eye.y) / TAU * count + .5);
    float steps = count - 1. - index;
    float side = mod(steps, 2.) < .5 ? steps * .5 : -.5 * (steps + 1.);
    return mod(first + side + count, count);
  }
`;

/** Start of every fragment shader after \`output\`: tones, edges and noise. \`begin\` must run first. */
export const skillFragment = `
  varying vec2 vAt;
  varying vec4 vInk;
  varying vec2 vShow;
  flat varying vec4 vPart;
  flat varying vec4 vTint;
  ${shared}
  /** Size of a pixel in \`vAt\`. */
  vec2 px;
  void begin() {
    px = max(vec2(length(vec2(dFdx(vAt.x), dFdy(vAt.x))), length(vec2(dFdx(vAt.y), dFdy(vAt.y)))), vec2(1e-5));
  }
  /** Share of a pixel inside of a shape. Distances are negative inside. */
  float inside(float d, float pixel) { return clamp(.5 - d / pixel, 0., 1.); }
  float inside(float d) { return inside(d, px.x); }
  /** Darker and more saturated tones of a color. */
  vec3 dusk(vec3 c) { return c * c * .42 + c * .16; }
  vec3 night(vec3 c) { return c * c * .09 + c * .045; }
  vec3 pale(vec3 c, float k) { return mix(c, vec3(1.), k); }
  /** Light above the color itself, for a bloom behind it. */
  vec3 blaze(vec3 c, float power) { return c * mix(.4 + .6 * power, 1., uCalm); }
  float grain(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(grain(i), grain(i + vec2(1., 0.)), f.x), mix(grain(i + vec2(0., 1.)), grain(i + 1.), f.x), f.y);
  }
  /** Noise that closes around a circle. */
  float roundNoise(float angle, float points, float seed) {
    float a = (angle / TAU + .5) * points, i = floor(a), f = fract(a);
    f = f * f * (3. - 2. * f);
    return mix(one(mod(i, points) + seed), one(mod(i + 1., points) + seed), f);
  }
  float segment(vec2 p, vec2 a, vec2 b) {
    vec2 q = p - a, w = b - a;
    return length(q - w * clamp(dot(q, w) / max(dot(w, w), 1e-6), 0., 1.));
  }
  /** Star with \`points\` tips at radius 1. \`notch\` is the radius between the tips. */
  float star(vec2 p, float points, float notch) {
    float half_ = PI / points, a = abs(mod(atan(p.x, p.y) + half_, 2. * half_) - half_);
    vec2 q = length(p) * vec2(sin(a), cos(a)), tip = vec2(0., 1.), dent = notch * vec2(sin(half_), cos(half_));
    vec2 side = dent - tip, away = q - tip;
    return dot(away, normalize(vec2(-side.y, side.x)));
  }
  /** Drop that is \`low\` wide at y -1 and \`high\` wide at its round end, \`tall\` half heights of it. */
  float drop(vec2 p, float low, float high, float tall) {
    float h = 2. * tall - low - high;
    p = vec2(abs(p.x), p.y + tall - low);
    float b = clamp((low - high) / h, -.99, .99), a = sqrt(1. - b * b), k = dot(p, vec2(-b, a));
    if (k < 0.) return length(p) - low;
    if (k > a * h) return length(p - vec2(0., h)) - high;
    return dot(p, vec2(a, b)) - low;
  }
  /**
   * Put a color on the screen. \`light\` 0 covers what is behind, 1 adds to it, unless flashes are reduced. It fades
   * where it meets the floor.
   */
  void paint(vec3 color, float alpha, float light) {
    alpha = clamp(alpha * vShow.x, 0., 1.) * vTint.a * soft(vShow.y * 9. + .3);
    // An outline lies below its body. When both are faint, it must not darken the body.
    if (vPart.y < -.5) alpha *= vTint.a;
    if (alpha < .004) discard;
    gl_FragColor = present(color, alpha, light * (1. - uCalm));
  }
  /** Lay a tone over a picture whose colors are scaled by their opacity. */
  void over(inout vec4 picture, vec3 color, float alpha) {
    alpha = clamp(alpha, 0., 1.);
    picture = vec4(color * alpha, alpha) + picture * (1. - alpha);
  }
  void paint(vec4 picture, float light) {
    if (picture.a < .004) discard;
    paint(picture.rgb / picture.a, picture.a, light);
  }
`;
