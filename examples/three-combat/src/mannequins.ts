import * as T from "three";
import { armor } from "../../../apps/studio/src/survival-hero-armor";
import { limbs } from "../../../apps/studio/src/survival-hero-limbs";
import type { Motion } from "./knight-motion";
import { box, group, lit, ring, solid, tube } from "./stage";

export function knight(parent: T.Group, hero: number) {
	const root = group(parent);
	const body = armor(root, hero);
	const { spine, head } = body;
	const solve = limbs(root, body, true);
	root.traverse((node) => {
		if (node instanceof T.Mesh) node.castShadow = node.receiveShadow = true;
	});
	function pose(m: Motion, time: number) {
		root.position.x = m.x;
		spine.position.y = m.height;
		spine.rotation.set(0, m.twist, -m.lean, "ZYX");
		head.quaternion.copy(spine.quaternion).invert();
		head.rotateY(0.24 * m.twist);
		head.rotateZ(-0.15 * m.lean);
		body.accents(time, m.rush, 0, 0, m.wind);
		solve(m, 0, 0, 0, 0, 1, 0);
	}
	return { root, pose };
}

export function dummy(parent: T.Group, z: number) {
	const base = group(parent, 2.2, 0, z);
	const bark = solid(0xad6547),
		oak = solid(0xffbc76),
		band = solid(0x382d38),
		target = lit(0xff6942);
	ring(base, 0xa55543, 0.692, 0.013, 0.006);
	tube(base, band, 0.37, 0.45, 0.124, 0.062);
	tube(base, bark, 0.31, 0.366, 0.056, 0.143);
	const pivot = group(base, 0, 0.17);
	const body = group(pivot);
	tube(body, bark, 0.113, 0.113, 1, 0.5);
	tube(body, oak, 0.266, 0.222, 0.762, 1.086, 12);
	for (const y of [0.74, 1.39]) tube(body, band, 0.274, 0.274, 0.09, y, 12);
	tube(body, band, 0.117, 0.117, 0.238, 1.49);
	tube(body, oak, 0.209, 0.188, 0.395, 1.782);
	tube(body, band, 0.215, 0.214, 0.113, 1.81);
	box(body, target, 0.045, 0.036, 0.196, -0.194, 1.811);
	box(body, bark, 0.182, 0.184, 1.44, 0, 1.28);
	for (const s of [-1, 1]) {
		box(body, band, 0.2, 0.203, 0.092, 0, 1.28, 0.62 * s);
		box(body, oak, 0.16, 0.16, 0.044, 0, 1.28, 0.721 * s);
	}
	const bull = group(body, -0.161, 1.03, 0.159);
	bull.rotation.z = Math.PI / 2;
	for (const [r, y, material] of [
		[0.302, 0.021, band],
		[0.256, 0.061, target],
		[0.224, 0.068, band],
		[0.162, 0.077, oak],
		[0.125, 0.082, band],
		[0.078, 0.09, target],
	] as const) {
		tube(bull, material, r, r, 0.041, y, 32);
	}
	body.rotation.y = 0.46;
	bull.rotation.x = 0.37;
	return { base, pivot, body };
}
