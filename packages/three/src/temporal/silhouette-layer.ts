import {
	type BufferGeometry,
	type Color,
	DataTexture,
	DynamicDrawUsage,
	FloatType,
	FrontSide,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	Matrix4,
	Mesh,
	RGBAFormat,
	ShaderMaterial,
	type SkinnedMesh,
} from "three";
import { blending, output } from "../particle-material";
import type { TemporalPoint, TemporalStatistics } from "./temporal-effect";

const vertex = `
  attribute vec2 pose;
  #ifdef SKINNED
  attribute vec4 skinIndex;
  attribute vec4 skinWeight;
  uniform mat4 uBind;
  #endif
  uniform sampler2D uBones;
  varying float vFade;
  varying float vRim;
  mat4 bone(float index) {
    ivec2 at = ivec2(int(index + .5) * 4, int(pose.x + .5));
    return mat4(
      texelFetch(uBones, at, 0),
      texelFetch(uBones, at + ivec2(1, 0), 0),
      texelFetch(uBones, at + ivec2(2, 0), 0),
      texelFetch(uBones, at + ivec2(3, 0), 0));
  }
  void main() {
    #ifdef SKINNED
    mat4 turned = bone(skinIndex.x) * skinWeight.x + bone(skinIndex.y) * skinWeight.y
      + bone(skinIndex.z) * skinWeight.z + bone(skinIndex.w) * skinWeight.w;
    turned = turned * uBind;
    #else
    mat4 turned = bone(0.);
    #endif
    vec4 view = viewMatrix * turned * vec4(position, 1.);
    vec3 facing = normalize(mat3(viewMatrix) * mat3(turned) * normal + vec3(0., 0., 1e-5));
    vec3 eye = isOrthographic ? vec3(0., 0., 1.) : normalize(-view.xyz);
    vFade = pose.y;
    vRim = 1. - clamp(dot(facing, eye), 0., 1.);
    gl_Position = projectionMatrix * view;
  }
`;
const fragment = `
  uniform vec3 uColor;
  uniform float uAdditive;
  varying float vFade;
  varying float vRim;
  ${output}
  void main() {
    float rim = smoothstep(.15, .85, vRim);
    float alpha = vFade * mix(.42, 1., rim);
    if (alpha < .004) discard;
    gl_FragColor = present(uColor * mix(.85, 1.25, rim), alpha, uAdditive);
  }
`;

/** Attributes of the model that the silhouettes read. */
const shared = ["position", "normal", "skinIndex", "skinWeight"] as const;
const placed = new Matrix4();
const joined = new Matrix4();

/** Triangles that a geometry draws. */
const trianglesOf = ({ index, attributes, drawRange }: BufferGeometry) =>
	Math.min((index ?? attributes.position).count, drawRange.count) / 3;

/**
 * Silhouettes of one mesh: the geometry of the model, and a texture with the bone matrices of one pose per row. The
 * buffers of the model are shared, not copied.
 */
export class SilhouetteLayer {
	readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	private readonly poses: Float32Array;
	private readonly texture: DataTexture;
	private readonly rows: InstancedBufferAttribute;
	private readonly bones: number;
	private readonly triangles: number;
	private readonly skinned: SkinnedMesh | null;

	/** @param count Poses that are kept. */
	constructor(
		private readonly model: Mesh,
		count: number,
	) {
		const { geometry: source } = model;
		this.skinned = (model as SkinnedMesh).isSkinnedMesh
			? (model as SkinnedMesh)
			: null;
		this.bones = this.skinned?.skeleton.bones.length ?? 1;
		this.poses = new Float32Array(this.bones * 16 * count);
		this.texture = new DataTexture(
			this.poses,
			this.bones * 4,
			count,
			RGBAFormat,
			FloatType,
		);
		const geometry = new InstancedBufferGeometry();
		for (const name of shared) {
			const attribute = source.getAttribute(name);
			if (attribute) geometry.setAttribute(name, attribute);
		}
		geometry.setIndex(source.index);
		geometry.setDrawRange(source.drawRange.start, source.drawRange.count);
		this.rows = new InstancedBufferAttribute(new Float32Array(count * 2), 2);
		this.rows.setUsage(DynamicDrawUsage);
		geometry.setAttribute("pose", this.rows);
		geometry.instanceCount = 0;
		this.triangles = trianglesOf(source);
		const material = new ShaderMaterial({
			...blending,
			side: FrontSide,
			defines: this.skinned ? { SKINNED: "" } : {},
			uniforms: {
				uBones: { value: this.texture },
				uBind: { value: this.skinned?.bindMatrix ?? null },
				uColor: { value: null },
				uAdditive: { value: 0 },
			},
			vertexShader: vertex,
			fragmentShader: fragment,
		});
		this.mesh = new Mesh(geometry, material);
		this.mesh.frustumCulled = false;
		this.mesh.visible = false;
		this.mesh.renderOrder = 1;
	}
	paint(color: Color, additive: number): void {
		const { uniforms } = this.mesh.material;
		uniforms.uColor.value = color;
		uniforms.uAdditive.value = additive;
	}
	/** Keep the present pose in a row. */
	capture(row: number): void {
		const { poses, bones, skinned } = this;
		const start = row * bones * 16;
		if (skinned) {
			const { skeleton } = skinned;
			// The identity for a mesh in the usual attached mode, when its matrices are up to date.
			placed.multiplyMatrices(skinned.matrixWorld, skinned.bindMatrixInverse);
			for (let i = 0; i < bones; i++)
				joined
					.multiplyMatrices(
						skeleton.bones[i].matrixWorld,
						skeleton.boneInverses[i],
					)
					.premultiply(placed)
					.toArray(poses, start + i * 16);
		} else this.model.matrixWorld.toArray(poses, start);
		this.texture.needsUpdate = true;
	}
	/** Draw the rows whose opacity is above 0. */
	show(fades: Float32Array): void {
		let shown = 0;
		for (let row = 0; row < fades.length; row++)
			if (fades[row] > 0) this.rows.setXY(shown++, row, fades[row]);
		this.mesh.geometry.instanceCount = shown;
		this.mesh.visible = shown > 0;
		if (shown) this.rows.needsUpdate = true;
	}
	rebase([x, y, z]: TemporalPoint): void {
		const { poses } = this;
		for (let i = 0; i < poses.length; i += 16) {
			poses[i + 12] += x;
			poses[i + 13] += y;
			poses[i + 14] += z;
		}
		this.texture.needsUpdate = true;
	}
	measure(into: TemporalStatistics): void {
		if (!this.mesh.visible) return;
		const { instanceCount } = this.mesh.geometry;
		into.instances += instanceCount;
		into.drawCalls++;
		into.triangles += instanceCount * this.triangles;
	}
	dispose(): void {
		const { geometry, material } = this.mesh;
		this.mesh.removeFromParent();
		// Three.js frees the buffers of every attribute that is still there, and these belong to the model.
		for (const name of shared) geometry.deleteAttribute(name);
		geometry.setIndex(null);
		geometry.dispose();
		material.dispose();
		this.texture.dispose();
	}
}
