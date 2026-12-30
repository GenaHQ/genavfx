import {
	AdditiveBlending,
	BufferAttribute,
	BufferGeometry,
	Color,
	type ColorRepresentation,
	ConeGeometry,
	DoubleSide,
	Group,
	Mesh,
	ShaderMaterial,
} from "three";

/** Options of a `ProjectileWake`. Lengths are multiples of `radius`. */
export interface ProjectileWakeOptions {
	/** Radius of the thing that flies, in meters. Defaults to 0.02. */
	radius?: number;
	/** Color of the light behind it. Defaults to a warm yellow. */
	color?: ColorRepresentation;
	/** Color of the pressed air in front of it. Defaults to a pale blue. */
	air?: ColorRepresentation;
	/** Length of the wake. Defaults to 90. */
	length?: number;
	/** Threads of light that wind around the wake, 0 to 6. Defaults to 2. */
	threads?: number;
	/** Turns of a thread along the wake. Defaults to 2.4. */
	turns?: number;
	/** Brightness of the whole effect. Defaults to 1. */
	strength?: number;
}

const material = (color: Color, vertex: string, fragment: string) =>
	new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		toneMapped: false,
		side: DoubleSide,
		blending: AdditiveBlending,
		uniforms: {
			uColor: { value: color },
			uTime: { value: 0 },
			uStrength: { value: 1 },
		},
		vertexShader: vertex,
		fragmentShader: `
      uniform vec3 uColor; uniform float uTime, uStrength;
      ${fragment}`,
	});

const SKIN = `
  varying vec2 vAt; varying vec3 vNormalView, vEye;
  void main() {
    vAt = uv;
    vec4 view = modelViewMatrix * vec4(position, 1.);
    vNormalView = normalMatrix * normal;
    vEye = -view.xyz;
    gl_Position = projectionMatrix * view;
  }`;
// 0 where one looks through the skin, 1 where one looks along it.
const RIM = `
  varying vec2 vAt; varying vec3 vNormalView, vEye;
  float rim() { return 1. - abs(dot(normalize(vNormalView), normalize(vEye))); }`;

/**
 * The air around a fast projectile seen from close by: a cone of pressed air at its tip, a wake with waves that run
 * backward, and threads of light that wind around it. It flies along +Z with its middle at the origin.
 */
export class ProjectileWake {
	/** Add this to the projectile. */
	readonly object = new Group();
	private readonly materials: ShaderMaterial[] = [];
	private readonly threads = new Group();
	private readonly power: number;

