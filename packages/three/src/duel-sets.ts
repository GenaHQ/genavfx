import * as THREE from "three";
import { Masonry } from "./duel-set-geometry";
import { buildHall } from "./duel-set-hall";
import { buildMeadow } from "./duel-set-meadow";

/**
 * Build the scenery and lights of a duel. The caller disposes the geometries and materials.
 * @param meadow True for the sunset meadow, false for the moonlit hall.
 */
export function createDuelSet(meadow: boolean): THREE.Group {
	const group = new THREE.Group();
	const stone = new Masonry();
	const luminous = new Masonry();
	if (meadow) buildMeadow(group, stone, luminous);
	else buildHall(group, stone, luminous);
	group.add(stone.mesh(false), luminous.mesh(true));
	const key = new THREE.DirectionalLight(
		meadow ? 0xffbe79 : 0xabcaff,
		meadow ? 3.2 : 2.1,
	);
	key.position.set(-5, 7, -6);
	group.add(
		key,
		new THREE.HemisphereLight(
			meadow ? 0xffe2cc : 0xbbd8ff,
			meadow ? 0x826379 : 0x655276,
			meadow ? 1.65 : 1.15,
		),
	);
	return group;
}
