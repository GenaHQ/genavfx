import { type Attack, attacks } from "@genavfx/combat";
import * as T from "three";
import * as fx from "../../../packages/three/src/duel-spell-shaders";
import { fireball, pressure, streak } from "./combat-shaders";
import { comboLayers, motionLines } from "./combo-fx-layers";
import { preset } from "./effects";

export function comboEffects() {
	const root = new T.Group();
	const { layer, ribbon, uniforms: u } = comboLayers(root);
	const head = layer(fx.flare);
	const orb = layer(fireball);
	const seal = layer(fx.seal, fx.surface);
	const bolt = layer(streak, fx.streamVertex, new T.PlaneGeometry(2, 2, 64));
	const dash = layer(motionLines, fx.surface);
	const dodge = layer(motionLines, fx.surface);
	const guard = layer(fx.shield, fx.surface, new T.PlaneGeometry(2, 2, 24, 24));
	const face = guard.mesh.geometry.attributes.position;
	for (let i = 0; i < face.count; i++)
		face.setZ(i, -0.31 * (face.getX(i) ** 2 + face.getY(i) ** 2));
	for (const part of [guard, dodge])
		part.mesh.material.uniforms.tint = { value: new T.Color(0.18, 0.8, 1) };
	const sparks = layer(fx.spark, fx.sparkVertex, undefined, 60);
	const flash = layer(fx.flare);
	const shock = layer(fx.shock);
	const floor = layer(pressure, fx.surface);
	floor.mesh.rotation.x = -Math.PI / 2;
	const needle = new T.Mesh(
		new T.OctahedronGeometry(),
		new T.MeshPhongMaterial({
			color: 0xb6faff,
			emissive: 0x1767aa,
			flatShading: true,
		}),
	);
	root.add(needle);
	const point = new T.Vector3(),
		axis = new T.Vector3(1, 0, 0),
		direction = new T.Vector3();
	const smooth = T.MathUtils.smoothstep;
	function draw(
		attack: Attack,
		p: number,
		time: number,
		source: T.Vector3,
		target: T.Vector3,
		actor: T.Vector3,
		defender: T.Vector3,
		outcome: "hit" | "dodge" | "guard",
		samples: { base: T.Vector3; tip: T.Vector3 }[],
		counter: boolean,
	) {
		for (const child of root.children) child.visible = false;
		const kind = attacks.indexOf(attack);
		const ranged = kind >= 3;
		const sign = actor.x < defender.x ? 1 : -1;
		const power = smooth(p, 0.06, 0.41);
		const age = T.MathUtils.clamp((p - 0.68) / 0.32, 0, 1);
		const charge = power * (1 - smooth(p, 0.67, 0.78));
		u.kind.value = kind;
		u.clockTime.value = time;
		u.tint.value.set(preset(attack).color).convertLinearToSRGB();
		u.age.value = age;
		u.width.value = [0.27, 0.22, 0.36, 0.19, 0.32, 0.33][kind];
		u.size.value = counter ? 1.08 : 0.72;
		const rush = smooth(p, 0.13, 0.26) * (1 - smooth(p, 0.45, 0.57));
		dash.show(point.copy(actor).addScaledVector(axis, -sign * 0.85), 1, rush);
		dash.mesh.position.y += 0.64;
		dash.mesh.scale.set(1.34, 0.58, 1);
		if (outcome === "dodge") {
			const evade = smooth(p, 0.39, 0.49) * (1 - smooth(p, 0.57, 0.7));
			const back = smooth(p, 0.76, 0.85) * (1 - smooth(p, 0.91, 1));
			dodge.show(defender, 1, evade + back);
			dodge.mesh.position.y += 0.74;
			dodge.mesh.position.z += p < 0.76 ? 0.65 : -0.65;
			dodge.mesh.rotation.y = Math.PI / 2;
			dodge.mesh.scale.set(1.24, 0.66, 1);
		}
		if (outcome === "guard") {
			const block = smooth(p, 0.29, 0.53) * (1 - smooth(p, 0.79, 0.98));
			guard.mesh.rotation.y = (-sign * Math.PI) / 2;
			guard.show(
				target,
				1.15 * block,
				block * (0.57 + (p >= 0.68 ? 0.33 * Math.exp(-age * 8) : 0)),
			);
		}
		if (counter || ranged) {
			seal.mesh.rotation.y = sign * 1.09;
			seal.show(source, 0.53 * power, power * (1 - smooth(p, 0.42, 0.57)));
		}
		point.copy(source);
		if (ranged) {
			const v = T.MathUtils.clamp((p - 0.42) / 0.26, 0, 1);
			const bend = attack === "Solar Furnace" ? 1.14 : 0;
			u.bend.value = bend;
			u.source.value.copy(source);
			u.target.value.copy(target);
			u.endU.value = v;
			u.startU.value = Math.max(0, v - (kind === 4 ? 1 : 0.62));
			point.lerp(target, v);
			point.y += bend * Math.sin(Math.PI * v);
			bolt.show(source, 1, smooth(v, 0, 0.1) * (1 - smooth(age, 0, 0.33)));
			if (kind === 5) orb.show(point, 0.54 * power, charge);
			if (kind === 3 && p >= 0.42 && p < 0.68) {
				needle.visible = true;
				needle.position.copy(point);
				needle.scale.set(0.34, 0.081, 0.081);
				needle.quaternion.setFromUnitVectors(
					axis,
					direction.subVectors(target, source).normalize(),
				);
				needle.rotateX(time * 10);
			}
		} else ribbon(samples, smooth(p, 0.24, 0.46) * (1 - smooth(p, 0.68, 0.86)));
		head.show(point, 0.7 * power, charge * 0.84);
		if (p < 0.68 || outcome === "dodge") return;
		const ground = outcome === "hit" && (kind === 2 || kind === 5);
		if (outcome === "guard") u.tint.value.setRGB(0.24, 0.8, 1);
		if (ground) {
			floor.show(
				point.set(target.x, 0.025, target.z),
				0.21 + 2.36 * Math.sqrt(age),
				(1 - age) ** 1.5,
			);
		}
		const impact = counter ? 1.35 : 1;
		flash.show(target, 1.26 * impact, Math.exp(-age * 10) * (1 - age));
		shock.show(
			target,
			(0.19 + 1.16 * Math.sqrt(age)) * impact,
			0.71 * (1 - age) ** 2,
		);
		sparks.mesh.rotation.set(
			ground ? -Math.PI / 2 : 0,
			ground ? 0 : (-sign * Math.PI) / 2,
			0,
		);
		sparks.show(target, 1, (1 - age) * 0.92);
	}
	return { root, draw };
}
