import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { DuelCostumeFactory } from "./duel-costume";
import { createDuelMage } from "./duel-mage";
import { dragon } from "./ultimate-cast-dragon";
import { fighter } from "./ultimate-cast-fighter";
import { armor, parts } from "./ultimate-cast-parts";

// Bake one shield bearer into a single draw call for the supporting ranks.
function troops(scene: T.Scene) {
	const { box, taper, shell, spike } = parts();
	const model = new T.Group();
	const red = armor(0xb52b2c),
		steel = armor(0x49516b),
		brass = armor(0xf5b253),
		dark = armor(0x17142c);
	for (const s of [-1, 1]) {
		box(model, dark, 0.114 * s, 0.279, 0.04, 0.147, 0.558, 0.219);
		box(model, steel, 0.258 * s, 0.866, 0.054, 0.147, 0.441, 0.187);
	}
	taper(model, red, 0.725, 0.22, 0.298, 0.521);
	taper(model, steel, 0.957, 0.294, 0.201, 0.31);
	shell(model, steel, 0, 1.273, 0, 0.212, 0.244, 0.216);
	box(model, dark, 0, 1.284, 0.171, 0.303, 0.1, 0.087);
	box(model, red, 0, 1.488, -0.044, 0.078, 0.158, 0.319);
	box(model, brass, -0.206, 0.746, 0.256, 0.479, 0.677, 0.09);
	box(model, red, -0.206, 0.746, 0.28, 0.425, 0.617, 0.071);
	box(model, brass, -0.206, 0.746, 0.32, 0.132, 0.132, 0.037).rotation.z =
		Math.PI / 4;
	box(model, dark, 0.324, 1.117, 0.191, 0.042, 2.116, 0.042).rotation.x = 0.11;
	spike(model, brass, 0.324, 2.27, 0.318, 0.078, 0.192, 0.077).rotation.x =
		0.11;
	model.updateMatrixWorld();
	const components = model.children.map((child) => {
		const mesh = child as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
		const geometry = mesh.geometry.index
			? mesh.geometry.toNonIndexed()
			: mesh.geometry.clone();
		geometry.applyMatrix4(mesh.matrixWorld);
		geometry.deleteAttribute("uv");
		const count = geometry.getAttribute("position").count;
		const colors = new Float32Array(count * 3);
		for (let i = 0; i < count; i++) mesh.material.color.toArray(colors, 3 * i);
		geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
		return geometry;
	});
	const ranks = new T.InstancedMesh(
		mergeGeometries(components),
		new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }),
		48,
	);
	ranks.instanceMatrix.setUsage(T.DynamicDrawUsage);
	scene.add(ranks);
	const actor = new T.Object3D();
	return (time: number, hit: number) => {
		for (let i = 0; i < ranks.count; i++) {
			const row = Math.floor(i / 12),
				column = i % 12;
			const x = (column - 5.5) * 1.07 + 0.42 * (row % 2);
			const z = -2.7 - 1.24 * row + 0.16 * Math.sin(i * 5);
			const wave = T.MathUtils.smoothstep(hit, 0.09 * row, 0.69 + 0.1 * row);
			actor.position.set(x + 0.27 * wave, 0.35 * wave, z - 0.57 * wave);
			actor.rotation.set(
				0.13 + 0.061 * Math.sin(time * 3 + i) - wave * 0.75,
				Math.atan2(-3.2 - x, -z) + 0.1 * Math.sin(i),
				0.19 * wave * Math.cos(i),
				"YXZ",
			);
			actor.scale.setScalar(0.94 + 0.065 * Math.sin(i * 13));
			actor.updateMatrix();
			ranks.setMatrixAt(i, actor.matrix);
		}
		ranks.instanceMatrix.needsUpdate = true;
		ranks.computeBoundingSphere();
	};
}

type Actor = ReturnType<typeof createDuelMage>;

export function createCast(
	index: number,
	scene: T.Scene,
	costume?: DuelCostumeFactory,
): [Actor, Actor] {
	if (index === 4 || index < 2)
		return [
			createDuelMage(0x56dfff, -1, costume?.(index, -1)),
			createDuelMage(0xff681d, 1, costume?.(index, 1)),
		];
	const hero = fighter(index, -1, costume?.(index, -1));
	if (index === 3) return [hero, dragon()];
	const rival = fighter(index, 1, costume?.(index, 1));
	if (index === 7) {
		const react = troops(scene);
		const pose = rival.pose;
		rival.pose = (...weights) => {
			pose(...weights);
			react(weights[0], weights[2]);
		};
		rival.pose(0, 0, 0, 0);
	}
	return [hero, rival];
}
