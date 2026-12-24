import type { Beat } from "@genavfx/combat";
import * as T from "three";
import * as fx from "../../../../packages/three/src/duel-spell-shaders";
import { comboLayers } from "./combo-fx-layers";

const ease = T.MathUtils.smoothstep;

// Share geometry with the rig, collecting equipped weapon parts lazily.
function echoes(scene: T.Scene, root: T.Group, color: number) {
	const group = new T.Group();
	scene.add(group);
	const material = new T.MeshBasicMaterial({
		color,
		transparent: true,
		depthWrite: false,
		blending: T.AdditiveBlending,
	});
	const parts = new Map<T.Mesh, T.InstancedMesh>();
	const fade = new T.Color();
	return {
		reset(power: number) {
			group.visible = power > 0.001;
			material.opacity = power * 0.26;
			for (const mesh of parts.values()) mesh.count = 0;
			return group.visible;
		},
		record(k: number) {
			root.updateMatrixWorld(true);
			root.traverseVisible((node) => {
				if (!(node instanceof T.Mesh)) return;
				let mesh = parts.get(node);
				if (!mesh) {
					mesh = new T.InstancedMesh(node.geometry, material, 3);
					mesh.count = 0;
					mesh.frustumCulled = false;
					parts.set(node, mesh);
					group.add(mesh);
				}
				mesh.setMatrixAt(mesh.count, node.matrixWorld);
				mesh.setColorAt(mesh.count++, fade.setScalar(1 - k * 0.39));
				mesh.instanceMatrix.needsUpdate = true;
				if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
			});
		},
	};
}

function fragments(scene: T.Scene) {
	const shards = new T.InstancedMesh(
		new T.OctahedronGeometry(),
		new T.MeshPhongMaterial({
			color: 0xb9fcff,
			emissive: 0x1379ce,
			flatShading: true,
			transparent: true,
			depthWrite: false,
		}),
		32,
	);
	shards.frustumCulled = false;
	scene.add(shards);
	const part = new T.Object3D();
	return (target: T.Vector3, age: number, active: boolean) => {
		shards.visible = active;
		if (!active) return;
		shards.position.copy(target);
		shards.material.opacity = 1 - ease(age, 0.43, 1);
		for (let i = 0; i < shards.count; i++) {
			const a = i * 2.4;
			const radius = 0.21 + 0.65 * ((i % 7) / 7) + age * (1 + 0.42 * (i % 4));
			part.position.set(
				Math.sin(i * 8) * age * 1.7,
				Math.sin(a) * radius + 0.48 * age - age * age,
				Math.cos(a) * radius,
			);
			part.scale.set(0.035, 0.09 + 0.034 * (i % 5), 0.05 + 0.037 * (i % 3));
			part.rotation.set(a + age * 7, i + age * 4, age * 9);
			part.updateMatrix();
			shards.setMatrixAt(i, part.matrix);
		}
		shards.instanceMatrix.needsUpdate = true;
	};
}

const cross = `
 vec2 d=abs(vec2(p.x+p.y,p.x-p.y)*.707);
 float ray=max(0.,1.-max(d.x,d.y));
 float x=min(d.x,d.y);
 float core=stroke(x,.023*ray)*ray;
 emitLight(core+exp(-x*21.)*ray,core);
`;

export function duelAccents(scene: T.Scene, roots: T.Group[]) {
	const ghosts = roots.map((root, i) =>
		echoes(scene, root, i ? 0xff5726 : 0x32cbff),
	);
	const scatter = fragments(scene);
	const group = new T.Group();
	const light = new T.PointLight(0xff8234, 0, 6);
	scene.add(group, light);
	const { layer, uniforms: u } = comboLayers(group);
	const crest = layer(fx.seal);
	const blades = layer(cross);
	const rings = [layer(fx.shock, fx.surface), layer(fx.shock, fx.surface)];
	for (const ring of rings) ring.mesh.rotation.x = -Math.PI / 2;
	const gates = [layer(fx.seal, fx.surface), layer(fx.seal, fx.surface)];
	const point = new T.Vector3();
	return (
		beat: Beat,
		p: number,
		restore: () => void,
		sample: (phase: number) => void,
	) => {
		const { action, outcome, attacker } = beat;
		const blink = action === "teleport";
		const window = (a: number, b: number, c: number, d: number) =>
			ease(p, a, b) * (1 - ease(p, c, d));
		const dash = blink
			? window(0.16, 0.26, 0.34, 0.53)
			: window(0.14, 0.29, 0.52, 0.67);
		const dodge = window(0.39, 0.52, 0.68, 0.79) + window(0.76, 0.87, 0.9, 1);
		const actor = ghosts[attacker].reset(
			beat.afterimage !== false && (beat.dash || blink) ? dash : 0,
		);
		const rival = ghosts[1 - attacker].reset(
			beat.afterimage === false
				? 0
				: beat.opposingUltimate && beat.dash
					? dash
					: outcome === "dodge"
						? dodge
						: 0,
		);
		if (actor || rival) {
			for (let i = 0; i < 3; i++) {
				sample(Math.max(0, p - (i + 1) * (blink ? 0.085 : 0.063)));
				if (actor) ghosts[attacker].record(i);
				if (rival) ghosts[1 - attacker].record(i);
			}
			restore();
		}
		for (const child of group.children) child.visible = false;
		const age = Math.max(0, (p - 0.68) / 0.32);
		const impact = p >= 0.68 ? (1 - age) ** 2 : 0;
		u.age.value = age;
		u.clockTime.value = p * beat.duration;
		u.tint.value.setRGB(0.23, 0.84, 1);
		point.fromArray(beat.target);
		scatter(point, age, outcome === "break" && impact > 0);
		light.position.copy(point);
		light.position.z += 0.85;
		light.intensity =
			action === "finisher"
				? window(0.26, 0.63, 0.68, 0.97) * 5 + impact * 36
				: 0;
		if (blink) {
			for (const [i, gate] of gates.entries()) {
				point.set((i ? beat.to : beat.from)[attacker], 1, 0);
				const power = i
					? window(0.26, 0.32, 0.37, 0.58)
					: window(0.09, 0.22, 0.27, 0.47);
				gate.show(point, 1, power);
				gate.mesh.scale.set(0.61 * power, 1.25, 1);
				gate.mesh.rotation.y = i ? -0.77 : 0.77;
			}
		}
		point.fromArray(beat.target);
		if (
			outcome === "hit" &&
			(action === "launch" || action === "air" || action === "slam")
		) {
			for (const [i, ring] of rings.entries()) {
				const t = Math.max(0, age - i * 0.14);
				if (action === "slam") point.y = 0.04 + i * 0.035;
				else
					point.y =
						beat.target[1] + t * (action === "launch" ? 1.65 : 0.59) - i * 0.24;
				ring.show(
					point,
					0.34 + Math.sqrt(t) * (action === "slam" ? 3 : 1.32),
					impact * ease(t, 0, 0.09),
				);
			}
		}
		point.fromArray(beat.target);
		if (outcome === "parry") {
			u.tint.value.setRGB(1, 0.76, 0.15);
			crest.show(
				point,
				0.48 + Math.sqrt(age) * 1.13,
				window(0.58, 0.675, 0.74, 0.95),
			);
		} else if (outcome === "clash" || action === "finisher") {
			u.tint.value.setRGB(1, 0.38, 0.08);
			blades.show(
				point,
				(action === "finisher" ? 3.6 : 2.14) * (0.77 + age),
				impact * 1.48,
			);
		}
	};
}