	/** Create the wake. */
	constructor(options: ProjectileWakeOptions = {}) {
		const { radius = 0.02, length = 90, threads = 2, turns = 2.4 } = options;
		if (!(radius > 0 && length > 0))
			throw RangeError("radius and length must be positive");
		if (!(Number.isInteger(threads) && threads >= 0 && threads <= 6))
			throw RangeError("threads must be 0 to 6");
		this.power = options.strength ?? 1;
		const color = new Color(options.color ?? "#ffb648");
		const air = new Color(options.air ?? "#bcd8ff");
		const skin = (geometry: BufferGeometry, look: ShaderMaterial) => {
			this.materials.push(look);
			const mesh = new Mesh(geometry, look);
			mesh.renderOrder = 5;
			return mesh;
		};
		const cone = (wide: number, long: number, tip: number) =>
			new ConeGeometry(wide * radius, long * radius, 56, 12, true)
				.rotateX(Math.PI / 2)
				.translate(0, 0, (tip - long / 2) * radius);
		this.object.add(
			// Pressed air is only seen at its rim close to the tip, and it is gone long before the open end.
			skin(
				cone(6.4, 15, 5.4),
				material(
					air,
					SKIN,
					`${RIM}
          void main() {
            float back = 1. - vAt.y;
            float light = pow(rim(), 5.) * exp(-back * 5.5) * smoothstep(0., .03, back) * (1. - smoothstep(.55, .95, back));
            gl_FragColor = vec4(linearToOutputTexel(vec4(uColor, 1.)).rgb * light * .75 * uStrength, 1.);
          }`,
				),
			),
			skin(
				cone(1.5, length, -2),
				material(
					color,
					SKIN,
					`${RIM}
          void main() {
            float back = 1. - vAt.y;
            float wave = .7 + .3 * sin(back * 60. - uTime * 40. + sin(vAt.x * 12.566) * .8);
            float light = (1. - rim()) * exp(-back * 4.) * wave * (1. - smoothstep(.6, 1., back));
            gl_FragColor = vec4(linearToOutputTexel(vec4(uColor, 1.)).rgb * light * .8 * uStrength, 1.);
          }`,
				),
			),
		);
		if (threads > 0) {
			const pieces = 72;
			const look = material(
				color.clone().lerp(new Color(1, 1, 1), 0.45),
				`
        attribute vec3 way; attribute vec2 at; varying vec2 vAt;
        void main() {
          vAt = at;
          vec4 view = modelViewMatrix * vec4(position, 1.);
          vec3 along = normalize(normalMatrix * way);
          vec2 side = normalize(vec2(-along.y, along.x) + vec2(1e-5, 0.));
          // As wide as a hair, wherever the camera is.
          view.xy += side * at.x * ${(radius * 0.16).toFixed(6)} * (1. + 2. * at.y);
          gl_Position = projectionMatrix * view;
        }`,
				`
        varying vec2 vAt;
        void main() {
          float light = (1. - vAt.x * vAt.x) * smoothstep(0., .05, vAt.y) * exp(-vAt.y * 3.) * (1. - smoothstep(.7, 1., vAt.y));
          light *= .65 + .35 * sin(vAt.y * 34. - uTime * 30.);
          gl_FragColor = vec4(linearToOutputTexel(vec4(uColor, 1.)).rgb * light * uStrength, 1.);
        }`,
			);
			for (let k = 0; k < threads; k++) {
				const place: number[] = [];
				const way: number[] = [];
				const at: number[] = [];
				const index: number[] = [];
				const point = (t: number) => {
					const a = (k / threads + t * turns) * Math.PI * 2;
					const wide = radius * (0.9 + 2.4 * t);
					return [
						Math.cos(a) * wide,
						Math.sin(a) * wide,
						-radius * (3 + t * length * 0.85),
					] as const;
				};
				for (let i = 0; i <= pieces; i++) {
					const t = i / pieces;
					const here = point(t);
					const next = point(t + 0.01);
					for (const side of [-1, 1]) {
						place.push(...here);
						way.push(next[0] - here[0], next[1] - here[1], next[2] - here[2]);
						at.push(side, t);
					}
					if (i < pieces) {
						const n = i * 2;
						index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
					}
				}
				const ribbon = new BufferGeometry();
				ribbon.setAttribute(
					"position",
					new BufferAttribute(new Float32Array(place), 3),
				);
				ribbon.setAttribute(
					"way",
					new BufferAttribute(new Float32Array(way), 3),
				);
				ribbon.setAttribute("at", new BufferAttribute(new Float32Array(at), 2));
				ribbon.setIndex(index);
				this.threads.add(skin(ribbon, look));
			}
			this.object.add(this.threads);
		}
		this.strength = 1;
	}

	/** Brightness, 0 to 1. 0 hides the wake. */
	set strength(value: number) {
		for (const { uniforms } of this.materials)
			uniforms.uStrength.value = value * this.power;
		this.object.visible = value > 0.001;
	}

	/** Let the waves run and the threads wind by `seconds`. */
	update(seconds: number): void {
		const step = Number.isFinite(seconds) ? seconds : 0;
		this.threads.rotation.z += step * 9;
		for (const look of new Set(this.materials))
			look.uniforms.uTime.value += step;
	}

	/** Remove the wake and free its geometries and materials. */
	dispose(): void {
		this.object.removeFromParent();
		this.object.traverse((node) => {
			if (node instanceof Mesh) node.geometry.dispose();
		});
		for (const look of new Set(this.materials)) look.dispose();
	}
}
