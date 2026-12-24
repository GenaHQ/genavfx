import {
	AddEquation,
	CustomBlending,
	DoubleSide,
	OneFactor,
	OneMinusSrcAlphaFactor,
	ShaderMaterial,
} from "three";

/**
 * Premultiplied output lets one draw call mix covering and additive particles: the color is scaled by
 * the opacity, and additivity lowers how much of the background is hidden.
 */
export const blending = {
	transparent: true,
	depthWrite: false,
	side: DoubleSide,
	blending: CustomBlending,
	blendEquation: AddEquation,
	blendSrc: OneFactor,
	blendDst: OneMinusSrcAlphaFactor,
	toneMapped: false,
} as const;

export const output = `
  vec4 present(vec3 color, float alpha, float additive) {
    vec3 shown = linearToOutputTexel(vec4(color, 1.)).rgb;
    return vec4(shown * alpha, alpha * (1. - additive));
  }
`;

/** Instanced material of all flat particles. The caller disposes it. */
export function spriteMaterial(): ShaderMaterial {
	const material = new ShaderMaterial({
		...blending,
		vertexShader: `
      attribute vec4 centerSize;
      attribute vec4 orientation;
      attribute vec4 tint;
      attribute vec4 look;
      varying vec4 vTint;
      varying vec2 vCoord;
      varying float vHeight;
      flat varying vec4 vLook;
      vec3 turn(vec4 q, vec3 v) {
        return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v);
      }
      void main() {
        float facing = floor(look.x / 16.);
        float size = centerSize.w * .5;
        vec2 corner = position.xy * vec2(size, size / look.z);
        vec4 view = viewMatrix * vec4(centerSize.xyz, 1.);
        float light = 1.;
        if (facing < .5) {
          float s = sin(orientation.x), c = cos(orientation.x);
          vec2 offset = vec2(c * corner.x - s * corner.y, s * corner.x + c * corner.y);
          view.xy += offset;
          vHeight = offset.y / max(size, 1e-5);
        } else if (facing < 1.5) {
          vec2 along = (viewMatrix * vec4(orientation.xyz, 0.)).xy;
          float reach = length(along);
          along = reach > 1e-4 ? along / reach : vec2(1., 0.);
          // A particle that flies toward the camera looks shorter.
          view.xy += along * corner.x * mix(.25, 1., min(1., reach)) + vec2(-along.y, along.x) * corner.y;
          vHeight = 0.;
        } else {
          view.xyz += (viewMatrix * vec4(turn(orientation, vec3(corner.x, 0., -corner.y)), 0.)).xyz;
          vec3 normal = (viewMatrix * vec4(turn(orientation, vec3(0., 1., 0.)), 0.)).xyz;
          vHeight = 0.;
          // Tumbling paper catches the light. Surface effects keep their color.
          if (facing > 2.5) light = .74 + .34 * abs(normal.z);
        }
        vTint = vec4(tint.rgb * light, tint.a);
        vCoord = position.xy;
        vLook = vec4(look.x - facing * 16., look.yzw);
        gl_Position = projectionMatrix * view;
      }
    `,
		fragmentShader: `
      varying vec4 vTint;
      varying vec2 vCoord;
      varying float vHeight;
      flat varying vec4 vLook;
      ${output}
      float edge(float d) {
        return clamp(.5 - d / max(fwidth(d), 1e-4), 0., 1.);
      }
      float starDistance(vec2 p) {
        const float a = 3.14159265 / 5.;
        float angle = mod(atan(p.x, p.y) + a, 2. * a) - a;
        vec2 q = length(p) * vec2(abs(sin(angle)), cos(angle));
        vec2 tip = vec2(0., .84), notch = .47 * vec2(sin(a), cos(a));
        vec2 side = notch - tip;
        vec2 away = q - tip - side * clamp(dot(q - tip, side) / dot(side, side), 0., 1.);
        return length(away) * sign(side.x * (q.y - tip.y) - side.y * (q.x - tip.x)) - .13;
      }
      void main() {
        int sprite = int(vLook.x + .5);
        vec2 p = vCoord;
        float r = length(p);
        vec3 color = vTint.rgb;
        float shape = 0.;
        if (sprite == 0) {
          float lobes = .9 + .07 * sin(atan(p.y, p.x) * 5.);
          shape = smoothstep(lobes, lobes - .22, r);
          color *= mix(.84, 1.08, clamp(vHeight * .5 + .5, 0., 1.));
        } else if (sprite == 1) {
          shape = edge(r - .96);
        } else if (sprite == 2) {
          vec2 q = sqrt(abs(p));
          float d = q.x + q.y - .96;
          shape = clamp(-d * 5., 0., 1.);
          color = mix(color, max(color, vec3(1.)), smoothstep(.5, .0, r));
        } else if (sprite == 3) {
          float d = starDistance(p);
          shape = edge(d);
          color *= mix(1., 1.16, smoothstep(-.08, -.3, d));
        } else if (sprite == 4) {
          float width = mix(.17, .015, vLook.w);
          shape = edge(abs(r - .97 + width) - width);
        } else if (sprite == 5) {
          vec2 q = abs(p) - .82;
          shape = edge(length(max(q, 0.)) - .16);
        } else if (sprite == 6) {
          float width = 1. - p.x * p.x;
          shape = smoothstep(width, width * .45, abs(p.y)) * smoothstep(1., .6, abs(p.x));
        } else if (sprite == 7) {
          float angle = atan(p.y, p.x) / 1.15;
          float width = .045 * max(0., 1. - angle * angle);
          shape = edge(abs(r - .93) - width) * step(1e-4, width);
        } else {
          shape = exp(-4.5 * r * r) - .011;
        }
        float alpha = clamp(shape, 0., 1.) * vTint.a;
        if (alpha < .003) discard;
        gl_FragColor = present(color, alpha, vLook.y);
      }
    `,
	});
	material.forceSinglePass = true;
	return material;
}

/** Material of camera-facing trails. The caller disposes it. */
export function ribbonMaterial(): ShaderMaterial {
	const material = new ShaderMaterial({
		...blending,
		vertexShader: `
      attribute float side;
      attribute vec3 tangentDirection;
      attribute float width;
      attribute vec4 tint;
      attribute float additive;
      varying vec4 vTint;
      varying float vSide;
      varying float vAdditive;
      void main() {
        vec4 view = viewMatrix * vec4(position, 1.);
        vec2 along = (viewMatrix * vec4(tangentDirection, 0.)).xy;
        float reach = length(along);
        along = reach > 1e-4 ? along / reach : vec2(0., 1.);
        view.xy += vec2(-along.y, along.x) * side * width * .5;
        vTint = tint;
        vSide = side;
        vAdditive = additive;
        gl_Position = projectionMatrix * view;
      }
    `,
		fragmentShader: `
      varying vec4 vTint;
      varying float vSide;
      varying float vAdditive;
      ${output}
      void main() {
        float alpha = vTint.a * smoothstep(1., .55, abs(vSide));
        gl_FragColor = present(vTint.rgb, alpha, vAdditive);
      }
    `,
	});
	material.forceSinglePass = true;
	return material;
}
