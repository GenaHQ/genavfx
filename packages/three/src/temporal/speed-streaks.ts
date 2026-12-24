import { Color, type ColorRepresentation, Vector2 } from "three";
import { LayerEffect } from "./instance-layer";
import { above, share, type TemporalEffectOptions } from "./temporal-effect";

/** Options of `SpeedStreaks`. */
export interface SpeedStreaksOptions extends TemporalEffectOptions {
	/** Most lines, 1–512. Defaults to 72. */
	count?: number;
	/** Part of the screen from the focus to its edge that stays free, 0–0.95. Defaults to 0.55. */
	clear?: number;
	/** Defaults to white. */
	color?: ColorRepresentation;
	/** Opacity of a line, 0–1. Defaults to 0.5. */
	opacity?: number;
	/** Meters of travel in which a line crosses the edge. Defaults to 14. */
	stride?: number;
}
/** What `SpeedStreaks.update` needs to know. */
export interface SpeedStreaksState {
	/** Presentation time in seconds. It may run backward. */
	time: number;
	/** Speed as a share of the fastest one, 0–1. 0 hides the lines. */
	speed: number;
	/**
	 * Distance travelled in meters. The lines then follow the distance, also backward and through changes of speed.
	 * Without it they move at a constant pace of the time.
	 */
	travel?: number;
}

/**
 * Lines at the edge of the screen that run outward with the speed. They live in screen space, so neither a shift of
 * the origin nor a teleport concerns them, and the middle stays free at every speed.
 */
export class SpeedStreaks extends LayerEffect {
	private readonly stride: number;
	/** Point of the screen that the lines leave, from −1 to 1. Move it to where the player heads. */
	readonly focus: Vector2;

	constructor(options: SpeedStreaksOptions = {}) {
		const { count = 72, clear = 0.55, opacity = 0.5 } = options;
		if (!(Number.isInteger(count) && count > 0 && count <= 512))
			throw RangeError("count must be 1–512");
		if (!(clear >= 0 && clear <= 0.95))
			throw RangeError("clear must be 0–0.95");
		const focus = new Vector2();
		super(options, {
			kinds: [{ count }],
			uniforms: {
				uFlow: { value: 0 },
				uSpeed: { value: 0 },
				uClear: { value: clear },
				uOpacity: { value: share(opacity) },
				uColor: { value: new Color(options.color ?? "#ffffff") },
				uFocus: { value: focus },
			},
			material: { depthTest: false },
			vertex: `
        uniform float uFlow, uSpeed, uClear;
        uniform vec2 uFocus;
        varying vec2 vAt;
        varying float vShown;
        void main() {
          float p = fract(random.x + uFlow * (.6 + .8 * random.y));
          float along = position.x * .5 + .5;
          // Starts at the free zone and ends outside of the corner.
          float r = uClear + random.w * .12 + p * p * (1.55 - uClear)
            + along * (.1 + .42 * uSpeed) * (.35 + .65 * random.w) * (.4 + p);
          float angle = 6.2831853 * (info.y + (random.y - .5) * .02);
          vec2 aspect = vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.);
          vec2 at = vec2(cos(angle), sin(angle)) * aspect;
          vec2 across = normalize(vec2(-at.y, at.x));
          at = at * r + across * position.y * (.0016 + .0035 * p) * (.7 + .6 * random.z);
          vAt = position.xy;
          // Slow movement shows few lines, fast movement all of them.
          float shown = smoothstep(random.z * .75, random.z * .75 + .25, uSpeed);
          vShown = shown * smoothstep(0., .15, p) * (1. - smoothstep(.8, 1., p));
          gl_Position = vec4(at / aspect + uFocus, 0., 1.);
        }
      `,
			fragment: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vAt;
        varying float vShown;
        void main() {
          float along = vAt.x * .5 + .5;
          float alpha = smoothstep(0., .5, along) * smoothstep(1., .75, along)
            * smoothstep(1., .3, abs(vAt.y)) * vShown * uOpacity;
          if (alpha < .003) discard;
          gl_FragColor = present(uColor, alpha, .35);
        }
      `,
		});
		this.focus = focus;
		this.stride = above(options.stride ?? 14, "stride");
		// In front of the scene, because the lines belong to the screen.
		this.object.renderOrder = 20;
	}
	/** Show a moment. Reduced motion halves the lines, slows them to a third and dims them. */
	update({ time, speed, travel }: SpeedStreaksState): void {
		const { uniforms } = this.layer;
		const level = share(speed);
		const way = travel === undefined ? time * 0.9 : travel / this.stride;
		uniforms.uFlow.value = Number.isFinite(way)
			? way * (this.reduced ? 0.33 : 1)
			: 0;
		uniforms.uSpeed.value = level * (this.reduced ? 0.6 : 1);
		this.layer.show(level > 0.01);
	}
	/** Nothing to do: the lines hold no world position. */
	rebase(): void {}
	/** Hide the lines until the next update. */
	reset(): void {
		this.layer.show(false);
	}
}
