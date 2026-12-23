import * as THREE from "three";
import type { DuelCostume } from "./duel-costume";
import { createFootwork } from "./duel-mage-footwork";

/**
 * Build an articulated mage from primitive geometry. The caller disposes its geometries and materials.
 * @param color Accent color as a hex number.
 * @param side -1 for the mage on negative X, 1 for the one on positive X. Sets facing and the staff hand.
 * @returns The `root` group, the staff `tip` and `pose`. Pose takes the time in seconds, then cast, hit, guard, windup
 * and air weights from 0 to 1 and a signed stride from -1 to 1. It leaves the root transform unchanged.
 */
export function createDuelMage(
	color: number,
	side: 1 | -1,
	costume?: DuelCostume,
) {
	const root = new THREE.Group();
	const tint = new THREE.Color(color);
	function fabric(base: number, blend: number) {
		return new THREE.MeshStandardMaterial({
			color: new THREE.Color(base).lerp(tint, blend),
			flatShading: true,
			roughness: 0.78,
		});
	}
	const cloak = fabric(0x21213e, 0.12);
	const mantle = fabric(0x303256, 0.45);
	const leather = fabric(0x181322, 0);
	const gold = new THREE.MeshStandardMaterial({
		color: 0xffcd72,
		metalness: 0.36,
		roughness: 0.32,
		flatShading: true,
		emissive: 0x492510,
	});
	const shadow = new THREE.MeshBasicMaterial({ color: 0x0b0916 });
	const light = new THREE.MeshBasicMaterial({
		color: tint.clone().lerp(new THREE.Color(0xffffff), 0.36),
	});
	const jewel = new THREE.MeshStandardMaterial({
		color,
		emissive: color,
		flatShading: true,
	});

	function place<T extends THREE.Object3D>(
		parent: THREE.Object3D,
		part: T,
		x: number,
		y: number,
		z: number,
	) {
		parent.add(part);
		part.position.set(x, y, z);
		return part;
	}
	function joint(parent: THREE.Object3D, x: number, y: number, z: number) {
		return place(parent, new THREE.Group(), x, y, z);
	}
	function taper(
		parent: THREE.Object3D,
		material: THREE.Material,
		y: number,
		top: number,
		bottom: number,
		height: number,
	) {
		return place(
			parent,
			new THREE.Mesh(
				new THREE.CylinderGeometry(top, bottom, height, 12),
				material,
			),
			0,
			y,
			0,
		);
	}
	const sphere = new THREE.SphereGeometry(1, 12, 8);
	const crystal = new THREE.OctahedronGeometry();
	function detail(
		parent: THREE.Object3D,
		material: THREE.Material,
		x: number,
		y: number,
		z: number,
		diamond = false,
	) {
		return place(
			parent,
			new THREE.Mesh(diamond ? crystal : sphere, material),
			x,
			y,
			z,
		);
	}

	// Model faces local +Z. Leave the root transform free for scene placement.
	const stance = joint(root, 0, 0, 0);
	stance.rotation.y = -side * 1.08;
	const { hips, move } = createFootwork(
		stance,
		side,
		cloak,
		mantle,
		leather,
		gold,
		costume,
	);
	const sash = joint(hips, 0, 0, 0.21);
	const body = joint(hips, 0, 0, 0);
	const hood = joint(body, 0, 0.545, 0);
	if (costume) costume.torso(body, hood);
	else {
		detail(sash, gold, 0, -0.25, 0, true).scale.set(0.132, 0.34, 0.037);
		detail(sash, mantle, 0, -0.25, 0.014, true).scale.set(0.112, 0.31, 0.04);
		taper(body, cloak, 0.216, 0.265, 0.185, 0.46).scale.z = 0.78;
		taper(body, leather, 0.034, 0.213, 0.217, 0.12);
		taper(body, gold, 0.04, 0.22, 0.22, 0.022);
		detail(body, gold, 0, 0.034, 0.218, true).scale.set(0.087, 0.095, 0.044);
		taper(body, mantle, 0.476, 0.19, 0.365, 0.19).scale.z = 0.79;
		taper(body, gold, 0.389, 0.356, 0.376, 0.024).scale.z = 0.79;
		detail(body, gold, 0, 0.407, 0.265, true).scale.set(0.089, 0.128, 0.05);
		detail(body, light, 0, 0.407, 0.302, true).scale.set(0.045, 0.074, 0.025);

		detail(hood, cloak, 0, 0.21, -0.032).scale.set(0.26, 0.3, 0.27);
		taper(hood, mantle, 0.077, 0.232, 0.301, 0.171);
		detail(hood, gold, 0, 0.208, 0.144).scale.set(0.213, 0.235, 0.135);
		detail(hood, shadow, 0, 0.202, 0.164).scale.set(0.198, 0.22, 0.135);
		detail(hood, jewel, 0, 0.42, 0.217, true).scale.set(0.045, 0.078, 0.04);
		for (const sign of [-1, 1]) {
			const eye = detail(hood, light, sign * 0.073, 0.21, 0.288);
			eye.scale.set(0.041, 0.017, 0.014);
			eye.rotation.z = sign * 0.24;
		}
	}
	function arm(sign: number) {
		const shoulder = joint(body, sign * 0.277, 0.393, 0);
		const elbow = joint(shoulder, 0, -0.27, 0);
		const hand = joint(elbow, 0, -0.337, 0);
		if (costume) costume.arm(shoulder, elbow, hand);
		else {
			detail(shoulder, mantle, 0, 0, 0).scale.set(0.136, 0.126, 0.153);
			taper(shoulder, cloak, -0.143, 0.112, 0.087, 0.29);
			taper(elbow, mantle, -0.134, 0.091, 0.128, 0.284);
			taper(elbow, gold, -0.263, 0.13, 0.131, 0.029);
			detail(hand, leather, 0, 0, 0).scale.set(0.084, 0.093, 0.083);
		}
		return { shoulder, elbow, hand };
	}
	const wand = arm(side);
	const free = arm(-side);
	const staff = joint(wand.hand, 0, 0, 0);
	taper(staff, leather, -0.209, 0.032, 0.024, 1.554);
	for (const y of [-0.953, -0.13, 0.132, 0.53])
		taper(staff, gold, y, 0.04, 0.04, 0.065);
	taper(staff, gold, 0.61, 0.086, 0.034, 0.117);
	const tip = joint(staff, 0, 0.805, 0);
	const crown = place(
		tip,
		new THREE.Mesh(new THREE.TorusGeometry(0.156, 0.015, 6, 16), gold),
		0,
		0,
		0,
	);
	crown.rotation.y = side * 1.08;
	detail(crown, gold, 0, 0.16, 0, true).scale.set(0.041, 0.081, 0.04);
	const gem = detail(tip, jewel, 0, 0, 0, true);
	gem.scale.set(0.087, 0.127, 0.087);

	const aim = new THREE.Euler();
	const orientation = new THREE.Quaternion();
	function pose(
		time: number,
		cast: number,
		hit: number,
		guard: number,
		windup = 0,
		air = 0,
		stride = 0,
	) {
		move(time, cast, hit, guard, windup, air, stride);
		const breath = Math.sin(time * 2.4 + side) * 0.025;
		const sway = Math.sin(time * 8 + side) * stride * (1 - air);
		const drift = Math.sin(time * 3 + side) * air;
		sash.rotation.x =
			-0.36 -
			air * 0.58 -
			0.32 * cast -
			0.25 * windup -
			0.14 * Math.abs(sway) -
			0.11 * drift;
		sash.rotation.z = side * (0.12 * sway + 0.15 * drift - 0.22 * hit);
		// Load the rear hip, then drive the casting shoulder forward.
		body.rotation.set(
			0.085 +
				breath +
				0.32 * cast -
				0.19 * windup -
				0.48 * hit +
				0.12 * guard +
				0.12 * stride +
				0.06 * drift,
			side *
				(0.54 * windup - 0.44 * cast + 0.26 * guard - 0.21 * hit + 0.12 * sway),
			side * (0.12 * windup - 0.09 * cast - 0.14 * hit + 0.06 * drift),
			"YXZ",
		);
		hood.rotation.x = -body.rotation.x * 0.76 + 0.16 * windup - 0.18 * hit;
		hood.rotation.y = -side * 0.19 - body.rotation.y * 0.81;
		hood.rotation.z = -body.rotation.z * 0.52;
		free.shoulder.rotation.set(
			-0.32 -
				guard * 1.25 +
				cast * 0.92 +
				hit * 0.52 -
				windup * 0.86 +
				0.24 * sway,
			side * (0.31 * guard + 0.22 * windup),
			-side * (0.16 + 0.38 * air + 0.31 * cast + 0.43 * hit),
			"ZXY",
		);
		free.elbow.rotation.x = -0.79 - guard * 0.22 + 0.38 * cast - 0.48 * windup;
		wand.shoulder.rotation.set(
			-0.68 -
				cast * 1.17 +
				0.94 * windup +
				0.32 * hit -
				0.23 * guard -
				0.12 * sway,
			0,
			side * (0.12 + 0.63 * windup + 0.37 * hit + 0.12 * air),
			"ZXY",
		);
		wand.elbow.rotation.x =
			-1.21 + cast * 1.02 - guard * 0.41 - windup * 1.12 - hit * 0.37;
		// Cancel the local arm chain before aiming, preserving scene yaw and root motion.
		staff.quaternion
			.copy(body.quaternion)
			.multiply(wand.shoulder.quaternion)
			.multiply(wand.elbow.quaternion)
			.invert();
		aim.set(
			0.24 +
				cast * 1.22 -
				windup * 1.18 -
				guard * 0.28 -
				hit * 0.8 +
				breath +
				0.07 * drift,
			-side * (0.19 + 0.25 * cast),
			side * (guard * 0.64 - windup * 0.52 - hit * 0.38),
			"YXZ",
		);
		staff.quaternion.multiply(orientation.setFromEuler(aim));
		gem.rotation.y = time * 1.7;
		jewel.emissiveIntensity =
			1.2 + 3 * cast + 1.8 * windup + guard + breath * 6;
	}
	pose(0, 0, 0, 0);
	return { root, tip, pose };
}
