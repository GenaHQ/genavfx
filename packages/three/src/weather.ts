import {
	AdditiveBlending,
	type Box3,
	type Camera,
	Color,
	type ColorRepresentation,
	DoubleSide,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	Mesh,
	PlaneGeometry,
	ShaderMaterial,
	Vector3,
} from "three";

/** Most rooms that a `WeatherVolume` can keep dry. */
export const MAX_SHELTERS = 8;
/** Speeds of single pieces are multiples of this share, so that a wrapped offset never shows. */
const STEPS = 8;

/** What falls or drifts, and how one piece of it is drawn. */
export interface WeatherLook {
	/** `streak` is a line along its way, `flake` a soft dot, and `leaf` a leaf that tumbles. */
	shape: "streak" | "flake" | "leaf";
	/** Two colors. Every piece has a color between them. */
	colors: readonly [ColorRepresentation, ColorRepresentation];
	/** Opacity of one piece, 0 to 1. */
	opacity: number;
	/** Width of one piece in meters. */
	width: number;
	/** Length of one piece in meters. */
	length: number;
	/** Meters per second downward. */
	fall: number;
	/** Meters that a piece swings to its sides. */
	sway: number;
	/** How strongly the wind carries it. 1 moves it with the wind. */
	drift: number;
}

/** Looks to start from. Copy one and change what you need. */
export const WEATHER_LOOKS = {
	rain: {
		shape: "streak",
		colors: ["#c4d2de", "#eef5fb"],
		opacity: 0.34,
		width: 0.007,
		length: 0.62,
		fall: 11,
		sway: 0,
		drift: 1.6,
	},
	snow: {
		shape: "flake",
		colors: ["#ffffff", "#e4edf6"],
		opacity: 0.9,
		width: 0.045,
		length: 0.045,
		fall: 1.15,
		sway: 0.35,
		drift: 0.9,
	},
	dust: {
		shape: "flake",
		colors: ["#d8b98c", "#f0dcb8"],
		opacity: 0.42,
		width: 0.03,
		length: 0.03,
		fall: 0.12,
		sway: 0.5,
		drift: 5,
	},
	leaves: {
		shape: "leaf",
		colors: ["#c98a35", "#7f9a3c"],
		opacity: 1,
		width: 0.075,
		length: 0.13,
		fall: 0.75,
		sway: 0.6,
		drift: 1.4,
	},
} as const satisfies Record<string, WeatherLook>;

/** Options of a `WeatherVolume`. */
export interface WeatherVolumeOptions {
	/** What falls. One of `WEATHER_LOOKS` or a look of your own. */
	look: WeatherLook;
	/** Pieces in the box, 1 to 20000. Defaults to 1500. */
	count?: number;
	/** Sides of the box around the camera in meters. Defaults to 30 by 18 by 30. */
	size?: readonly [number, number, number];
	/** Whole number. The same seed gives the same places. Defaults to 1. */
	seed?: number;
}

/** What `WeatherVolume.update` needs to know. */
export interface WeatherView {
	/** Magnification of the camera, 1 or more. The box moves ahead, so that a scope shows as many pieces as an eye. */
	zoom?: number;
	/** Height of the picture in pixels. Thin lines then never fall between two pixels. Defaults to 1080. */
	pixels?: number;
}

const code = {
	streak: `
      vec3 way = normalize(uWay), side = normalize(cross(way, cameraPosition - at));
      float wide = max(uShape.x, 1.3 * pixel);
      shown *= uShape.x / wide;
      at += way * position.y * uShape.y * (.7 + .6 * random.y) + side * position.x * wide;
      vTone = random.z;`,
	flake: `
      float wide = max(uShape.x * (.6 + .8 * random.y), 1.6 * pixel);
      shown *= min(1., uShape.x / wide);
      at += (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * position.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * position.y) * wide;
      vTone = random.z;`,
	leaf: `
      float a = uTime * (1.2 + 2. * random.y) + random.x * 6.2832, b = uTime * (.8 + 1.7 * random.z) + random.w * 6.2832;
      vec3 right = vec3(cos(a), sin(a) * .6, sin(a)), ahead = normalize(vec3(-sin(a) * cos(b), sin(b), cos(a) * cos(b)));
      right = normalize(right - ahead * dot(right, ahead));
      at += (right * position.x * uShape.x + ahead * position.y * uShape.y) * (.7 + .6 * random.y);
      // The side that lies flat catches the light from above.
      vTone = random.z * .7 + .3 * abs(normalize(cross(right, ahead)).y);`,
};
const cut = {
	streak: `alpha *= (1. - abs(vAt.x)) * smoothstep(1., .5, abs(vAt.y));`,
	flake: `alpha *= smoothstep(1., .25, length(vAt));`,
	leaf: `if (abs(vAt.x) > (1. - vAt.y * vAt.y) * .92) discard; alpha *= 1. - .25 * smoothstep(.14, 0., abs(vAt.x));`,
};

