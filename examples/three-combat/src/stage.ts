import * as T from "three";

export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
	const g = new T.Group();
	parent.add(g);
	g.position.set(x, y, z);
	return g;
}

export function solid(color: number, metalness = 0.28) {
	return new T.MeshStandardMaterial({
		color,
		metalness,
		roughness: 0.42,
		flatShading: true,
	});
}
export function lit(color: number) {
	return new T.MeshBasicMaterial({ color });
}
export function mesh(
	parent: T.Object3D,
	geometry: T.BufferGeometry,
	material: T.Material,
	x = 0,
	y = 0,
	z = 0,
) {
	const m = new T.Mesh(geometry, material);
	m.position.set(x, y, z);
	m.castShadow = m.receiveShadow = material instanceof T.MeshStandardMaterial;
	parent.add(m);
	return m;
}
export function box(
	parent: T.Object3D,
	mat: T.Material,
	w: number,
	h: number,
	d: number,
	x = 0,
	y = 0,
	z = 0,
) {
	return mesh(parent, new T.BoxGeometry(w, h, d), mat, x, y, z);
}
export function tube(
	parent: T.Object3D,
	mat: T.Material,
	top: number,
	bottom: number,
	h: number,
	y: number,
	n = 10,
) {
	return mesh(parent, new T.CylinderGeometry(top, bottom, h, n), mat, 0, y);
}
export function ring(
	parent: T.Object3D,
	color: number,
	r: number,
	width: number,
	y: number,
	x = 0,
	z = 0,
) {
	const m = mesh(
		parent,
		new T.RingGeometry(r - width, r, 128),
		lit(color),
		x,
		y,
		z,
	);
	m.rotation.x = -Math.PI / 2;
	return m;
}

// Radial repetitions stay one draw call per material.
function repeat(
	root: T.Group,
	mat: T.Material,
	count: number,
	r: number,
	y: number,
	w: number,
	h: number,
	d: number,
	offset = 0,
) {
	const instance = new T.InstancedMesh(new T.BoxGeometry(w, h, d), mat, count);
	for (let i = 0; i < count; i++) {
		const a = (i * Math.PI * 2) / count + offset;
		instance.setMatrixAt(
			i,
			new T.Matrix4()
				.makeRotationY(a)
				.setPosition(r * Math.sin(a), y, r * Math.cos(a)),
		);
	}
	root.add(instance);
}
export function stage(root: T.Group) {
	const key = new T.DirectionalLight(0xffefda, 2.5);
	key.position.set(-3, 7, 4);
	key.castShadow = true;
	key.shadow.mapSize.set(1024, 1024);
	Object.assign(key.shadow.camera, {
		left: -5,
		right: 5,
		top: 5,
		bottom: -5,
		near: 0.2,
		far: 22,
	});
	key.shadow.normalBias = 0.015;
	key.shadow.bias = -0.00025;
	const rim = new T.DirectionalLight(0x66cdff, 3.6);
	rim.position.set(2, 3, -5);
	root.add(key, rim, new T.HemisphereLight(0xd6eaff, 0x6c718a, 1.25));
	const deck = solid(0x172434),
		dark = solid(0x0c1320),
		edge = solid(0x303f55);
	const cyan = lit(0x4dabc6),
		slate = lit(0x38526c);
	tube(root, dark, 24, 24, 0.1, -0.28, 96);
	tube(root, edge, 4.9, 5.1, 0.16, -0.15, 96);
	tube(root, deck, 4.82, 4.82, 0.07, -0.035, 96);
	for (const radius of [1.28, 3.55, 4.1, 4.68])
		ring(root, 0x394f65, radius, 0.009, 0.003);
	ring(root, 0x68bbd1, 4.73, 0.019, 0.004);
	ring(root, 0x192434, 4.49, 0.27, 0.003);
	repeat(root, slate, 144, 4.38, 0.006, 0.018, 0.006, 0.098);
	repeat(root, cyan, 24, 4.38, 0.007, 0.039, 0.007, 0.22);
	repeat(root, slate, 8, 3.82, 0.004, 0.012, 0.005, 0.49, Math.PI / 8);
	repeat(root, slate, 4, 1.28, 0.005, 0.041, 0.007, 0.32);
	repeat(root, dark, 32, 5.38, -0.16, 0.98, 0.16, 0.62);
	repeat(root, cyan, 32, 5.38, -0.076, 0.46, 0.01, 0.025);
	// Recessed perimeter and lit rails behind the sparring platform.
	repeat(root, dark, 48, 8.3, 0.33, 1.08, 1.18, 0.85);
	repeat(root, edge, 48, 8.3, 0.95, 1.06, 0.08, 0.87);
	repeat(root, slate, 48, 7.86, 0.75, 0.97, 0.035, 0.02);
	repeat(root, dark, 20, 9.2, 2.35, 1.38, 5.2, 1.5, Math.PI / 20);
	repeat(root, deck, 20, 8.41, 2.55, 0.83, 4.5, 0.13, Math.PI / 20);
	repeat(root, cyan, 20, 8.33, 1.83, 0.042, 1.46, 0.02, Math.PI / 20);
	repeat(root, slate, 20, 8.33, 3.13, 0.042, 0.97, 0.02, Math.PI / 20);
	repeat(root, dark, 40, 13.7, 4, 2.15, 10, 0.8);
	for (const side of [-1, 1]) {
		const light = new T.PointLight(side < 0 ? 0x14bcff : 0xff6022, 5, 4);
		light.position.set(side * 2.2, 1, -1.3);
		root.add(light);
	}
	return key;
}
