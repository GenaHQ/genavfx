import {
	AddEquation,
	CustomBlending,
	DoubleSide,
	OneFactor,
	OneMinusSrcAlphaFactor,
	ShaderMaterial,
	Vector2,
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

/** Lets what is right in front of the camera fade, so that no particle covers the picture. `y` 0 turns it off. */
const nearness = `
      uniform vec2 nearFade;
      float nearness(float reach) {
        return nearFade.y > 0. ? smoothstep(nearFade.x, nearFade.y, reach) : 1.;
      }
`;

/** Instanced material of all flat particles. The caller disposes it. */
export function spriteMaterial(nearFade = new Vector2()): ShaderMaterial {
	const material = new ShaderMaterial({
		...blending,
		uniforms: { nearFade: { value: nearFade } },
		vertexShader: `
      ${nearness}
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
        vTint = vec4(tint.rgb * light, tint.a * nearness(-view.z));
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
      /** Two round lobes, whose tangents meet in a rounded tip below. */
      float heartDistance(vec2 p) {
        const vec2 lobe = vec2(.4, .3), tip = vec2(0., -.8), along = vec2(.6631, .7485);
        vec2 q = vec2(abs(p.x), p.y), from = q - tip;
        float straight = dot(from, along) > 0. ? dot(from, vec2(along.y, -along.x)) : length(from);
        // The straight side ends where it touches the round lobe.
        float body = max(straight, max(q.y - lobe.y, dot(q - lobe, along)));
        return min(length(q - lobe) - .43, body) - .08;
      }
      float ovalDistance(vec2 p, vec2 radius) {
        return (length(p / radius) - 1.) * min(radius.x, radius.y);
      }
      /** The pad is one large and two small circles that melt together. The toes point outward. */
      float pawDistance(vec2 p) {
        vec2 q = vec2(abs(p.x), p.y);
        float pad = length(q - vec2(0., -.28)) - .3;
        float heel = length(q - vec2(.25, -.5)) - .2;
        float melt = max(.16 - abs(pad - heel), 0.) / .16;
        float toes = min(
          ovalDistance(mat2(.978, .208, -.208, .978) * (q - vec2(.23, .5)), vec2(.17, .25)),
          ovalDistance(mat2(.819, .574, -.574, .819) * (q - vec2(.64, .1)), vec2(.155, .225)));
        return min(min(pad, heel) - melt * melt * .04, toes);
      }
      /** Five uneven lumps round a middle. */
      float cloudDistance(vec2 p) {
        float d = length(p) - .5;
        d = min(d, length(p - vec2(0., .43)) - .46);
        d = min(d, length(p - vec2(.45, .17)) - .42);
        d = min(d, length(p - vec2(.33, -.37)) - .44);
        d = min(d, length(p - vec2(-.24, -.44)) - .4);
        return min(d, length(p - vec2(-.47, .05)) - .45);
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
        } else if (sprite == 10) {
          float d = heartDistance(p);
          shape = edge(d);
          // A soft shine on one lobe and a darker tip make it look like candy.
          color *= mix(.86, 1.08, smoothstep(-.9, .5, p.y));
          color = mix(color, max(color, vec3(1.)), .55 * smoothstep(.24, .1, length((p - vec2(-.42, .42)) * vec2(1., 1.35))));
        } else if (sprite == 11) {
          shape = edge(pawDistance(p));
        } else if (sprite == 12) {
          shape = edge(cloudDistance(p));
          // The light comes from the top of the screen, however the cloud is turned.
          vec2 up = normalize(dFdy(p) + vec2(0., 1e-6));
          color *= mix(1., .8, smoothstep(-.05, .03, cloudDistance(p - up * .26)));
          color *= mix(1., 1.12, smoothstep(-.05, .03, cloudDistance(p + up * .2)));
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
export function ribbonMaterial(nearFade = new Vector2()): ShaderMaterial {
	const material = new ShaderMaterial({
		...blending,
		uniforms: { nearFade: { value: nearFade } },
		vertexShader: `
      ${nearness}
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
        vTint = vec4(tint.rgb, tint.a * nearness(-view.z));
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
