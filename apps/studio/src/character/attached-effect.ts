// One catalog effect that follows a scene node, such as a character's hand bone.
import { Attachments, type Point } from "@genavfx/combat";
import type { Effect, Runtime } from "@genavfx/core";
import { ThreeAdapter } from "@genavfx/three";
import type { Object3D, Scene } from "three";

export class AttachedEffect {
	private readonly view = new ThreeAdapter();
	private readonly points = new Attachments();
	private handle?: number;

	/** Presets are authored a few units across. `scale` sizes them for the host. */
	constructor(
		private readonly runtime: Runtime,
		scene: Scene,
		scale: number,
	) {
		this.view.object.scale.setScalar(scale);
		scene.add(this.view.object);
	}

	/** Follow a bone or any other node. Call again to move to another one. */
	follow(node: Object3D): void {
		this.points.bind("anchor", () => {
			node.updateWorldMatrix(true, false);
			return node.matrixWorld.elements;
		});
	}

	/** Replace the playing effect. */
	play(effect: Effect): void {
		if (this.handle !== undefined) this.runtime.destroyEffect(this.handle);
		const definition = this.runtime.compileEffect(effect);
		this.handle = this.runtime.spawnEffect(definition);
		this.runtime.releaseEffect(definition);
	}

	/** Where the followed node is now, in world space. */
	point(): Point {
		return this.points.resolve("anchor");
	}

	/**
	 * Sample the effect at `seconds` and place it on the followed node. Leave
	 * `seconds` out to hide the effect, as between two swings.
	 */
	draw(seconds?: number): Point {
		const point = this.point();
		this.view.object.visible = seconds !== undefined;
		if (seconds === undefined) return point;
		this.runtime.seek(seconds);
		this.view.update(this.runtime.getRenderPackets());
		this.view.object.position.set(...point);
		return point;
	}

	dispose(): void {
		this.view.dispose();
		this.runtime.disposeRuntime();
	}
}
