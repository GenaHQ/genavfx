// Generic shapes for the showcase: an open box room, a ball, pickups, a crate and a portal frame.
import {
	BoxGeometry,
	Group,
	Mesh,
	MeshStandardMaterial,
	type Object3D,
	OctahedronGeometry,
	SphereGeometry,
	TorusGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/** Half of the inner width and height. */
export const half = 1.9;
export const ballRadius = 0.26;
/** Portal position on the back wall, in the frame of the room. */
export const portalAt = [0.85, -0.55, -0.86] as const;

export function createRoom() {
	const solid = (color: string, roughness = 0.65) =>
		new MeshStandardMaterial({ color, roughness });
	const wall = solid("#e9b87c");
	const group = new Group();
	const add = <T extends Object3D>(object: T, parent: Object3D = group) => {
		object.traverse((child) => {
			child.castShadow = child.receiveShadow = true;
		});
		parent.add(object);
		return object;
	};
	for (const side of [0, 1, 2, 3]) {
		const slab = new Mesh(
			new RoundedBoxGeometry(2 * half + 0.6, 0.3, 2, 3, 0.1),
			wall,
		);
		const angle = (side * Math.PI) / 2;
		const reach = half + 0.15;
		slab.position.set(Math.sin(angle) * reach, -Math.cos(angle) * reach, 0);
		slab.rotation.z = angle;
		add(slab);
	}
	const back = new Mesh(
		new BoxGeometry(2 * half, 2 * half, 0.1),
		solid("#5f86a8", 0.9),
	);
	back.position.z = -0.95;
	add(back).castShadow = false;
	const portal = new Mesh(
		new TorusGeometry(0.5, 0.07, 12, 40),
		solid("#79dbac", 0.4),
	);
	portal.position.fromArray(portalAt);
	add(portal);

	const gemMaterial = solid("#ffc02e", 0.3);
	/** Pickups wait in the middle of the floor of the first, third and fourth turn. */
	const gems = [1, 3, 4].map((turn) => {
		const gem = new Mesh(new OctahedronGeometry(0.2), gemMaterial);
		const angle = (turn * Math.PI) / 2;
		gem.position.set(
			Math.sin(angle) * (half - 0.34),
			-Math.cos(angle) * (half - 0.34),
			0,
		);
		gem.rotation.z = angle;
		return add(gem);
	});
	const crate = new Mesh(
		new RoundedBoxGeometry(0.62, 0.62, 0.62, 2, 0.08),
		solid("#b5713f"),
	);
	// The second turn makes the top the floor.
	crate.position.set(0.15, half - 0.31, 0);
	add(crate);
	const ball = add(
		new Mesh(new SphereGeometry(ballRadius, 32, 20), solid("#ff786b", 0.35)),
		new Group(),
	);
	return {
		group,
		ball,
		gems,
		crate,
		dispose() {
			for (const root of [group, ball])
				root.traverse((child) => {
					if (!(child instanceof Mesh)) return;
					child.geometry.dispose();
					child.material.dispose();
				});
		},
	};
}
