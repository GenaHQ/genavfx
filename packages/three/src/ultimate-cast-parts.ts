import * as T from "three";

export function joint(parent: T.Object3D, x = 0, y = 0, z = 0) {
	const pivot = new T.Group();
	parent.add(pivot);
	pivot.position.set(x, y, z);
	return pivot;
}

export function armor(color: number) {
	return new T.MeshStandardMaterial({
		color,
		flatShading: true,
		metalness: 0.24,
		roughness: 0.49,
	});
}

export function parts() {
	const shell = new T.IcosahedronGeometry(1, 1),
		spike = new T.ConeGeometry(1, 2, 6),
		cube = new T.BoxGeometry();
	function place(
		parent: T.Object3D,
		geometry: T.BufferGeometry,
		material: T.Material,
		x: number,
		y: number,
		z: number,
	) {
		const mesh = new T.Mesh(geometry, material);
		parent.add(mesh);
		mesh.position.set(x, y, z);
		return mesh;
	}
	function shape(geometry: T.BufferGeometry) {
		return (
			parent: T.Object3D,
			material: T.Material,
			x: number,
			y: number,
			z: number,
			w: number,
			h: number,
			d: number,
		) => {
			const mesh = place(parent, geometry, material, x, y, z);
			mesh.scale.set(w, h, d);
			return mesh;
		};
	}
	function taper(
		parent: T.Object3D,
		material: T.Material,
		y: number,
		top: number,
		bottom: number,
		height: number,
	) {
		return place(
			parent,
			new T.CylinderGeometry(top, bottom, height, 10),
			material,
			0,
			y,
			0,
		);
	}
	return {
		shell: shape(shell),
		spike: shape(spike),
		box: shape(cube),
		taper,
		place,
	};
}
