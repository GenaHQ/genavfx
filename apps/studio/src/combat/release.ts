import * as T from "three";

/** Detach an object and free everything it holds on the graphics card. */
export function release(root: T.Object3D) {
	const materials = new Set<T.Material>();
	const textures = new Set<T.Texture>();
	root.traverse((node) => {
		if (node instanceof T.InstancedMesh) node.dispose();
		if (node instanceof T.SkinnedMesh) node.skeleton.dispose();
		if (
			node instanceof T.Mesh ||
			node instanceof T.Line ||
			node instanceof T.Points
		) {
			node.geometry.dispose();
			for (const m of [node.material].flat()) materials.add(m);
		}
	});
	for (const mat of materials) {
		for (const value of Object.values(mat))
			if (value instanceof T.Texture) textures.add(value);
		mat.dispose();
	}
	for (const tex of textures) {
		tex.dispose();
		if (tex.image instanceof ImageBitmap) tex.image.close();
	}
	root.removeFromParent();
}
