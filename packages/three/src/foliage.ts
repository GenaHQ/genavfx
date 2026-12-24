import {
	type BufferGeometry,
	Color,
	type ColorRepresentation,
	DynamicDrawUsage,
	InstancedBufferAttribute,
	InstancedMesh,
	type Material,
	Matrix4,
	MeshDepthMaterial,
	RGBADepthPacking,
	Vector3,
} from "three";

/** Wind shared by every plant of a scene. Advance it once per frame. */
export class WindField {
	/** World direction. Its length does not matter. */
	readonly direction = new Vector3(1, 0, 0.4);
	/** Uniforms read by the foliage shaders. */
	readonly uniforms = {
		windTime: { value: 0 },
		windDirection: { value: this.direction },
		windStrength: { value: 1 },
	};

	/** Create a wind. 1 is a light breeze. */
	constructor(strength = 1) {
		this.strength = strength;
	}
	/** Overall strength. 0 is calm. */
	get strength(): number {
		return this.uniforms.windStrength.value;
	}
	set strength(value: number) {
		this.uniforms.windStrength.value = value;
	}
	/** Advance by elapsed seconds. */
	update(seconds: number): void {
		this.uniforms.windTime.value =
			(this.uniforms.windTime.value + seconds) % 3600;
	}
}

/** How one kind of plant moves and grows. */
export interface FoliageLook {
	/** 0 bends like grass, 1 does not move. Defaults to 0.5. */
	stiffness?: number;
	/** Quick trembling of the upper part, 0–1. Defaults to 0.3. */
	flutter?: number;
	/** Share of the height above which leaves begin. They appear after the stem. Defaults to 0.3. */
	crown?: number;
	/** Color of a sprout. It turns into the color of the model while the plant grows. */
	young?: ColorRepresentation;
}

/**
 * Growth of a plant after `age` seconds: 0 before it starts, a small overshoot, then exactly 1.
 * @param age Seconds since the start. Subtract a delay per plant for a staggered field.
 * @param duration Seconds until it is grown.
 * @param overshoot Strength of the overshoot. 1.7 grows about a tenth too far, 0 not at all.
 */
export function growth(age: number, duration = 0.8, overshoot = 1.7): number {
	if (!(age > 0)) return 0;
	if (age >= duration) return 1;
	const t = age / duration - 1;
	return 1 + (overshoot + 1) * t ** 3 + overshoot * t ** 2;
}

/** Makes a material sway and grow. The geometry stands on y = 0 and is `height` tall. */
function patch(
	material: Material,
	wind: WindField,
	height: number,
	look: FoliageLook,
	tint: boolean,
) {
	const { stiffness = 0.5, flutter = 0.3, crown = 0.3, young } = look;
	const uniforms = {
		...wind.uniforms,
		foliageLook: { value: [height, 1 - stiffness, flutter, crown] },
		foliageYoung: { value: new Color(young ?? "#ffffff") },
	};
	const colored = tint && young !== undefined;
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms);
		shader.vertexShader = shader.vertexShader
			.replace(
				"#include <common>",
				`#include <common>
        attribute float instanceGrowth;
        uniform float windTime;
        uniform vec3 windDirection;
        uniform float windStrength;
        uniform float foliageLook[4];
        uniform vec3 foliageYoung;`,
			)
			.replace(
				"#include <begin_vertex>",
				`#include <begin_vertex>
        float grown = max(instanceGrowth, 0.);
        float level = position.y / foliageLook[0];
        // The stem rises first, then the leaves spread out of it.
        float stem = grown < 1. ? 1. - (1. - grown) * (1. - grown) : grown;
        float leaves = grown < 1. ? smoothstep(.3, 1., grown) : grown;
        transformed.xz *= mix(stem, leaves, smoothstep(foliageLook[3] - .05, foliageLook[3] + .1, level));
        transformed.y *= stem;
        // Every plant has its own phase, and gusts travel over the field.
        vec3 root = instanceMatrix[3].xyz;
        float phase = fract(sin(dot(root, vec3(12.9, 78.2, 37.7))) * 43758.5) * 6.2832;
        float gust = .65 + .35 * sin(windTime * .7 - dot(root, normalize(windDirection)) * .8);
        // The wind in the frame of the plant, so it bends along the ground it stands on.
        mat3 stand = mat3(instanceMatrix);
        vec2 push = vec2(dot(stand[0], windDirection), dot(stand[2], windDirection));
        push /= max(length(push), 1e-4);
        float bend = max(level, 0.);
        bend *= bend * foliageLook[0] * foliageLook[1] * windStrength * grown * .16;
        float swing = .35 + gust * (.65 * sin(windTime * 1.6 + phase) + .3 * sin(windTime * 3.7 + phase * 2.));
        transformed.xz += push * bend * swing;
        float tremble = foliageLook[2] * foliageLook[0] * windStrength * .012 * smoothstep(foliageLook[3], 1., level);
        transformed += tremble * sin(windTime * vec3(7., 8.3, 6.1) + phase + position.zxy * 9.);
        ${colored ? "vColor.rgb = mix(foliageYoung, vColor.rgb, smoothstep(.2, 1., grown));" : ""}`,
			);
	};
	// The depth pass shares the movement, or shadows would come from plants that are not there yet.
	material.customProgramCacheKey = () => `genavfx-foliage-${colored}`;
}