/**
 * Rain, snow, dust or leaves that fill the air around a camera without an end.
 *
 * The pieces live in one box that follows the camera, and every piece keeps its own place in the world while the box
 * moves over it. Nothing is simulated on the processor, and one draw call shows all of it.
 */
export class WeatherVolume {
	/** Add this to the scene and leave it at the origin. */
	readonly object: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	/** Wind in meters per second. Change it in place. */
	readonly wind = new Vector3();
	/** Light on the pieces, multiplied with their colors. Change it in place. */
	readonly light = new Color(1, 1, 1);
	private readonly size: Vector3;
	private readonly count: number;
	private readonly look: WeatherLook;
	private readonly ahead = new Vector3();
	private level = 1;

	/** Create the volume. It is hidden until the first update. */
	constructor(options: WeatherVolumeOptions) {
		const { look, count = 1500, size = [30, 18, 30], seed = 1 } = options;
		if (!(Number.isInteger(count) && count > 0 && count <= 20000))
			throw RangeError("count must be 1 to 20000");
		if (!size.every((side) => side > 0))
			throw RangeError("size must be positive");
		this.look = look;
		this.count = count;
		this.size = new Vector3(...size);
		let state = Math.imul(seed, 0x9e3779b1) >>> 0;
		const random = () => {
			state = (state + 0x6d2b79f5) >>> 0;
			let t = Math.imul(state ^ (state >>> 15), 1 | state);
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
			return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
		};
		const quad = new PlaneGeometry(1, 1);
		const geometry = new InstancedBufferGeometry();
		geometry.index = quad.index;
		geometry.setAttribute("position", quad.getAttribute("position"));
		geometry.setAttribute(
			"random",
			new InstancedBufferAttribute(
				Float32Array.from({ length: count * 4 }, random),
				4,
			),
		);
		geometry.instanceCount = count;
		const boxes = () =>
			Array.from({ length: MAX_SHELTERS }, () => new Vector3(1, 1, 1));
		this.object = new Mesh(
			geometry,
			new ShaderMaterial({
				transparent: true,
				depthWrite: false,
				toneMapped: false,
				side: DoubleSide,
				uniforms: {
					uSize: { value: this.size },
					uCenter: { value: new Vector3() },
					uFlow: { value: new Vector3() },
					uWay: { value: new Vector3(0, -1, 0) },
					uTime: { value: 0 },
					uShape: { value: new Vector3(look.width, look.length, look.sway) },
					uNear: { value: 0.8 },
					uPixel: { value: 0.001 },
					uOpacity: { value: look.opacity },
					uFirst: { value: new Color(look.colors[0]) },
					uSecond: { value: new Color(look.colors[1]) },
					uLight: { value: this.light },
					uDryMin: { value: boxes() },
					uDryMax: { value: boxes().map((v) => v.multiplyScalar(-1)) },
				},
				vertexShader: `
          attribute vec4 random;
          uniform vec3 uSize, uCenter, uFlow, uWay, uShape, uDryMin[${MAX_SHELTERS}], uDryMax[${MAX_SHELTERS}];
          uniform float uTime, uNear, uPixel;
          varying vec2 vAt; varying float vShown, vTone;
          void main() {
            float pace = (${STEPS}. + floor(random.w * 5.)) / ${STEPS}.;
            vec3 at = mod(random.xyz * uSize + uFlow * pace - uCenter, uSize) - uSize * .5 + uCenter;
            at.xz += sin(uTime * (.5 + random.yx) + random.zw * 6.2832) * uShape.z;
            vec3 rim = abs(at - uCenter) / (uSize * .5);
            float far = distance(at, cameraPosition), pixel = far * uPixel;
            // Pieces come and go at the rim of the box and right in front of the eye without a jump.
            float shown = (1. - smoothstep(.78, 1., max(max(rim.x, rim.z), rim.y))) * smoothstep(uNear, uNear * 2.2, far);
            for (int i = 0; i < ${MAX_SHELTERS}; i++)
              if (all(greaterThan(at, uDryMin[i])) && all(lessThan(at, uDryMax[i]))) shown = 0.;
            ${code[look.shape]}
            vAt = position.xy * 2.;
            vShown = shown;
            gl_Position = shown > .001 ? projectionMatrix * viewMatrix * vec4(at, 1.) : vec4(2., 2., 2., 1.);
          }`,
				fragmentShader: `
          uniform vec3 uFirst, uSecond, uLight; uniform float uOpacity;
          varying vec2 vAt; varying float vShown, vTone;
          void main() {
            float alpha = uOpacity * vShown;
            ${cut[look.shape]}
            if (alpha < .004) discard;
            gl_FragColor = linearToOutputTexel(vec4(mix(uFirst, uSecond, vTone) * uLight, alpha));
          }`,
			}),
		);
		this.object.frustumCulled = false;
		this.object.renderOrder = 4;
		this.object.visible = false;
	}

