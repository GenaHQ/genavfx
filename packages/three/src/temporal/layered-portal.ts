import { Color, type ColorRepresentation } from "three";
import { Facing, faceFront } from "./facing";
import { LayerEffect } from "./instance-layer";
import {
	above,
	share,
	type TemporalEffectOptions,
	type TemporalPoint,
} from "./temporal-effect";

/** Options of `LayeredPortal`. */
export interface LayeredPortalOptions extends TemporalEffectOptions {
	/** Radius of the ring in meters. Defaults to 2. */
	radius?: number;
	/** Color of the ring, the fragments and the particles. */
	color?: ColorRepresentation;
	/** Colors of the three veils, from the front one to the back one. */
	veils?: readonly [
		ColorRepresentation,
		ColorRepresentation,
		ColorRepresentation,
	];
	/** Opacity of a closed veil, 0–1. Defaults to 0.9. */
	opacity?: number;
	/** Meters from the camera at which the portal has faded, so that a crossing does not fill the screen. Defaults to 0.6. */
	nearFade?: number;
}

/**
 * Ring with circling fragments, particles that stream inward, and three veils that close and then open one after the
 * other. Everything follows a time and a progress that the host sets:
 *
 * | Progress | Picture |
 * |---|---|
 * | 0 | Nothing |
 * | 0–0.5 | The ring appears and the veils cover the opening. At 0.5 nothing is seen through it, so swap the world then |
 * | 0.5–1 | The veils open from the middle, the front one first |
 * | 1 | An open ring |
 *
 * It keeps nothing between two updates, so it can be crossed forward and backward as often as needed.
 */
export class LayeredPortal extends LayerEffect {
	private readonly facing: Facing;

