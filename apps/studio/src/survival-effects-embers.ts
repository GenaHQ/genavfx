import * as T from "three";
import { hash, step } from "../../../packages/three/src/ultimate-palette";

// Sparks gather at the tip, then scatter from the contact point.
// Evaluating at the current attack phase keeps them fixed during upgrades.
export function embers(rig: T.Scene) {
	const paint = new T.MeshBasicMaterial({
		transparent: true,
		depthWrite: false,
		blending: T.AdditiveBlending,
	});
	const mesh = new T.InstancedMesh(new T.OctahedronGeometry(1), paint, 116);
	mesh.frustumCulled = false;
	rig.add(mesh);
	const node = new T.Object3D(),
		white = new T.Color(0xffffff),
		axis = new T.Vector3(),
		up = new T.Vector3(0, 1, 0);
	for (let i = 0; i < 116; i++)
		mesh.setColorAt(
			i,
			white.clone().multiplyScalar(0.48 + 0.52 * hash(i + 87)),
		);
	return (
		phase: number,
		source: T.Vector3,
		target: T.Vector3,
		color: number,
		ultimate: boolean,
	) => {
		const power = ultimate ? 1.48 : 0.87;
		mesh.count = ultimate ? 116 : 55;
		paint.color.setHex(color).lerp(white, 0.18);
		const flight = step(phase, 0.42, 0.68),
			t = Math.max(0, (phase - 0.68) / 0.32);
		for (let i = 0; i < mesh.count; i++) {
			const a = i * 2.39996,
				v = hash(i + 13),
				w = hash(i + 3);
			let size: number;
			if (phase < 0.68) {
				const life = (v + phase * 2.9) % 1,
					sweep = 2.6 * life + a;
				const x = Math.cos(sweep),
					z = Math.sin(sweep);
				axis.set(x, w - 0.48, z);
				node.position
					.lerpVectors(source, target, flight)
					.addScaledVector(axis, (1 - life) * (0.94 - 0.58 * flight));
				axis.set(-z - x, 0.66 - w, x - z);
				size = 0.022 * Math.sin(life * Math.PI) * step(phase, 0.02, 0.26);
			} else {
				const r = (0.4 + v * 2.65) * power,
					rise = (0.37 + w * 1.78) * power;
				axis.set(Math.cos(a), 0, Math.sin(a));
				node.position.copy(target).addScaledVector(axis, r * t * (2 - t));
				node.position.y = Math.max(
					0.075,
					target.y + rise * 3.6 * t * (1 - t) - t * t * 0.65,
				);
				axis.multiplyScalar(r * 2 * (1 - t));
				axis.y = rise * 3.6 * (1 - 2 * t) - 1.3 * t;
				size = 0.044 * power * (1 - step(t, 0.39, 1));
			}
			node.quaternion.setFromUnitVectors(up, axis.normalize());
			node.scale.set(size, size * (1 + v * 4), size);
			node.updateMatrix();
			mesh.setMatrixAt(i, node.matrix);
		}
		mesh.instanceMatrix.needsUpdate = true;
	};
}