/**
 * Instanced plants that sway in a `WindField` and grow one by one, in one draw call plus one for
 * shadows. Roots never move. The model must stand on y = 0 with +Y up. Turn it with its matrix to
 * plant it on a slope or a sphere.
 */
export class Foliage {
	/** Add this mesh to the scene. Without `youngColor` any lit material works. */
	readonly object: InstancedMesh<BufferGeometry, Material>;
	private readonly grown: InstancedBufferAttribute;
	/** Place of every plant in the buffers, and the plant at every place. Drawn plants come first. */
	private readonly slots: Uint32Array;
	private readonly plants: Uint32Array;
	private readonly growthOf: Float32Array;
	private readonly shown: Uint8Array;
	private readonly swap = new Matrix4();
	private readonly other = new Matrix4();

	/**
	 * Create `count` plants that have not grown yet.
	 * @param material Used as it is and patched, so do not share it with other meshes. `young` needs
	 * a material with vertex colors.
	 */
	constructor(
		geometry: BufferGeometry,
		material: Material,
		count: number,
		wind: WindField,
		look: FoliageLook = {},
	) {
		// The geometry gets its own container, because growth is stored per field and not per model.
		const own = geometry.clone();
		own.computeBoundingBox();
		const height = Math.max(1e-3, own.boundingBox?.max.y ?? 1);
		this.grown = new InstancedBufferAttribute(new Float32Array(count), 1);
		this.grown.setUsage(DynamicDrawUsage);
		own.setAttribute("instanceGrowth", this.grown);
		patch(material, wind, height, look, true);
		this.object = new InstancedMesh(own, material, count);
		this.object.instanceMatrix.setUsage(DynamicDrawUsage);
		this.object.count = 0;
		this.slots = Uint32Array.from({ length: count }, (_, i) => i);
		this.plants = this.slots.slice();
		this.growthOf = new Float32Array(count);
		this.shown = new Uint8Array(count).fill(1);
		this.object.frustumCulled = false;
		const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
		patch(depth, wind, height, look, false);
		this.object.customDepthMaterial = depth;
	}

	/** Place one plant. */
	setMatrix(index: number, matrix: Matrix4): void {
		this.object.setMatrixAt(this.slots[index], matrix);
		this.object.instanceMatrix.needsUpdate = true;
	}
	/**
	 * Set the growth of one plant: 0 is absent and 1 grown. Take the value from `growth`.
	 * Absent plants cost no triangles.
	 */
	setGrowth(index: number, value: number): void {
		if (this.growthOf[index] === value) return;
		this.growthOf[index] = value;
		this.grown.setX(this.slots[index], value);
		this.grown.needsUpdate = true;
		this.sort(index);
	}
	/** Leave a plant out, for example on the far side of a planet. Its growth is kept. */
	setVisible(index: number, visible: boolean): void {
		if (!!this.shown[index] === visible) return;
		this.shown[index] = visible ? 1 : 0;
		this.sort(index);
	}
	/** Number of plants that are drawn. */
	get drawn(): number {
		return this.object.count;
	}

	/** Moves a plant across the border between drawn and hidden ones. */
	private sort(index: number) {
		const wanted = this.shown[index] === 1 && this.growthOf[index] > 0;
		const slot = this.slots[index];
		if (wanted === slot < this.object.count) return;
		const border = wanted ? this.object.count++ : --this.object.count;
		if (border === slot) return;
		const neighbor = this.plants[border];
		this.object.getMatrixAt(slot, this.swap);
		this.object.getMatrixAt(border, this.other);
		this.object.setMatrixAt(slot, this.other);
		this.object.setMatrixAt(border, this.swap);
		this.grown.setX(slot, this.growthOf[neighbor]);
		this.grown.setX(border, this.growthOf[index]);
		this.slots[index] = border;
		this.slots[neighbor] = slot;
		this.plants[border] = index;
		this.plants[slot] = neighbor;
		this.object.instanceMatrix.needsUpdate = true;
		this.grown.needsUpdate = true;
	}

	/** Remove the mesh and free its geometry, materials and buffers. */
	dispose(): void {
		this.object.removeFromParent();
		this.object.geometry.dispose();
		this.object.material.dispose();
		this.object.customDepthMaterial?.dispose();
		this.object.dispose();
	}
}