	constructor(options: LayeredPortalOptions = {}) {
		const facing = new Facing();
		const [front, middle, back] = options.veils ?? [
			"#7fe3ff",
			"#5b7cf0",
			"#2b2668",
		];
		super(options, {
			kinds: [
				// The back veil is drawn first.
				{ count: 3, always: true },
				{ count: 2, always: true },
				{ count: 26 },
				{ count: 44 },
			],
			uniforms: {
				uCenter: { value: facing.center },
				uRight: { value: facing.right },
				uUp: { value: facing.up },
				uNormal: { value: facing.normal },
				uRadius: { value: above(options.radius ?? 2, "radius") },
				uTime: { value: 0 },
				uProgress: { value: 0 },
				uOpacity: { value: share(options.opacity ?? 0.9) },
				uNear: { value: above(options.nearFade ?? 0.6, "nearFade") },
				uColor: { value: new Color(options.color ?? "#a9ecff") },
				uFront: { value: new Color(front) },
				uMiddle: { value: new Color(middle) },
				uBack: { value: new Color(back) },
			},
			vertex: `
        uniform vec3 uCenter, uRight, uUp, uNormal;
        uniform float uRadius, uTime, uProgress, uNear;
        varying vec2 vAt;
        varying float vAlpha;
        varying float vDepth;
        flat varying float vKind;
        flat varying float vLayer;
        const float TAU = 6.2831853;
        void main() {
          vKind = info.x;
          vAt = position.xy;
          float grow = smoothstep(0., .3, uProgress);
          float r = uRadius * (.7 + .3 * grow);
          // 2 is the back veil and 0 the front one.
          vLayer = 2. - floor(info.y * 3.);
          vAlpha = grow;
          vec2 place;
          float depth = 0.;
          if (info.x < .5) {
            place = position.xy * r * 1.02;
            depth = -vLayer * uRadius * .07;
          } else if (info.x < 1.5) {
            float outer = step(.5, info.y);
            place = position.xy * r * mix(1.16, 1.32, outer);
            vLayer = outer;
          } else if (info.x < 2.5) {
            float way = random.x < .35 ? -1. : 1.;
            float angle = TAU * info.y + uTime * way * (.35 + .5 * random.y);
            float roll = angle + uTime * (random.z - .5) * 3.;
            vec2 corner = position.xy * uRadius * (.05 + .07 * random.w) * grow;
            float s = sin(roll), c = cos(roll);
            place = vec2(cos(angle), sin(angle)) * r * (1.12 + .3 * random.z)
              + vec2(c * corner.x - s * corner.y, s * corner.x + c * corner.y);
            depth = (random.w - .5) * uRadius * .4;
          } else {
            // Particles stream from outside into the ring.
            float q = fract(random.x + uTime * (.35 + .4 * random.y));
            float angle = TAU * info.y + q * 1.1;
            float size = uRadius * (.02 + .035 * random.z) * (1. - .6 * q);
            place = vec2(cos(angle), sin(angle)) * r * mix(1.75, 1.02, q) + position.xy * size;
            depth = (random.w - .5) * uRadius * .5 * (1. - q);
            vAlpha *= smoothstep(0., .25, q) * (1. - smoothstep(.85, 1., q));
          }
          vec4 view = viewMatrix * vec4(uCenter + uRight * place.x + uUp * place.y + uNormal * depth, 1.);
          vDepth = -view.z / uNear;
          gl_Position = projectionMatrix * view;
        }
      `,
			fragment: `
        uniform vec3 uColor, uFront, uMiddle, uBack;
        uniform float uTime, uProgress, uOpacity;
        varying vec2 vAt;
        varying float vAlpha;
        varying float vDepth;
        flat varying float vKind;
        flat varying float vLayer;
        void main() {
          float r = length(vAt);
          float a = atan(vAt.y, vAt.x);
          vec3 color = uColor;
          float alpha, additive = .6;
          if (vKind < .5) {
            // The seam of the angle must not show, so only whole multiples of it are used.
            float wave = sin(a * 3. + r * 7. - uTime * (1.1 + .5 * vLayer) + vLayer * 2.)
              + .6 * sin(a * 5. - r * 11. + uTime * .9);
            float cover = smoothstep(.02 + .08 * vLayer, .3 + .08 * vLayer, uProgress);
            float open = smoothstep(.52 + .1 * vLayer, .78 + .1 * vLayer, uProgress);
            float edge = open * 1.35 - .12;
            float hole = smoothstep(edge - .015, edge + .015, r + .035 * wave);
            float rim = open > 0. ? smoothstep(.13, 0., r + .035 * wave - edge) * hole : 0.;
            color = vLayer < .5 ? uFront : vLayer < 1.5 ? uMiddle : uBack;
            color *= .82 + .16 * wave;
            color = mix(color, uColor, rim * .85);
            // Whole while it covers, so that the swap of the world behind it stays hidden.
            alpha = cover * hole * smoothstep(1., .97, r) * mix(uOpacity, 1., vLayer * .5);
            additive = .1 * rim;
          } else if (vKind < 1.5) {
            float width = vLayer < .5 ? .05 : .014;
            float at = vLayer < .5 ? .89 : .92;
            float glow = smoothstep(.1, 0., abs(r - at)) * .35 * (1. - vLayer);
            alpha = smoothstep(width, width * .45, abs(r - at)) + glow;
            alpha *= .8 + .2 * sin(a * 4. + uTime * (vLayer < .5 ? 2. : -3.));
          } else if (vKind < 2.5) {
            float edge = max(abs(vAt.x) * 1.4 + vAt.y * .7, -vAt.y * 1.1);
            alpha = smoothstep(.65, .55, edge) * mix(1., .4, smoothstep(.5, .1, edge));
          } else alpha = max(0., exp(-4. * r * r) - .02);
          alpha = clamp(alpha, 0., 1.) * vAlpha * smoothstep(.5, 1.5, vDepth);
          if (alpha < .003) discard;
          gl_FragColor = present(color, alpha, additive);
        }
      `,
		});
		this.facing = facing;
	}
	/**
	 * Put the portal somewhere.
	 * @param normal Direction that its front faces, usually against the direction of travel. Defaults to +Z.
	 * @param up Defaults to +Y.
	 * @returns False for a missing or unusable place, which hides the portal.
	 */
	place(
		position: TemporalPoint | null,
		normal: TemporalPoint = faceFront,
		up?: TemporalPoint,
	): boolean {
		if (position && this.facing.place(position, normal, up)) return true;
		this.layer.show(false);
		return false;
	}
	/**
	 * Show a moment.
	 * @param time Presentation time in seconds, for the circling parts. It may run backward.
	 * @param progress 0–1, usually from the distance to the portal.
	 */
	update(time: number, progress: number): void {
		const { uniforms } = this.layer;
		const level = Number.isFinite(time) ? share(progress) : 0;
		uniforms.uTime.value = time * (this.reduced ? 0.25 : 1);
		uniforms.uProgress.value = level;
		this.layer.show(level > 0.004);
	}
	rebase(offset: TemporalPoint): void {
		this.facing.rebase(offset);
	}
	reset(): void {
		this.layer.show(false);
	}
}
