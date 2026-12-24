import { Color, type ColorRepresentation } from "three";
import { Facing, faceFront } from "./facing";
import { LayerEffect } from "./instance-layer";
import {
	above,
	share,
	type TemporalEffectOptions,
	type TemporalPoint,
} from "./temporal-effect";

/** Options of `ClockFragments`. */
export interface ClockFragmentsOptions extends TemporalEffectOptions {
	/** Radius of the dial in meters. Defaults to 1.4. */
	radius?: number;
	/** Defaults to a light blue. */
	color?: ColorRepresentation;
	/** Opacity, 0–1. Defaults to 0.75. */
	opacity?: number;
	/** Turns of the dial per second of presentation time. Defaults to 0.12. */
	turns?: number;
}

/**
 * Parts of a broken clock that circle around a body: marks, arcs, two hands and splinters. All of them follow the
 * presentation time. When the host scrubs it backward, the clock runs backward.
 */
export class ClockFragments extends LayerEffect {
	private readonly facing = new Facing();
	private readonly turns: number;

	constructor(options: ClockFragmentsOptions = {}) {
		const facing = new Facing();
		super(options, {
			kinds: [
				{ count: 24 },
				{ count: 5 },
				{ count: 2, always: true },
				{ count: 22 },
			],
			uniforms: {
				uCenter: { value: facing.center },
				uRight: { value: facing.right },
				uUp: { value: facing.up },
				uNormal: { value: facing.normal },
				uRadius: { value: above(options.radius ?? 1.4, "radius") },
				uTurn: { value: 0 },
				uAmount: { value: 0 },
				uOpacity: { value: share(options.opacity ?? 0.75) },
				uColor: { value: new Color(options.color ?? "#7fd0ff") },
			},
			vertex: `
        uniform vec3 uCenter, uRight, uUp, uNormal;
        uniform float uRadius, uTurn, uAmount;
        varying vec2 vAt;
        varying float vAlpha;
        flat varying float vKind;
        const float TAU = 6.2831853;
        void main() {
          vKind = info.x;
          vAt = position.xy;
          // Parts fly together as the amount grows.
          float loose = (1. - uAmount) * (.4 + random.w);
          float angle, r, depth = 0.;
          vec2 size;
          float roll;
          vAlpha = uAmount;
          if (info.x < .5) {
            float hour = step(mod(info.y * 24. - .5, 2.), .5);
            angle = TAU * info.y + uTurn * TAU;
            r = uRadius * (1. + loose);
            size = uRadius * vec2(.02 + .008 * hour, .05 + .04 * hour);
            roll = angle;
          } else if (info.x < 1.5) {
            angle = TAU * (info.y + random.x * .3) - uTurn * TAU * (1.5 + random.y);
            r = 0.;
            size = vec2(uRadius * (.72 + .5 * random.z + loose));
            roll = angle;
            vAlpha *= .7;
          } else if (info.x < 2.5) {
            float fast = step(.5, info.y);
            angle = -uTurn * TAU * mix(1., 12., fast);
            float reach = uRadius * mix(.24, .38, fast);
            r = reach;
            size = vec2(uRadius * mix(.028, .018, fast), reach);
            roll = angle;
          } else {
            float way = random.x < .5 ? -1. : 1.;
            angle = TAU * (info.y + random.y * .1) + uTurn * TAU * way * (.6 + 1.4 * random.z);
            r = uRadius * (.75 + .75 * random.w + loose);
            size = uRadius * vec2(.05 + .06 * random.y);
            roll = angle * 2.5 + random.x * TAU;
            depth = (random.z - .5) * uRadius * .8;
            vAlpha *= .8;
          }
          vec2 place = vec2(-sin(angle), cos(angle)) * r;
          vec2 corner = position.xy * size;
          float s = sin(roll), c = cos(roll);
          place += vec2(c * corner.x - s * corner.y, s * corner.x + c * corner.y);
          vec3 at = uCenter + uRight * place.x + uUp * place.y + uNormal * depth;
          gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.);
        }
      `,
			fragment: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vAt;
        varying float vAlpha;
        flat varying float vKind;
        void main() {
          float shape;
          vec3 color = uColor;
          if (vKind < .5) shape = smoothstep(1., .7, abs(vAt.x)) * smoothstep(1., .85, abs(vAt.y));
          else if (vKind < 1.5) {
            float r = length(vAt);
            float angle = atan(vAt.y, vAt.x);
            shape = smoothstep(.022, .008, abs(r - .95)) * smoothstep(.75, .55, abs(angle));
          } else if (vKind < 2.5) {
            // Hands are wide at the middle of the dial and end in a point.
            shape = smoothstep(1., .7, abs(vAt.x) * (1.4 + .9 * vAt.y));
            color = mix(uColor, vec3(1.), .45);
          } else {
            float edge = max(abs(vAt.x) * 1.3 + vAt.y * .75, -vAt.y * 1.1);
            shape = smoothstep(.62, .52, edge) * mix(1., .45, smoothstep(.45, .1, edge));
          }
          float alpha = clamp(shape, 0., 1.) * vAlpha * uOpacity;
          if (alpha < .003) discard;
          gl_FragColor = present(color, alpha, .55);
        }
      `,
		});
		this.facing = facing;
		this.turns = options.turns ?? 0.12;
	}
	/**
	 * Move the clock.
	 * @param normal Direction that the dial faces, usually toward the camera. Defaults to +Z.
	 * @returns False for a missing or unusable place, which hides the clock.
	 */
	place(
		position: TemporalPoint | null,
		normal: TemporalPoint = faceFront,
	): boolean {
		if (position && this.facing.place(position, normal)) return true;
		this.layer.show(false);
		return false;
	}
	/**
	 * Show a moment.
	 * @param time Presentation time in seconds, usually the one that the host scrubs.
	 * @param amount Presence of the effect, 0–1. 0 hides it.
	 */
	update(time: number, amount: number): void {
		const { uniforms } = this.layer;
		const level = Number.isFinite(time) ? share(amount) : 0;
		uniforms.uAmount.value = level * (this.reduced ? 0.6 : 1);
		// In turns of the slowest part. Whole turns are not removed, because the parts have different speeds.
		uniforms.uTurn.value = time * this.turns * (this.reduced ? 0.25 : 1);
		this.layer.show(level > 0.004);
	}
	rebase(offset: TemporalPoint): void {
		this.facing.rebase(offset);
	}
	reset(): void {
		this.layer.show(false);
	}
}
