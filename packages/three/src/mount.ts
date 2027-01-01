import { Matrix4, type Object3D, Quaternion, Vector3 } from "three";

/** World pose of an object, in the shape that `AttachedEmitter` of `@genavfx/core` reads. */
export interface ObjectMountPose {
	/** World position in meters. */
	position: [number, number, number];
	/** World rotation as an XYZW quaternion. */
	rotation: [number, number, number, number];
	/** World scale. A mirrored object has a negative X scale. */
	scale: [number, number, number];
}

/** Options of `objectMount`. */
export interface ObjectMountOptions {
	/**
	 * Object that the mount must hang below, usually the scene. While it does not, the mount does not exist.
	 * Without a root the mount exists while the object has a parent.
	 */
	root?: Object3D;
	/**
	 * Bring the world matrix of the object and its parents up to date on every call. Turn it off when the scene
	 * was already updated in the frame, for example after `scene.updateMatrixWorld()`. Defaults to true.
	 */
	refresh?: boolean;
}

/**
 * Turn an object, such as a socket node of a model, into a mount source for `AttachedEmitter`. Each call reads
 * the world matrix once and returns the same pose object with new values, so nothing is allocated per frame.
 * The pose is `null` while the object is not in the scene, which pauses the emitter until it returns.
 *
 * A world matrix with shear, from unequal scales above a rotated child, has no exact pose. Three.js then gives
 * the nearest one.
 * @param object The object whose origin and axes are the mount frame.
 */
export function objectMount(
	object: Object3D,
	options: ObjectMountOptions = {},
): () => ObjectMountPose | null {
	const { root, refresh = true } = options;
	const position = new Vector3();
	const rotation = new Quaternion();
	const scale = new Vector3();
	const pose: ObjectMountPose = {
		position: [0, 0, 0],
		rotation: [0, 0, 0, 1],
		scale: [1, 1, 1],
	};
	return () => {
		if (root) {
			let node: Object3D | null = object;
			while (node && node !== root) node = node.parent;
			if (!node) return null;
		} else if (!object.parent) return null;
		if (refresh) object.updateWorldMatrix(true, false);
		object.matrixWorld.decompose(position, rotation, scale);
		position.toArray(pose.position);
		rotation.toArray(pose.rotation);
		scale.toArray(pose.scale);
		return pose;
	};
}

/** Options of `matrixMount`. */
export interface MatrixMountOptions {
	/** Pose of the mount in the frame of the matrix, such as a grip in a hand. Read on every call. */
	offset?: Matrix4;
}

/**
 * Turn a function that yields a world matrix into a mount source for `AttachedEmitter`, for poses that no object has:
 * a bone of a crowd, a body of a physics engine, a point between two hands. Each call returns the same pose object
 * with new values, so nothing is allocated per frame. `null` pauses the emitter until there is a matrix again.
 *
 * A bone of a skinned mesh is an object. For one, use `objectMount(mesh.skeleton.getBoneByName(name))`.
 * @param matrix World matrix of the mount. It is only read.
 */
export function matrixMount(
	matrix: () => Matrix4 | null | undefined,
	{ offset }: MatrixMountOptions = {},
): () => ObjectMountPose | null {
	const world = new Matrix4();
	const position = new Vector3();
	const rotation = new Quaternion();
	const scale = new Vector3();
	const pose: ObjectMountPose = {
		position: [0, 0, 0],
		rotation: [0, 0, 0, 1],
		scale: [1, 1, 1],
	};
	return () => {
		const found = matrix();
		if (!found) return null;
		world.copy(found);
		if (offset) world.multiply(offset);
		world.decompose(position, rotation, scale);
		position.toArray(pose.position);
		rotation.toArray(pose.rotation);
		scale.toArray(pose.scale);
		return pose;
	};
}
