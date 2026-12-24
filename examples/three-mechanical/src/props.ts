// Plain demo meshes made of primitives. Every group is freed with `freeProps`.
import {
	BoxGeometry,
	type BufferGeometry,
	CatmullRomCurve3,
	CylinderGeometry,
	DoubleSide,
	Group,
	LatheGeometry,
	Mesh,
	MeshStandardMaterial,
	type Object3D,
	SphereGeometry,
	TorusGeometry,
	TubeGeometry,
	Vector2,
	Vector3,
} from "three";

export type Triple = [number, number, number];
interface Look {
	metalness?: number;
	opacity?: number;
	roughness?: number;
}

export function part(
	geometry: BufferGeometry,
	color: string,
	at: Triple = [0, 0, 0],
	look: Look = {},
) {
	const mesh = new Mesh(
		geometry,
		new MeshStandardMaterial({
			color,
			roughness: 0.45,
			side: DoubleSide,
			transparent: look.opacity !== undefined,
			depthWrite: look.opacity === undefined,
			...look,
		}),
	);
	mesh.position.set(...at);
	mesh.castShadow = look.opacity === undefined;
	mesh.receiveShadow = true;
	return mesh;
}
export const ball = (radius = 0.18, color = "#e8edf4") =>
	part(new SphereGeometry(radius, 32, 24), color);
export const plate = (color: string, width = 1.8) =>
	part(new BoxGeometry(width, 0.12, 0.8), color);
/** A coil from y = 0 to y = 1. Scale it to compress it. */
export function coil(radius = 0.28, turns = 6) {
	const points = Array.from({ length: turns * 16 + 1 }, (_, i) => {
		const angle = (i / 16) * Math.PI * 2;
		return new Vector3(
			Math.cos(angle) * radius,
			i / (turns * 16),
			Math.sin(angle) * radius,
		);
	});
	return part(
		new TubeGeometry(new CatmullRomCurve3(points), turns * 24, 0.035, 8),
		"#cdd6e0",
		[0, 0, 0],
		{ metalness: 0.6, roughness: 0.3 },
	);
}
export function bell() {
	const outline = [
		[0.4, -0.12],
		[0.36, -0.06],
		[0.26, 0.12],
		[0.22, 0.36],
		[0.16, 0.48],
		[0.02, 0.5],
	].map(([x, y]) => new Vector2(x, y));
	const body = part(new LatheGeometry(outline, 40), "#f0b83f", [0, 0, 0], {
		metalness: 0.15,
		roughness: 0.3,
	});
	const knob = part(new SphereGeometry(0.08, 20, 14), "#a87a22", [0, 0.54, 0]);
	const clapper = part(
		new SphereGeometry(0.09, 20, 14),
		"#7d5a1a",
		[0, -0.12, 0],
	);
	return new Group().add(body, knob, clapper);
}
/** A fan that blows along +X. Turn `blades` about X. */
export function fan(radius = 0.5) {
	const blades = new Group();
	for (let i = 0; i < 4; i++) {
		const blade = part(new BoxGeometry(0.03, radius * 0.8, 0.2), "#e8edf4", [
			0,
			radius * 0.46,
			0,
		]);
		blade.rotation.y = 0.5;
		const arm = new Group().add(blade);
		arm.rotation.x = (i * Math.PI) / 2;
		blades.add(arm);
	}
	const ring = part(new TorusGeometry(radius, 0.05, 12, 40), "#e07a4f");
	ring.rotation.y = Math.PI / 2;
	const hub = part(new SphereGeometry(0.09, 20, 14), "#33465f");
	return { group: new Group().add(ring, hub, blades), blades };
}
/** A horseshoe that opens toward +X. */
export function horseshoe() {
	const bow = part(new TorusGeometry(0.26, 0.09, 14, 28, Math.PI), "#d8483f");
	bow.rotation.z = Math.PI / 2;
	const tips = [-0.26, 0.26].map((y) =>
		part(
			new CylinderGeometry(0.09, 0.09, 0.16, 20).rotateZ(Math.PI / 2),
			"#e8edf4",
			[0.08, y, 0],
		),
	);
	return new Group().add(bow, ...tips);
}
export const mirror = () =>
	new Group().add(
		part(new BoxGeometry(0.9, 0.05, 0.5), "#d5ecf7", [0, 0, 0], {
			metalness: 0.7,
			roughness: 0.12,
		}),
		part(new BoxGeometry(0.96, 0.05, 0.56), "#33465f", [0, -0.05, 0]),
	);
/** Water with its surface at y = 0. */
export const tank = (width = 3, depth = 0.7) =>
	new Group().add(
		part(new BoxGeometry(width, depth, 1), "#36a9cc", [0, -depth / 2, 0], {
			opacity: 0.55,
			roughness: 0.15,
		}),
	);
/** Straight rods along a polyline. */
export function cable(points: readonly Triple[], color = "#1d2a3d") {
	const group = new Group();
	for (let i = 1; i < points.length; i++) {
		const from = new Vector3(...points[i - 1]);
		const to = new Vector3(...points[i]);
		const rod = part(
			new CylinderGeometry(0.035, 0.035, from.distanceTo(to), 10),
			color,
		);
		rod.position.lerpVectors(from, to, 0.5);
		rod.quaternion.setFromUnitVectors(
			new Vector3(0, 1, 0),
			to.sub(from).normalize(),
		);
		group.add(rod);
	}
	for (const point of points)
		group.add(part(new SphereGeometry(0.06, 14, 10), color, [...point]));
	return group;
}
export function freeProps(object: Object3D) {
	object.removeFromParent();
	object.traverse((child) => {
		if (!(child instanceof Mesh)) return;
		child.geometry.dispose();
		child.material.dispose();
	});
}
