import * as T from "three";
import {
	reliefFragment,
	reliefVertex,
	surfaceFragment,
	surfaceVertex,
} from "./element-terrain-shaders";
import { type ElementHit, elementColors } from "./element-types";

const surface = {
	fire: 0,
	ice: 1,
	water: 2,
	lightning: 3,
	wind: 4,
	earth: 5,
	dark: 6,
	light: 7,
	hammer: 5,
	chain: 8,
	tornado: 4,
	shatter: 9,
	eclipse: 10,
	magma: 11,
	steam: 12,
};

export function elementTerrain(scene: T.Scene) {
	const contacts = [new T.Vector3(), new T.Vector3()];
	const floor = new T.PlaneGeometry(3.24, 3.24).rotateX(-Math.PI / 2);
	const blades = new T.ConeGeometry(0.019, 0.23, 3, 3, true).translate(
		0,
		0.115,
		0,
	);
	const stone = new T.IcosahedronGeometry(0.15);
	const patches = Array.from({ length: 6 }, (_, i) => {
		const uniforms = {
			age: { value: 0 },
			armed: { value: 0 },
			boundary: { value: new T.Color() },
			kind: { value: 0 },
			facing: { value: 1 },
			feet: { value: contacts },
		};
		const decal = new T.Mesh(
			floor,
			new T.ShaderMaterial({
				uniforms,
				transparent: true,
				depthWrite: false,
				vertexShader: surfaceVertex,
				fragmentShader: surfaceFragment,
			}),
		);
		// Respect chronological layering even when the camera passes behind a fighter.
		decal.renderOrder = i - 6;
		const material = new T.ShaderMaterial({
			uniforms,
			vertexShader: reliefVertex,
			fragmentShader: reliefFragment,
		});
		// Instance placement comes entirely from gl_InstanceID and the impact clock.
		const grass = new T.InstancedMesh(blades, material, 360);
		const rocks = new T.InstancedMesh(stone, material, 28);
		grass.frustumCulled = rocks.frustumCulled = false;
		const root = new T.Group();
		root.add(decal, grass, rocks);
		root.visible = false;
		scene.add(root);
		return { root, grass, rocks, uniforms };
	});
	return (
		hits: readonly ElementHit[],
		time: number,
		feet: readonly T.Vector3[],
	) => {
		for (let i = 0; i < contacts.length; i++) {
			if (feet[i]) contacts[i].copy(feet[i]);
			else contacts[i].set(0, 10, 0);
		}
		for (let i = 0; i < patches.length; i++) {
			const { root, grass, rocks, uniforms } = patches[i];
			const hit = hits[i];
			root.visible = !!hit && time >= hit.time && time - hit.time < 4.5;
			if (!root.visible) continue;
			const kind = surface[hit.reaction ?? hit.element];
			grass.visible = kind === surface.wind;
			rocks.visible =
				kind === surface.earth ||
				kind === surface.magma ||
				kind === surface.shatter ||
				kind === surface.ice;
			root.position.set(hit.point[0], 0.014, hit.point[2]);
			uniforms.kind.value = kind;
			uniforms.armed.value = hit.reaction ? 0 : 1;
			uniforms.boundary.value.set(
				elementColors[hit.element === "hammer" ? "earth" : hit.element],
			);
			uniforms.age.value = time - hit.time;
			uniforms.facing.value = hit.direction;
		}
	};
}
