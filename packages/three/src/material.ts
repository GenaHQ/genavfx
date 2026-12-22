import { AdditiveBlending, DoubleSide, ShaderMaterial } from "three";

/**
 * Create the additive material used by `ThreeAdapter`. The caller disposes it.
 * @param billboard True for instanced particles, false for ribbon and ring strips.
 */
export function luminousMaterial(billboard: boolean) {
	const material = new ShaderMaterial({
		transparent: true,
		blending: AdditiveBlending,
		side: DoubleSide,
		depthWrite: false,
		defines: billboard ? { BILLBOARD: 1 } : {},
		vertexShader: `
      attribute vec4 tint;
      varying vec4 light;
      varying vec2 coord;
      #ifdef BILLBOARD
        attribute vec4 centerSize;
      #else
        attribute float edge;
        attribute vec2 kindU;
        varying float ring;
      #endif
      void main() {
        light = tint;
        #ifdef BILLBOARD
          vec4 view = modelViewMatrix * vec4(centerSize.xyz, 1.);
          // Reserve the outer half of the quad for scattered light.
          view.xy += position.xy * centerSize.w * length(modelViewMatrix[0].xyz);
          coord = position.xy;
        #else
          vec4 view = modelViewMatrix * vec4(position, 1.);
          coord = vec2(kindU.y, edge);
          ring = kindU.x - 1.;
        #endif
        gl_Position = projectionMatrix * view;
      }
    `,
		fragmentShader: `
      varying vec4 light;
      varying vec2 coord;
      #ifndef BILLBOARD
        varying float ring;
      #endif
      void main() {
        #ifdef BILLBOARD
          float d = dot(coord, coord);
          float core = exp(-23. * d);
          float glow = .26 * exp(-5. * d);
        #else
          float d = abs(coord.y);
          float ends = min(coord.x, 1. - coord.x);
          float taper = mix(smoothstep(0., .05, ends), 1., ring);
          float core = exp(-10. * d * d) * taper;
          float glow = .42 * (1. - smoothstep(.0, 1., d)) * taper;
        #endif
        gl_FragColor = vec4(light.rgb, clamp(light.a * (core + glow), 0., 1.));
        #include <colorspace_fragment>
      }
    `,
	});
	material.forceSinglePass = true;
	return material;
}
