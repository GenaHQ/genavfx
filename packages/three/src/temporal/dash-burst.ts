import { Color, type ColorRepresentation, Vector3 } from "three";
import { LayerEffect } from "./instance-layer";
import {
	above,
	finite,
	share,
	type TemporalEffectOptions,
	type TemporalPoint,
} from "./temporal-effect";

/** Options of `DashBurst`. */
export interface DashBurstOptions extends TemporalEffectOptions {
	/** Color of the ring and the exhaust. Defaults to a light blue. */
	color?: ColorRepresentation;
	/** Color of the sparks and of the core. Defaults to a warm white. */
	sparkColor?: ColorRepresentation;
	/** Size of the moving body in meters. Defaults to 1. */
	scale?: number;
	/** Brightness of the colors. Defaults to 1.3. */
	intensity?: number;
	/** Highest value that a color channel may reach. Defaults to 1.6. */
	maxBrightness?: number;
	/**
	 * Avoid flashes: the burst fades in, its opacity is limited and it covers the background like paint, so that
	 * overlapping parts never add up to more than their own color, at most 1. Defaults to `reducedMotion`.
	 */
	reducedFlash?: boolean;
}
/** Start of a dash. */
export interface DashStart {
	/** Presentation time in seconds. */
	time: number;
	/** World position of the body. */
	position: TemporalPoint;
	/** Direction of the dash. */
	direction: TemporalPoint;
	/** Seconds that the exhaust lasts. Defaults to 0.45. */
	duration?: number;
	/** Seed of the sparks. By default the last one stays. */
	seed?: number;
}

/** Seconds that sparks and exhaust need to fade after the dash. */
const fading = 0.4;

/**
 * Ring and sparks where a dash starts, and an exhaust that follows the body and tapers off. The picture is a function
 * of the time since the start, so a dash can be scrubbed backward. One object shows one dash. A second start
 * replaces the first.
 */
export class DashBurst extends LayerEffect {
	private readonly origin = new Vector3();
	private readonly anchor = new Vector3();
	private readonly forward = new Vector3(0, 0, -1);
	private readonly heading = new Vector3(0, 0, -1);
	private start = Number.POSITIVE_INFINITY;
	private duration = 0.45;
	private seed: number;
	private attached = true;
	private readonly brightness: number;
	private flash: boolean | undefined;

	constructor(options: DashBurstOptions = {}) {
		const scale = above(options.scale ?? 1, "scale");
		const { intensity = 1.3, maxBrightness = 1.6 } = options;
		super(options, {
			kinds: [
				{ count: 2, always: true },
				{ count: 26 },
				{ count: 1, always: true },
				{ count: 20 },
			],
			uniforms: {
				uAge: { value: 0 },
				uScale: { value: scale },
				uOrigin: { value: new Vector3() },
				uAnchor: { value: new Vector3() },
				uForward: { value: new Vector3() },
				uHeading: { value: new Vector3() },
				uExhaust: { value: 0 },
				uCalm: { value: 0 },
				uIntensity: { value: above(intensity, "intensity") },
				uPeak: { value: 1 },
				uColor: { value: new Color(options.color ?? "#7fd4ff") },
				uSpark: { value: new Color(options.sparkColor ?? "#fff3cf") },
			},
			vertex: `
        uniform float uAge, uScale, uExhaust;
        uniform vec3 uOrigin, uAnchor, uForward, uHeading;
        varying vec2 vAt;
        varying float vAlpha;
        flat varying float vKind;
        void frame(vec3 f, out vec3 u, out vec3 v) {
          u = normalize(cross(abs(f.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.), f));
          v = cross(f, u);
        }
        /** Square that stretches along a world direction and faces the camera. */
        vec4 streak(vec3 at, vec3 along, float size, float width) {
          vec4 view = viewMatrix * vec4(at, 1.);
          vec2 d = (viewMatrix * vec4(along, 0.)).xy;
          float reach = length(d);
          d = reach > 1e-4 ? d / reach : vec2(1., 0.);
          view.xy += d * position.x * size * mix(.25, 1., min(1., reach)) + vec2(-d.y, d.x) * position.y * width;
          return view;
        }
        void main() {
          vec3 u, v;
          vec4 view;
          vKind = info.x;
          vAt = position.xy;
          if (info.x < .5) {
            // Two rings across the direction, the second one later and smaller.
            float t = clamp((uAge - info.y * .08) / .42, 0., 1.);
            float open = 1. - (1. - t) * (1. - t);
            frame(uForward, u, v);
            float r = uScale * (.25 + (1.5 - .6 * info.y) * open);
            view = viewMatrix * vec4(uOrigin + (u * position.x + v * position.y) * r - uForward * info.y * uScale * .5, 1.);
            vAlpha = (1. - t) * (1. - t) * step(1e-4, t) * .8;
          } else if (info.x < 1.5) {
            float life = .22 + .24 * random.w;
            float t = uAge / life;
            frame(uForward, u, v);
            float angle = 6.2831853 * info.y + random.x;
            vec3 dir = normalize((u * cos(angle) + v * sin(angle)) * (.35 + .75 * random.y) - uForward);
            float way = (1. - exp(-6. * uAge)) / 6. * (5. + 9. * random.z) * uScale;
            view = streak(uOrigin + dir * way, dir, uScale * (.1 + .14 * random.y) * (1. - .5 * t), uScale * .018);
            vAlpha = step(0., uAge) * (t < 1. ? 1. - t * t : 0.);
          } else {
            float core = step(info.x, 2.5);
            // Puffs leave the body all the time and shrink toward the tip.
            float q = mix(fract(random.x + uAge * (2.6 + 1.6 * random.y)), .18, core);
            frame(uHeading, u, v);
            float wide = uScale * .2 * (1. - q);
            float angle = 6.2831853 * random.z;
            vec3 at = uAnchor - uHeading * uScale * (.35 + q * 1.9 * uExhaust)
              + (u * cos(angle) + v * sin(angle)) * wide * random.w * (1. - core);
            view = streak(at, uHeading, uScale * mix(.34 * (1. - .6 * q), .8, core) * uExhaust, uScale * mix(.15 * (1. - q), .13, core) * uExhaust);
            vAlpha = uExhaust * mix((1. - q) * smoothstep(0., .1, q) * .5, .55, core);
          }
          gl_Position = projectionMatrix * view;
        }
      `,
			fragment: `
        uniform vec3 uColor, uSpark;
        uniform float uIntensity, uPeak, uCalm, uAge;
        varying vec2 vAt;
        varying float vAlpha;
        flat varying float vKind;
        void main() {
          float r = length(vAt);
          float shape;
          vec3 color = uColor;
          if (vKind < .5) shape = smoothstep(.12, 0., abs(r - .86));
          else if (vKind < 1.5) {
            float width = 1. - vAt.x * vAt.x;
            shape = smoothstep(width, width * .3, abs(vAt.y));
            color = uSpark;
          } else {
            shape = max(0., exp(-3.5 * r * r) - .03);
            if (vKind < 2.5) color = mix(uColor, uSpark, .6);
          }
          float calm = mix(1., .5 * smoothstep(0., .09, uAge), uCalm);
          float alpha = clamp(shape * vAlpha * calm, 0., 1.);
          if (alpha < .003) discard;
          gl_FragColor = present(min(color * uIntensity, vec3(uPeak)), alpha, .75 * (1. - uCalm));
        }
      `,
		});
		this.brightness = above(maxBrightness, "maxBrightness");
		this.flash = options.reducedFlash;
		this.seed = options.seed ?? 1;
		this.tune();
	}
	/** Whether flashes are reduced now. */
	get reducedFlash(): boolean {
		return this.flash ?? this.reduced;
	}
	/** Set the mode without flashes. `undefined` follows reduced motion. */
	setReducedFlash(reduced: boolean | undefined): void {
		this.flash = reduced;
		this.tune();
	}
	override setReducedMotion(reduced: boolean): void {
		super.setReducedMotion(reduced);
		this.tune();
	}
	/** Highest value that a color channel of the effect reaches. */
	get peakBrightness(): number {
		return this.layer.uniforms.uPeak.value;
	}