	/** Share of the pieces that are drawn, 0 to 1. 0 hides the volume and costs nothing. */
	get amount(): number {
		return this.level;
	}
	set amount(value: number) {
		this.level = Math.min(1, Math.max(0, value));
		this.object.geometry.instanceCount = Math.round(this.count * this.level);
		if (this.level === 0) this.object.visible = false;
	}

	/** Rooms in which nothing falls, at most `MAX_SHELTERS`. */
	setShelters(rooms: readonly Box3[]): void {
		if (rooms.length > MAX_SHELTERS)
			throw RangeError(`at most ${MAX_SHELTERS} shelters`);
		const { uDryMin, uDryMax } = this.object.material.uniforms;
		for (let i = 0; i < MAX_SHELTERS; i++) {
			const room = rooms[i];
			// A box whose ends are swapped holds nothing.
			if (room) uDryMin.value[i].copy(room.min);
			else uDryMin.value[i].set(1, 1, 1);
			if (room) uDryMax.value[i].copy(room.max);
			else uDryMax.value[i].set(-1, -1, -1);
		}
	}

	/** Move everything by `seconds` and bring the box to the camera. The matrices of the camera must be current. */
	update(seconds: number, camera: Camera, view: WeatherView = {}): void {
		if (this.level === 0) return;
		const { uniforms } = this.object.material;
		const { look, size, wind, ahead } = this;
		const zoom = Math.max(1, view.zoom ?? 1);
		const step = Number.isFinite(seconds) ? seconds : 0;
		const way = uniforms.uWay.value as Vector3;
		way.set(
			wind.x * look.drift,
			wind.y * look.drift - look.fall,
			wind.z * look.drift,
		);
		const flow = uniforms.uFlow.value as Vector3;
		flow.addScaledVector(way, step);
		// Whole boxes can be taken away, because every pace is a multiple of 1 / STEPS.
		for (const axis of ["x", "y", "z"] as const)
			flow[axis] %= size[axis] * STEPS;
		if (way.lengthSq() < 1e-8) way.set(0, -1, 0);
		uniforms.uTime.value += step;
		camera.getWorldDirection(ahead);
		const center = uniforms.uCenter.value as Vector3;
		center
			.setFromMatrixPosition(camera.matrixWorld)
			.addScaledVector(
				ahead,
				Math.min(size.x, size.z) * (0.3 + 0.32 * (zoom - 1)),
			);
		uniforms.uNear.value = 0.8 * zoom;
		uniforms.uPixel.value =
			2 / (camera.projectionMatrix.elements[5] * (view.pixels ?? 1080));
		this.object.visible = true;
	}

	/** Remove the volume and free its geometry and material. */
	dispose(): void {
		this.object.removeFromParent();
		this.object.geometry.dispose();
		this.object.material.dispose();
	}
}

/** Options of a `SkyBolt`. */
export interface SkyBoltOptions {
	/** Color of the light. Defaults to a pale violet blue. */
	color?: ColorRepresentation;
	/** Width of the trunk in meters. Defaults to 0.8. */
	width?: number;
	/** Seconds until the light is gone. Defaults to 0.55. */
	duration?: number;
}
const SEGMENTS = 96;

/** A bolt of lightning with branches. `light` tells how bright the sky should be while it lasts. */
export class SkyBolt {
	/** Add this to the scene and leave it at the origin. */
	readonly object: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	private readonly duration: number;
	private age = Number.POSITIVE_INFINITY;

