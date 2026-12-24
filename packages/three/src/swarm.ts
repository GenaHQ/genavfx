import {
	type BufferGeometry,
	DynamicDrawUsage,
	Group,
	InstancedMesh,
	type Material,
	Matrix4,
	Quaternion,
	Vector3,
} from "three";

const stride = 8;

/** Source of a `SwarmView`, such as `Swarm` from `@genavfx/core`. */
export interface SwarmStream {
	/** Position, phase, velocity and size factor of each member. */
	stream(): Float32Array;
}

/** One rigid part of a member. */
export interface SwarmPart {
	/** Geometry whose front looks along +Z. The host keeps and disposes it. */
	geometry: BufferGeometry;
	material: Material;
	/** Rotation about the local Z axis that swings with time, for wings and fins. */
	flap?: {
		/** Largest angle in radians. Use a negative value for the opposite wing. */
		angle: number;
		/** Swings per second. */
		rate: number;
		/** Angle in the middle of a swing. Defaults to 0. */
		rest?: number;
	};
}

/** Options of `SwarmView`. */
export interface SwarmViewOptions {
	/** Number of members to draw. */
	count: number;
	/** Size of a member. Defaults to 1. */
	scale?: number;
	/** How far a member tilts up and down with its flight, 0–1. Defaults to 0.5. */
	pitch?: number;
	castShadow?: boolean;
}

/**
 * Draws a swarm with one instanced mesh per part. Members look along their flight and their parts
 * can flap. Add `object` to a scene without a transform, because the stream is in world space.
 */
export class SwarmView {
	/** Scene object. */
	readonly object = new Group();
	private readonly meshes: InstancedMesh[];
	private readonly turns: Quaternion[] = [];
	private time = 0;

	/** Create the meshes. */
	constructor(
		private readonly parts: readonly SwarmPart[],
		private readonly options: SwarmViewOptions,
	) {
		this.meshes = parts.map(({ geometry, material }) => {
			const mesh = new InstancedMesh(geometry, material, options.count);
			mesh.instanceMatrix.setUsage(DynamicDrawUsage);
			mesh.frustumCulled = false;
			mesh.castShadow = options.castShadow ?? false;
			this.object.add(mesh);
			return mesh;
		});
		for (let i = 0; i < options.count; i++) this.turns.push(new Quaternion());
	}

	/** Copy the stream. Call after `Swarm.update`. */
	update(swarm: SwarmStream, seconds: number): void {
		this.time += seconds;
		const data = swarm.stream();
		const count = Math.min(this.options.count, data.length / stride);
		const ease = 1 - Math.exp(-seconds * 6);
		for (let i = 0; i < count; i++) {
			const at = i * stride;
			const phase = data[at + 3];
			position.fromArray(data, at);
			velocity.fromArray(data, at + 4);
			const flat = Math.hypot(velocity.x, velocity.z);
			const yaw = Math.atan2(velocity.x, velocity.z);
			const climb =
				-Math.atan2(velocity.y, Math.max(flat, 1e-4)) *
				(this.options.pitch ?? 0.5);
			wanted
				.setFromAxisAngle(up, yaw)
				.multiply(tilt.setFromAxisAngle(right, climb));
			const turn = this.turns[i].slerp(wanted, seconds > 0 ? ease : 1);
			scale.setScalar((this.options.scale ?? 1) * data[at + 7]);
			body.compose(position, turn, scale);
			for (const [k, { flap }] of this.parts.entries()) {
				if (flap) {
					const swing =
						(flap.rest ?? 0) +
						flap.angle *
							Math.sin(this.time * flap.rate * Math.PI * 2 + phase * 3);
					part.makeRotationZ(swing).premultiply(body);
				} else part.copy(body);
				this.meshes[k].setMatrixAt(i, part);
			}
		}
		for (const mesh of this.meshes) {
			mesh.count = count;
			mesh.instanceMatrix.needsUpdate = true;
		}
	}
	/** Free the instance buffers. Geometries and materials stay with the host. */
	dispose(): void {
		this.object.removeFromParent();
		for (const mesh of this.meshes) mesh.dispose();
	}
}

const up = new Vector3(0, 1, 0);
const right = new Vector3(1, 0, 0);
const position = new Vector3();
const velocity = new Vector3();
const scale = new Vector3();
const wanted = new Quaternion();
const tilt = new Quaternion();
const body = new Matrix4();
const part = new Matrix4();
