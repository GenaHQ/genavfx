import * as THREE from "three";
import type { DuelCostume } from "./duel-costume";

/**
 * Build a mage's hips, legs and coat tails under `stance`.
 * @param side Side passed to `createDuelMage`. Offsets the gait phase and mirrors the legs.
 * @returns The `hips` group for attaching the upper body and `move`, which poses the parts from the time in seconds
 * and the weights used by the mage's `pose`.
 */
export function createFootwork(
	stance: THREE.Group,
	side: 1 | -1,
	cloak: THREE.Material,
	mantle: THREE.Material,
	leather: THREE.Material,
	gold: THREE.Material,
	costume?: DuelCostume,
) {
	const hips = new THREE.Group();
	stance.add(hips);
	function band(
		parent: THREE.Group,
		material: THREE.Material,
		y: number,
		top: number,
		base: number,
		height: number,
	) {
		const mesh = new THREE.Mesh(
			new THREE.CylinderGeometry(top, base, height, 10),
			material,
		);
		parent.add(mesh);
		mesh.position.y = y;
		return mesh;
	}
	if (!costume) {
		band(hips, cloak, -0.085, 0.21, 0.28, 0.2);
		band(hips, gold, -0.17, 0.28, 0.283, 0.022);
	}
	const length = 0.46;
	function leg(sign: number) {
		const thigh = new THREE.Group();
		const shin = new THREE.Group();
		const foot = new THREE.Group();
		hips.add(thigh);
		thigh.position.x = sign * side * 0.128;
		thigh.add(shin);
		shin.position.y = -length;
		shin.add(foot);
		foot.position.y = -length;
		if (costume) costume.leg(thigh, shin, foot);
		else {
			band(thigh, cloak, -0.22, 0.136, 0.102, 0.49);
			band(thigh, mantle, -0.354, 0.118, 0.113, 0.08);
			band(shin, leather, -0.21, 0.112, 0.076, 0.49);
			band(shin, gold, -0.084, 0.118, 0.115, 0.032);
			const boot = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), leather);
			boot.scale.set(0.1, 0.085, 0.175);
			boot.position.z = 0.055;
			foot.add(boot);
		}

		return (cycle: number, stride: number, air: number) => {
			const swing = sign * Math.sin(cycle);
			const lift = Math.max(0, swing) ** 2 * Math.abs(stride);
			const groundZ = sign * (0.21 - 0.17 * Math.cos(cycle) * stride);
			const airZ = sign > 0 ? 0.16 : -0.49;
			const z = THREE.MathUtils.lerp(groundZ, airZ, air) - hips.position.z;
			const y =
				hips.position.y -
				0.085 -
				THREE.MathUtils.lerp(0.17 * lift, sign > 0 ? 0.36 : 0.16, air);
			// Solve both equal-length links from the ankle, keeping the sole flat through weight shifts.
			const bend = Math.acos(Math.min(1, Math.hypot(y, z) / (2 * length)));
			thigh.rotation.x = -Math.atan2(z, y) - bend;
			shin.rotation.x = 2 * bend;
			foot.rotation.x =
				-thigh.rotation.x - shin.rotation.x + air * (sign > 0 ? 0.32 : 0.93);
		};
	}
	const lead = leg(1);
	const rear = leg(-1);
	// Split coat tails pivot separately so the leading knee can clear the hem.
	const tails = costume
		? []
		: [-1, 1].map((sign) => {
				const tail = new THREE.Group();
				tail.position.set(sign * 0.11, 0, -0.15);
				hips.add(tail);
				band(tail, cloak, -0.39, 0.135, 0.215, 0.79).scale.z = 0.33;
				band(tail, mantle, -0.71, 0.204, 0.22, 0.09).scale.z = 0.35;
				band(tail, gold, -0.765, 0.221, 0.224, 0.026).scale.z = 0.35;
				return tail;
			});
	function move(
		time: number,
		cast: number,
		hit: number,
		guard: number,
		windup: number,
		air: number,
		stride: number,
	) {
		costume?.animate(time, stride, air, hit, windup);
		const cycle = time * 8 + side;
		const step = Math.abs(stride) * (1 - air);
		const brace = Math.max(windup, guard, hit);
		hips.position.y =
			0.94 -
			0.13 * brace -
			0.09 * cast -
			step * (0.07 + 0.04 * Math.cos(cycle * 2));
		hips.position.z = 0.17 * cast - 0.13 * windup - 0.11 * hit - 0.055 * guard;
		lead(cycle, stride, air);
		rear(cycle, stride, air);
		for (const [i, tail] of tails.entries()) {
			const flutter = Math.sin(time * 5 + i * 1.8);
			tail.rotation.x =
				0.35 +
				0.48 * cast +
				0.29 * brace +
				0.72 * air +
				0.26 * step +
				flutter * (0.05 + air * 0.13);
			tail.rotation.z =
				(i ? 1 : -1) * (0.15 + 0.18 * air + 0.08 * cast) + flutter * 0.05;
		}
	}
	return { hips, move };
}