	/** Create the bolt. It is hidden until `strike`. */
	constructor(options: SkyBoltOptions = {}) {
		const quad = new PlaneGeometry(1, 1);
		const geometry = new InstancedBufferGeometry();
		geometry.index = quad.index;
		geometry.setAttribute("position", quad.getAttribute("position"));
		for (const name of ["start", "end"])
			geometry.setAttribute(
				name,
				new InstancedBufferAttribute(new Float32Array(SEGMENTS * 4), 4),
			);
		geometry.instanceCount = 0;
		this.duration = options.duration ?? 0.55;
		this.object = new Mesh(
			geometry,
			new ShaderMaterial({
				transparent: true,
				depthWrite: false,
				toneMapped: false,
				side: DoubleSide,
				blending: AdditiveBlending,
				uniforms: {
					uColor: { value: new Color(options.color ?? "#c9d4ff") },
					uWidth: { value: options.width ?? 0.8 },
					uLight: { value: 0 },
				},
				vertexShader: `
          attribute vec4 start, end; uniform float uWidth; varying float vAcross;
          void main() {
            vec4 a = viewMatrix * vec4(start.xyz, 1.), b = viewMatrix * vec4(end.xyz, 1.);
            vec2 way = normalize(b.xy - a.xy + vec2(1e-5, 0.));
            float t = position.y + .5;
            vec4 at = mix(a, b, t);
            at.xy += vec2(-way.y, way.x) * position.x * uWidth * 4. * mix(start.w, end.w, t);
            vAcross = position.x * 2.;
            gl_Position = projectionMatrix * at;
          }`,
				fragmentShader: `
          uniform vec3 uColor; uniform float uLight; varying float vAcross;
          void main() {
            float d = abs(vAcross), core = smoothstep(.3, .12, d), halo = pow(1. - d, 3.) * .35;
            gl_FragColor = vec4(linearToOutputTexel(vec4(uColor, 1.)).rgb * (core * 3. + halo) * uLight, 1.);
          }`,
			}),
		);
		this.object.frustumCulled = false;
		this.object.renderOrder = 3;
		this.object.visible = false;
	}

	/** Brightness of the flash, 0 to 1. It flickers twice before it goes. */
	get light(): number {
		const t = this.age / this.duration;
		if (!(t < 1)) return 0;
		const flicker = t < 0.16 ? 1 : t < 0.26 ? 0.25 : t < 0.42 ? 0.85 : 0.6;
		return flicker * (1 - t) ** 1.5;
	}

	/** Let a bolt run from `from` down to `to`. The same seed gives the same bolt. */
	strike(from: Vector3, to: Vector3, seed: number): void {
		let state = Math.imul(seed + 1, 0x9e3779b1) >>> 0;
		const random = () => {
			state =
				(Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x5bd1e995) >>> 0;
			return ((state ^ (state >>> 13)) >>> 0) / 2 ** 32;
		};
		const start = this.object.geometry.getAttribute("start");
		const end = this.object.geometry.getAttribute("end");
		let count = 0;
		const run = (
			a: Vector3,
			b: Vector3,
			pieces: number,
			thick: number,
			thin: number,
			depth: number,
		) => {
			const reach = a.distanceTo(b);
			let last = a.clone();
			const points: Vector3[] = [];
			for (let i = 1; i <= pieces && count < SEGMENTS; i++) {
				const t = i / pieces;
				const bend = i === pieces ? 0 : reach * 0.05;
				const next = a.clone().lerp(b, t);
				next.x += (random() - 0.5) * 2 * bend;
				next.y += (random() - 0.5) * bend;
				next.z += (random() - 0.5) * 2 * bend;
				const wide = (share: number) => thick + (thin - thick) * share;
				start.setXYZW(count, last.x, last.y, last.z, wide((i - 1) / pieces));
				end.setXYZW(count++, next.x, next.y, next.z, wide(t));
				points.push(next);
				last = next;
			}
			if (depth === 0) return;
			for (const point of points)
				if (random() < 0.3) {
					const tip = point
						.clone()
						.add(
							new Vector3(
								(random() - 0.5) * reach * 0.5,
								-random() * reach * 0.32,
								(random() - 0.5) * reach * 0.5,
							),
						);
					run(point, tip, 6, thick * 0.45, 0.04, depth - 1);
				}
		};
		run(from, to, 22, 1, 0.55, 2);
		start.needsUpdate = end.needsUpdate = true;
		this.object.geometry.instanceCount = count;
		this.age = 0;
		this.show();
	}

	private show(): void {
		const { light } = this;
		this.object.material.uniforms.uLight.value = light;
		this.object.visible = light > 0.01;
	}

	/** Move the flash by `seconds`. */
	update(seconds: number): void {
		if (!(this.age < this.duration)) return;
		this.age += Math.max(0, seconds);
		this.show();
	}

	/** Remove the bolt and free its geometry and material. */
	dispose(): void {
		this.object.removeFromParent();
		this.object.geometry.dispose();
		this.object.material.dispose();
	}
}
