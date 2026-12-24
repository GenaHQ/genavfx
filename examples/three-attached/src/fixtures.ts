// Plain shapes that stand in for the parts of a host: boxes, cylinders, balls and empty socket nodes.
import {
	BoxGeometry,
	type BufferGeometry,
	CylinderGeometry,
	Group,
	Mesh,
	MeshStandardMaterial,
	Object3D,
	SphereGeometry,
} from "three";

type Three = [number, number, number];

/** The shapes of one demo. `dispose` removes and frees all of them. */
export class Fixtures {
	readonly group = new Group();
	private readonly owned: { dispose(): void }[] = [];

	constructor(parent: Object3D) {
		parent.add(this.group);
	}
	private mesh(
		geometry: BufferGeometry,
		color: string,
		parent: Object3D,
		opacity: number,
	) {
		const material = new MeshStandardMaterial({
			color,
			roughness: 0.6,
			transparent: opacity < 1,
			opacity,
			depthWrite: opacity === 1,
		});
		this.owned.push(geometry, material);
		const mesh = new Mesh(geometry, material);
		parent.add(mesh);
		return mesh;
	}
	box(size: Three, color: string, parent: Object3D = this.group, opacity = 1) {
		return this.mesh(new BoxGeometry(...size), color, parent, opacity);
	}
	/** A cylinder along its +Y axis. */
	cylinder(
		radius: number,
		height: number,
		color: string,
		parent: Object3D = this.group,
	) {
		const geometry = new CylinderGeometry(radius, radius, height, 24);
		return this.mesh(geometry, color, parent, 1);
	}
	ball(radius: number, color: string, parent: Object3D = this.group) {
		return this.mesh(new SphereGeometry(radius, 24, 16), color, parent, 1);
	}
	/** An empty node whose +Y axis points out of the part it sits on. */
	socket(parent: Object3D, position: Three, rotation: Three = [0, 0, 0]) {
		const node = new Object3D();
		node.position.set(...position);
		node.rotation.set(...rotation);
		parent.add(node);
		return node;
	}
	dispose(): void {
		this.group.removeFromParent();
		for (const resource of this.owned) resource.dispose();
	}
}
