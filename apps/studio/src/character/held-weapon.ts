// A prop held in a character's hand. Each frame it copies the hand bone's world
// position and rotation but not its scale, so the weapon keeps its size on any
// rig, and it exposes its far end as a node that an effect can follow.
import * as T from "three";
import type { Source } from "./load-character";
import { farEnd, restGrip, type Triple } from "./weapon-grip";

export interface Grip {
	/** Length of the weapon's longest side in scene units. */
	size: number;
	/** Held point, as a fraction of the weapon's half extent on each of its axes. */
	point: Triple;
	/** Rotation about the held point: Euler angles in degrees, XYZ order. */
	turn: Triple;
}

const scratch = new T.Vector3();

export class HeldWeapon {
	/** Add to the host scene, not to the character. */
	readonly root = new T.Group();
	/** Where the weapon ends, on the side away from the hand. */
	readonly tip = new T.Object3D();
	/** The grip a new weapon starts with. */
	readonly rest: Grip;
	private readonly pivot = new T.Group();
	private readonly fit = new T.Group();
	private readonly centre = new T.Vector3();
	/** Half extents once the longest side is one unit. */
	private readonly half: Triple;
	private hand?: T.Object3D;

	/** `name` is shown as the node an effect follows at the tip. */
	constructor(source: Source, name: string, size = 0.9) {
		source.scene.traverse((node) => {
			if (node instanceof T.Mesh) node.castShadow = node.receiveShadow = true;
		});
		source.scene.updateMatrixWorld(true);
		const bounds = new T.Box3().setFromObject(source.scene);
		const extent = bounds.getSize(new T.Vector3());
		const longest = Math.max(extent.x, extent.y, extent.z);
		if (!(longest > 0 && Number.isFinite(longest)))
			throw Error("The weapon has no measurable size.");
		bounds.getCenter(this.centre);
		this.half = extent.divideScalar(longest * 2).toArray();
		this.fit.scale.setScalar(1 / longest);
		this.fit.add(source.scene);
		this.tip.name = name;
		this.pivot.add(this.fit, this.tip);
		this.root.add(this.pivot);
		this.rest = { size, point: restGrip(this.half), turn: [0, 0, 0] };
		this.set(this.rest);
	}

	/** Follow this hand bone from the next `update`. */
	hold(hand: T.Object3D): void {
		this.hand = hand;
	}

	set({ size, point, turn }: Grip): void {
		const held = point.map((part, axis) => part * this.half[axis]) as Triple;
		const end = farEnd(this.half, held);
		this.pivot.scale.setScalar(size);
		this.pivot.rotation.set(
			T.MathUtils.degToRad(turn[0]),
			T.MathUtils.degToRad(turn[1]),
			T.MathUtils.degToRad(turn[2]),
		);
		// Unit space puts the box centre at the origin. Move the held point there.
		this.fit.position
			.copy(this.centre)
			.multiplyScalar(-this.fit.scale.x)
			.sub(scratch.set(...held));
		this.tip.position.set(end[0] - held[0], end[1] - held[1], end[2] - held[2]);
	}

	/** Call after the skeleton is posed and before anything reads `tip`. */
	update(): void {
		if (!this.hand) return;
		this.hand.updateWorldMatrix(true, false);
		this.hand.matrixWorld.decompose(
			this.root.position,
			this.root.quaternion,
			scratch,
		);
	}
}
