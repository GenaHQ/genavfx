// Lights and a ground disc for the character preview.
import * as T from "three";

export function stage(scene: T.Scene) {
	scene.background = new T.Color(0x0a101c);
	const key = new T.DirectionalLight(0xffefda, 2.5);
	key.position.set(-3, 7, 4);
	key.castShadow = true;
	key.shadow.mapSize.set(1024, 1024);
	Object.assign(key.shadow.camera, {
		left: -2.5,
		right: 2.5,
		top: 2.5,
		bottom: -2.5,
		near: 0.2,
		far: 16,
	});
	key.shadow.normalBias = 0.015;
	const rim = new T.DirectionalLight(0x66cdff, 2.4);
	rim.position.set(2, 3, -5);
	const floor = new T.Mesh(
		new T.CircleGeometry(3.2, 96),
		new T.MeshStandardMaterial({ color: 0x172434, roughness: 0.8 }),
	);
	floor.rotation.x = -Math.PI / 2;
	floor.receiveShadow = true;
	const ring = new T.Mesh(
		new T.RingGeometry(1.19, 1.2, 128),
		new T.MeshBasicMaterial({ color: 0x4dabc6 }),
	);
	ring.rotation.x = -Math.PI / 2;
	ring.position.y = 0.003;
	scene.add(
		key,
		rim,
		new T.HemisphereLight(0xd6eaff, 0x6c718a, 1.25),
		floor,
		ring,
	);
	return () => {
		key.shadow.dispose();
		for (const mesh of [floor, ring]) {
			mesh.geometry.dispose();
			mesh.material.dispose();
		}
	};
}
