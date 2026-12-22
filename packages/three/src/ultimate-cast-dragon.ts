import * as T from "three";
import { cue, sceneSkill } from "./duel-script";
import { armor, joint, parts } from "./ultimate-cast-parts";

export function dragon() {
	const root = new T.Group(),
		chest = joint(root, 0.4, 1.33);
	const { shell, spike, place } = parts();
	const hide = armor(0x5c192b),
		plates = armor(0x321733),
		ridge = armor(0xc94724),
		ivory = armor(0xffcf86);
	const fire = new T.MeshBasicMaterial({ color: 0xff7824 });
	const membrane = armor(0xac2c29);
	membrane.side = T.DoubleSide;
	membrane.emissive.setHex(0x431010);
	shell(chest, hide, 0.21, 0, 0, 1.1, 0.68, 0.63);
	shell(chest, ridge, 0, -0.24, 0, 0.86, 0.5, 0.48);
	for (let i = 0; i < 4; i++) {
		shell(
			chest,
			plates,
			0.16 + i * 0.25,
			0.3,
			0,
			0.53 - 0.04 * i,
			0.43 - 0.04 * i,
			0.57 - 0.04 * i,
		);
		spike(
			chest,
			ridge,
			i * 0.27,
			0.8 - i * 0.04,
			0,
			0.16,
			0.33,
			0.12,
		).rotation.z = -0.58;
	}
	const neck = joint(chest, -0.46, 0.04);
	shell(neck, hide, -0.33, 0.29, 0, 0.42, 0.62, 0.43).rotation.z = 0.79;
	shell(neck, ridge, -0.48, 0.19, 0, 0.32, 0.53, 0.34).rotation.z = 0.79;
	const skull = joint(neck, -0.79, 0.62);
	shell(skull, plates, 0, 0, 0, 0.48, 0.4, 0.43);
	shell(skull, hide, -0.38, -0.08, 0, 0.48, 0.215, 0.31);
	const jaw = joint(skull, -0.11, -0.21);
	shell(jaw, hide, -0.29, -0.085, 0, 0.44, 0.11, 0.278);
	shell(jaw, fire, -0.34, -0.032, 0, 0.38, 0.08, 0.247);
	const tip = joint(skull, -0.87, -0.25);
	const wings: T.Group[] = [],
		legs: T.Group[] = [];
	// The wrist supports a fan of ribs. Recessed intermediate vertices scallop each web.
	const wrist = new T.Vector3(0.04, 1.87, 1.12);
	const ribs = [
		new T.Vector3(1.68, 2.35, 2.4),
		new T.Vector3(2.49, 1.4, 2.07),
		new T.Vector3(2.35, 0.56, 1.57),
		new T.Vector3(1.97, -0.11, 1.03),
		new T.Vector3(),
	];
	const web = new T.BufferGeometry(),
		points: T.Vector3[] = [];
	for (let i = 1; i < ribs.length; i++) {
		const mid = ribs[i]
			.clone()
			.lerp(ribs[i - 1], 0.5)
			.lerp(wrist, 0.24);
		points.push(wrist, ribs[i - 1], mid, wrist, mid, ribs[i]);
	}
	web.setFromPoints(points);
	web.computeVertexNormals();
	for (const sign of [-1, 1]) {
		const wing = joint(chest, 0.03, 0.24, sign * 0.37);
		wing.scale.z = sign;
		wings.push(wing);
		place(wing, web, membrane, 0, 0, 0);
		for (const end of ribs) {
			const center = wrist.clone().lerp(end, 0.5);
			const radius = end.length() ? 0.066 : 0.145;
			const bone = spike(
				wing,
				plates,
				center.x,
				center.y,
				center.z,
				radius,
				wrist.distanceTo(end) * 0.54,
				radius,
			);
			bone.quaternion.setFromUnitVectors(
				new T.Vector3(0, 1, 0),
				end.clone().sub(wrist).normalize(),
			);
		}
		spike(wing, ivory, -0.035, 2, 1.12, 0.091, 0.28, 0.093).rotation.z = 0.45;
		shell(
			skull,
			fire,
			-0.24,
			0.042,
			sign * 0.345,
			0.132,
			0.06,
			0.054,
		).rotation.z = 0.27;
		shell(
			skull,
			plates,
			-0.19,
			0.15,
			sign * 0.326,
			0.26,
			0.084,
			0.117,
		).rotation.z = 0.33;
		spike(skull, ivory, 0.39, 0.36, sign * 0.31, 0.14, 0.47, 0.15).rotation.set(
			sign * 0.32,
			0,
			-1,
		);
		spike(skull, ridge, 0.32, -0.05, sign * 0.4, 0.14, 0.41, 0.12).rotation.z =
			-1.9;
		for (const x of [-0.67, -0.49, -0.32])
			spike(
				skull,
				ivory,
				x,
				-0.24,
				sign * 0.205,
				0.053,
				0.116,
				0.045,
			).rotation.z = Math.PI;
		for (const x of [-0.41, 0.89]) {
			const leg = joint(root, 0.4 + x, 1.07, sign * 0.44);
			legs.push(leg);
			const bend = x < 0 ? 0.16 : -0.24;
			shell(leg, hide, bend / 2, -0.19, 0, 0.25, 0.47, 0.24).rotation.z =
				bend * 2;
			shell(leg, plates, bend * 0.5, -0.69, 0, 0.15, 0.369, 0.166).rotation.z =
				-2 * bend;
			shell(leg, hide, -0.114, -0.93, 0, 0.304, 0.14, 0.192);
			for (const z of [-0.08, 0.08])
				spike(leg, ivory, -0.361, -0.99, z, 0.069, 0.17, 0.056).rotation.z =
					1.86;
		}
	}
	const tail: T.Group[] = [];
	let base = joint(chest, 0.93, -0.06);
	for (let i = 0; i < 7; i++) {
		const radius = 0.34 - 0.04 * i;
		base = joint(base, i ? 0.365 : 0);
		shell(base, hide, 0.15, 0, 0, 0.353, radius, radius);
		spike(
			base,
			ridge,
			0.15,
			radius,
			0,
			radius * 0.51,
			radius * 0.91,
			radius * 0.4,
		).rotation.z = -0.7;
		tail.push(base);
	}
	function pose(
		time: number,
		cast: number,
		hit: number,
		guard: number,
		windup = 0,
		air = 0,
		stride = 0,
	) {
		const breath = Math.sin(time * 2.6),
			beat = Math.sin(time * 4.2);
		const { act, phase } = cue(3, time);
		const phoenix = sceneSkill(3, act) === 7;
		const sweep = phoenix
			? 0
			: windup - 0.83 * cast * T.MathUtils.smoothstep(phase, 0.42, 0.56);
		chest.rotation.y = 0.46 * sweep - 0.28 * hit;
		neck.rotation.y = 0.35 * sweep + 0.62 * hit;
		skull.rotation.y = -0.29 * sweep;
		chest.position.y = 1.33 + 0.055 * breath - 0.12 * guard + 0.09 * air * beat;
		chest.rotation.z =
			0.12 * cast -
			0.36 * hit -
			(phoenix ? 0.39 : 0.14) * windup +
			0.12 * guard;
		neck.rotation.z = 0.24 * cast - 0.29 * windup - 0.18 * hit + 0.23 * guard;
		skull.rotation.z =
			0.08 - chest.rotation.z - neck.rotation.z - 0.13 * windup;
		jaw.rotation.z = 0.09 + 0.44 * cast + 0.14 * windup + 0.044 * breath;
		fire.color.setRGB(1, 0.17 + 0.61 * cast, 0.018 + 0.21 * cast);
		membrane.emissiveIntensity = 0.7 + 1.3 * windup;
		for (const [i, wing] of wings.entries()) {
			wing.rotation.x =
				(i ? 1 : -1) *
				(0.1 + (0.135 + 0.31 * air) * beat + 0.21 * cast - 0.24 * guard);
			wing.rotation.z =
				-0.14 +
				0.11 * breath -
				0.42 * hit +
				0.32 * windup +
				(i ? 1 : -1) * 0.23 * sweep;
		}
		for (const [i, leg] of legs.entries()) {
			leg.rotation.z =
				0.48 * air +
				0.24 * stride * Math.sin(8 * time + (i === 1 || i === 2 ? Math.PI : 0));
		}
		for (const [i, part] of tail.entries()) {
			part.rotation.y = 0.23 * Math.sin(time * 2.1 - i * 0.6);
			part.rotation.z =
				(i === 0 ? -0.39 - chest.rotation.z : 0.113) +
				0.047 * Math.sin(time * 3 - i * 0.56);
		}
	}
	pose(0, 0, 0, 0);
	return { root, tip, pose };
}
