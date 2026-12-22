// Turn a parsed glTF (or the built-in sample) into a fitted, animatable character
// whose recognised bones can host effects.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { type Anchor, anchors, detectAnchors } from "./humanoid-anchors";

export interface Source {
	scene: T.Object3D;
	animations: T.AnimationClip[];
}
export interface Character {
	/** Add to the host scene. Holds the model scaled to the display height. */
	root: T.Group;
	clips: T.AnimationClip[];
	mixer: T.AnimationMixer;
	/** Recognised bones only, in the order of `anchors`. */
	bones: Map<Anchor, T.Object3D>;
}

const selfContained =
	"Use a self-contained GLB or glTF with embedded resources.";

/** Parse a file without fetching anything it references. */
export async function parse(file: File): Promise<Source> {
	const manager = new T.LoadingManager();
	let blocked = false;
	manager.setURLModifier((url) => {
		if (!/^(data:|blob:)/i.test(url)) {
			blocked = true;
			throw Error(selfContained);
		}
		return url;
	});
	const { scene, animations } = await new GLTFLoader(manager).parseAsync(
		await file.arrayBuffer(),
		"",
	);
	// Some texture errors are recoverable to the loader. Reject incomplete models.
	if (blocked) {
		release(scene);
		throw Error(selfContained);
	}
	return { scene, animations };
}

/** Find the attachment bones, then centre the model on the ground at `height`. */
export function prepare(source: Source, height = 1.8): Character {
	const joints: T.Object3D[] = [];
	let skinned = false;
	// Depth-first order lists parents first, so the outermost matching bone wins.
	source.scene.traverse((node) => {
		if (node instanceof T.Bone) joints.push(node);
		if (node instanceof T.SkinnedMesh) {
			skinned = true;
			// Bounds come from the bind pose. A posed limb can leave them.
			node.frustumCulled = false;
		}
		if (node instanceof T.Mesh) node.castShadow = node.receiveShadow = true;
	});
	if (!skinned || !joints.length)
		throw Error("The model has no skeleton. Use a rigged character.");
	const names = detectAnchors(joints.map((joint) => joint.name));
	const bones = new Map<Anchor, T.Object3D>();
	for (const anchor of anchors) {
		const bone = joints.find((joint) => joint.name === names[anchor]);
		if (bone) bones.set(anchor, bone);
	}
	if (!bones.size)
		throw Error("No hand, head, chest, hip or foot bones were recognised.");

	source.scene.updateMatrixWorld(true);
	const bounds = new T.Box3().setFromObject(source.scene);
	const size = bounds.max.y - bounds.min.y;
	if (!(size > 0 && Number.isFinite(size)))
		throw Error("The model has no measurable height.");
	const root = new T.Group();
	root.scale.setScalar(height / size);
	source.scene.position.sub(
		bounds.getCenter(new T.Vector3()).setY(bounds.min.y),
	);
	root.add(source.scene);
	return {
		root,
		clips: source.animations,
		mixer: new T.AnimationMixer(source.scene),
		bones,
	};
}

/** Detach a model and free its GPU resources. */
export function release(root: T.Object3D) {
	const materials = new Set<T.Material>();
	const textures = new Set<T.Texture>();
	root.traverse((node) => {
		if (node instanceof T.SkinnedMesh) node.skeleton.dispose();
		if (node instanceof T.Mesh) {
			node.geometry.dispose();
			for (const material of [node.material].flat()) materials.add(material);
		}
	});
	for (const material of materials) {
		for (const value of Object.values(material))
			if (value instanceof T.Texture) textures.add(value);
		material.dispose();
	}
	for (const texture of textures) {
		texture.dispose();
		if (texture.image instanceof ImageBitmap) texture.image.close();
	}
	root.removeFromParent();
}