	/**
	 * Start a dash. Call it for the event, also when a seek replays it.
	 * @returns False for a position, a direction or a time that is not usable. Nothing changes then.
	 */
	trigger(dash: DashStart): boolean {
		const { time, position, direction, duration = 0.45, seed } = dash;
		if (!(finite(position) && Number.isFinite(time) && duration > 0))
			return false;
		if (!this.aim(direction, this.forward)) return false;
		this.heading.copy(this.forward);
		this.origin.set(position[0], position[1], position[2]);
		this.anchor.copy(this.origin);
		this.attached = true;
		this.start = time;
		this.duration = duration;
		if (seed !== undefined && seed !== this.seed) {
			this.seed = seed;
			this.setSeed(seed);
		}
		return true;
	}
	/** Let the exhaust follow the body. `null` hides the exhaust while there is no body. */
	moveTo(position: TemporalPoint | null, direction?: TemporalPoint): void {
		this.attached = finite(position);
		if (finite(position))
			this.anchor.set(position[0], position[1], position[2]);
		if (direction) this.aim(direction, this.heading);
	}
	/** Show a moment. The time may run backward. */
	update(time: number): void {
		const age = time - this.start;
		const visible = age >= 0 && age < this.duration + fading;
		this.layer.show(visible);
		if (!visible) return;
		const { uniforms } = this.layer;
		uniforms.uAge.value = age;
		uniforms.uOrigin.value.copy(this.origin);
		uniforms.uAnchor.value.copy(this.anchor);
		uniforms.uForward.value.copy(this.forward);
		uniforms.uHeading.value.copy(this.heading);
		const left = share((this.duration + fading * 0.7 - age) / (fading * 0.7));
		uniforms.uExhaust.value = this.attached
			? share(age / 0.07) * left * left
			: 0;
	}
	rebase([x, y, z]: TemporalPoint): void {
		for (const point of [this.origin, this.anchor]) {
			point.x += x;
			point.y += y;
			point.z += z;
		}
		this.layer.uniforms.uOrigin.value.copy(this.origin);
		this.layer.uniforms.uAnchor.value.copy(this.anchor);
	}
	/** Forget the dash. */
	reset(): void {
		this.start = Number.POSITIVE_INFINITY;
		this.layer.show(false);
	}

	private aim([x, y, z]: TemporalPoint, target: Vector3): boolean {
		const length = Math.hypot(x, y, z);
		if (!(length > 1e-6 && Number.isFinite(length))) return false;
		target.set(x / length, y / length, z / length);
		return true;
	}
	private tune() {
		const calm = this.reducedFlash;
		this.layer.uniforms.uCalm.value = calm ? 1 : 0;
		this.layer.uniforms.uPeak.value = calm
			? Math.min(1, this.brightness)
			: this.brightness;
	}
}
