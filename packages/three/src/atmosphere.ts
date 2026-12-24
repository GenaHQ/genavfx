import {
	AdditiveBlending,
	BackSide,
	type BufferGeometry,
	Color,
	type ColorRepresentation,
	ConeGeometry,
	CustomBlending,
	DoubleSide,
	IcosahedronGeometry,
	Mesh,
	OneFactor,
	OneMinusSrcAlphaFactor,
	ShaderMaterial,
	SphereGeometry,
	Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * A puffy cloud: balls that touch each other, larger in the middle, on a common base at y = 0. About
 * 2.5 wide.
 * @param seed Whole number. The same seed gives the same cloud.
 * @param detail Subdivision of the balls. 2 is enough on phones. Defaults to 3.
 */
export function createCloudGeometry(seed: number, detail = 3): BufferGeometry {
	let state = Math.imul(seed + 1, 0x9e3779b1) >>> 0;
	const random = () => {
		state = (Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x5bd1e995) >>> 0;
		return ((state ^ (state >>> 13)) >>> 0) / 2 ** 32;
	};
	const between = (low: number, high: number) => low + (high - low) * random();
	const balls: BufferGeometry[] = [];
	const count = 5 + Math.floor(random() * 3);
	for (let i = 0; i < count; i++) {
		const u = (i / (count - 1)) * 2 - 1;
		const r = 0.62 * (1 - 0.55 * u * u) + between(-0.04, 0.1);
		balls.push(
			new IcosahedronGeometry(r, detail)
				.scale(1, 0.92, 1)
				.translate(u * 1.25, r * 0.55, between(-0.22, 0.22)),
		);
	}
	balls.push(
		new IcosahedronGeometry(0.62, detail).translate(
			between(-0.3, 0.3),
			0.72,
			0,
		),
	);
	const merged = mergeGeometries(balls);
	for (const ball of balls) ball.dispose();
	return merged;
}

/** Look of a `CloudMaterial`. */
export interface CloudOptions {
	/** Lit side. */
	color?: ColorRepresentation;
	/** Side away from the light. */
	shade?: ColorRepresentation;
	/** Color of the air that distant clouds fade into. */
	haze?: ColorRepresentation;
	/** Share of the haze, 0–1. Defaults to 0. */
	distance?: number;
}

/** Soft two-tone material for clouds. It needs no lights and works on instanced meshes. */
export class CloudMaterial extends ShaderMaterial {
	/** World direction toward the light. Change it in place. */
	readonly light: Vector3;

	/** Create the material. */
	constructor(options: CloudOptions = {}) {
		const light = new Vector3(-0.4, 0.8, 0.45).normalize();
		super({
			toneMapped: false,
			uniforms: {
				color: { value: new Color(options.color ?? "#fffef6") },
				shade: { value: new Color(options.shade ?? "#c9e2f2") },
				haze: { value: new Color(options.haze ?? "#bfe6fa") },
				far: { value: options.distance ?? 0 },
				light: { value: light },
			},
			vertexShader: `
        varying vec3 vNormalWorld;
        void main() {
          mat4 place = modelMatrix;
          #ifdef USE_INSTANCING
            place = modelMatrix * instanceMatrix;
          #endif
          vNormalWorld = mat3(place) * normal;
          gl_Position = projectionMatrix * viewMatrix * place * vec4(position, 1.);
        }`,
			fragmentShader: `
        uniform vec3 color; uniform vec3 shade; uniform vec3 haze; uniform vec3 light; uniform float far;
        varying vec3 vNormalWorld;
        void main() {
          vec3 normal = normalize(vNormalWorld);
          float lit = dot(normal, normalize(light)) * .6 + normal.y * .4;
          vec3 shown = mix(shade, color, smoothstep(-.55, .35, lit));
          gl_FragColor = linearToOutputTexel(vec4(mix(shown, haze, far), 1.));
        }`,
		});
		this.light = light;
	}
}

/** Look of an `AtmosphereGlow`. */
export interface AtmosphereOptions {
	/** Color of the light. Defaults to a pale blue. */
	color?: ColorRepresentation;
	/** Thickness as a share of the radius. Defaults to 0.18. */
	thickness?: number;
	/** Brightness at the edge of the ball, 0–1. Defaults to 0.55. */
	strength?: number;
	/** How quickly it fades outward. Defaults to 2. */
	falloff?: number;
}

/**
 * Halo of light around a ball, such as a planet or an orb. Move and scale `object` with the ball. It
 * is drawn behind everything that writes depth and keeps its shape from every side and distance.
 */
export class AtmosphereGlow {
	/** Add this to the ball or place it at its center. */
	readonly object: Mesh<SphereGeometry, ShaderMaterial>;

	/** Create a halo around a ball of `radius`. */
	constructor(radius: number, options: AtmosphereOptions = {}) {
		const thickness = options.thickness ?? 0.18;
		this.object = new Mesh(
			new SphereGeometry(radius * (1 + thickness), 48, 32),
			new ShaderMaterial({
				side: BackSide,
				transparent: true,
				depthWrite: false,
				toneMapped: false,
				blending: AdditiveBlending,
				uniforms: {
					color: { value: new Color(options.color ?? "#dff4ff") },
					inner: { value: radius },
					look: {
						value: [
							radius * thickness,
							options.strength ?? 0.55,
							options.falloff ?? 2,
						],
					},
				},
				vertexShader: `
          varying vec3 vPoint;
          varying vec3 vEye;
          void main() {
            vPoint = position;
            vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`,
				fragmentShader: `
          uniform vec3 color; uniform float inner; uniform float look[3];
          varying vec3 vPoint; varying vec3 vEye;
          void main() {
            // Distance between the line of sight and the center of the ball.
            float near = length(cross(normalize(vPoint - vEye), vEye));
            float air = clamp((near - inner) / look[0], 0., 1.);
            float glow = look[1] * pow(1. - air, look[2]);
            gl_FragColor = vec4(linearToOutputTexel(vec4(color, 1.)).rgb * glow, 1.);
          }`,
			}),
		);
		this.object.renderOrder = -1;
	}

	/** Change the brightness, for example while a world wakes up. */
	set strength(value: number) {
		this.object.material.uniforms.look.value[1] = value;
	}

	/** Remove the halo and free its geometry and material. */
	dispose(): void {
		this.object.removeFromParent();
		this.object.geometry.dispose();
		this.object.material.dispose();
	}
}

/** Shape and look of a `LightBeam`. */
export interface LightBeamOptions {
	/** Length. Defaults to 4. */
	length?: number;
	/** Radius at the lamp. Defaults to 0.1. */
	start?: number;
	/** Radius at the far end. Defaults to 0.8. */
	end?: number;
	/** Color. Defaults to a warm white. */
	color?: ColorRepresentation;
	/** Opacity at the lamp, 0–1. Defaults to 0.8. */
	strength?: number;
	/** 1 only adds light, 0 covers what is behind it. Lower it in front of a bright sky. Defaults to 1. */
	additive?: number;
}

/** Soft cone of light along +Z, as from a lighthouse, a torch or a searchlight. It lights nothing. */
export class LightBeam {
	/** Place and turn this at the lamp. */
	readonly object: Mesh<BufferGeometry, ShaderMaterial>;

	/** Create the beam. */
	constructor(options: LightBeamOptions = {}) {
		const { length = 4, start = 0.1, end = 0.8 } = options;
		// A cone whose tip lies behind the lamp, cut off in the shader.
		const full = (length * end) / Math.max(1e-3, end - start);
		const geometry = new ConeGeometry(end, full, 40, 1, true)
			.rotateX(-Math.PI / 2)
			.translate(0, 0, length - full / 2);
		this.object = new Mesh(
			geometry,
			new ShaderMaterial({
				transparent: true,
				depthWrite: false,
				toneMapped: false,
				side: DoubleSide,
				blending: CustomBlending,
				blendSrc: OneFactor,
				blendDst: OneMinusSrcAlphaFactor,
				uniforms: {
					cover: { value: 1 - (options.additive ?? 1) },
					color: { value: new Color(options.color ?? "#fff0b8") },
					reach: { value: length },
					strength: { value: options.strength ?? 0.8 },
				},
				vertexShader: `
          varying float vAlong; varying vec3 vNormalView; varying vec3 vView;
          void main() {
            vAlong = position.z;
            vNormalView = normalMatrix * normal;
            vec4 view = modelViewMatrix * vec4(position, 1.);
            vView = -view.xyz;
            gl_Position = projectionMatrix * view;
          }`,
				fragmentShader: `
          uniform vec3 color; uniform float reach; uniform float strength; uniform float cover;
          varying float vAlong; varying vec3 vNormalView; varying vec3 vView;
          void main() {
            if (vAlong < 0.) discard;
            // Thick in the middle and soft at the sides, bright at the lamp and gone at the end.
            float side = pow(abs(dot(normalize(vNormalView), normalize(vView))), 1.6);
            float along = 1. - vAlong / reach;
            float light = strength * side * pow(along, 1.4);
            gl_FragColor = vec4(linearToOutputTexel(vec4(color, 1.)).rgb * light, light * cover);
          }`,
			}),
		);
		this.object.renderOrder = 3;
	}

	/** Change the brightness. 0 hides the beam. */
	set strength(value: number) {
		this.object.material.uniforms.strength.value = value;
		this.object.visible = value > 0.001;
	}

	/** Remove the beam and free its geometry and material. */
	dispose(): void {
		this.object.removeFromParent();
		this.object.geometry.dispose();
		this.object.material.dispose();
	}
}
