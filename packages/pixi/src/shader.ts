import { Shader } from "pixi.js";

const vertex = `
attribute vec2 aPosition;
attribute vec3 aCoordKind;
attribute vec4 aLight;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec4 uColor;
uniform vec4 uWorldColorAlpha;
varying vec3 coordKind;
varying vec4 light;
void main() {
  vec3 position = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.);
  gl_Position = vec4(position.xy, 0., 1.);
  coordKind = aCoordKind;
  light = aLight;
  light.a *= uColor.a * uWorldColorAlpha.a;
}`;

const fragment = `
varying vec3 coordKind;
varying vec4 light;
vec3 toSRGB(vec3 value) {
  return mix(12.92 * value, 1.055 * pow(max(value, vec3(0.)), vec3(.41666)) - .055,
             step(vec3(.0031308), value));
}
void main() {
  vec2 uv = coordKind.xy;
  float gain;
  if (coordKind.z < .5) {
    float r2 = dot(uv, uv);
    gain = exp(-23. * r2) + .26 * exp(-5. * r2);
  } else {
    float d = abs(uv.y);
    gain = exp(-10. * d * d) + .42 * (1. - smoothstep(0., 1., d));
    if (coordKind.z < 1.5) gain *= smoothstep(0., .05, min(uv.x, 1. - uv.x));
  }
  gl_FragColor = vec4(toSRGB(light.rgb), clamp(light.a * gain, 0., 1.));
}`;

/** Create the WebGL shader for particle, ribbon and ring vertices from `PixiAdapter`. The caller destroys it. */
export function luminousShader() {
	return Shader.from({ gl: { vertex, fragment }, resources: {} });
}
