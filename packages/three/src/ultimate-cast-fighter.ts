import * as T from "three";
import type { DuelCostume } from "./duel-costume";
import { createFootwork } from "./duel-mage-footwork";
import { cue, sceneSkill } from "./duel-script";
import { crushing } from "./ultimate-action";
import { armor, joint, parts } from "./ultimate-cast-parts";

// Blade pitch, lateral sweep, shoulder lift and forward lean at full draw.
const draw: Record<number, readonly [number, number, number, number]> = {
	0: [-0.21, 0.12, 1.11, -0.23],
	1: [1.33, -0.72, 0.12, 0.19],
	2: [0.44, 1.36, 0.56, -0.16],
	3: [1.78, -1.61, -0.29, 0.39],
	4: [-0.84, 0.69, 1.32, -0.17],
	5: [0.17, -0.42, 0.98, 0.07],
	6: [0.92, 1.71, 0.21, 0.12],
	7: [1.96, -0.34, -0.38, 0.47],
	14: [-0.62, 0.58, 1.29, -0.18],
	15: [0.23, -0.55, 1.18, -0.11],
	16: [1.52, 1.41, 0.13, 0.31],
	17: [-0.31, 0.16, 1.14, -0.21],
	18: [0.94, -1.22, 0.47, 0.09],
	19: [-0.12, 0.31, 1.34, -0.15],
	20: [-0.26, 0.09, 1.21, -0.24],
	21: [0.31, -0.72, 1.25, -0.14],
	22: [1.41, 1.18, 0.09, 0.34],
	23: [0.62, -1.42, 0.71, 0.05],
	24: [-0.42, 0.24, 1.27, -0.19],
	25: [0.04, 0.83, 1.02, 0.11],
	26: [1.12, -1.05, 0.33, 0.16],
	27: [0.52, 0.94, 0.88, -0.12],
	28: [-0.55, -0.31, 1.38, -0.26],
	29: [1.63, -1.27, -0.22, 0.42],
	30: [-0.18, 0.47, 1.31, -0.21],
	37: [1.21, 1.52, 0.18, 0.27],
	40: [0.36, -1.08, 1.06, 0.13],
};

export function fighter(index: number, side: 1 | -1, costume?: DuelCostume) {
	const samurai = index === 2,
		cyber = index === 5,
		ice = index === 6;
	const color = side < 0 ? 0x56dfff : 0xff481d;
	const root = new T.Group(),
		stance = joint(root);
	stance.rotation.y = -side * 1.24;
	const { shell, box, spike, taper, place } = parts();
	const textile = armor(side < 0 ? 0x123966 : 0x9f1924);
	const steel = armor(ice ? 0xbad6eb : 0x394162);
	const black = armor(0x151627);
	const trim = cyber
		? new T.MeshBasicMaterial({ color })
		: armor(ice ? 0xd2f5ff : 0xffb95b);
	const glow = new T.MeshBasicMaterial({ color });
	const { hips, move } = createFootwork(
		stance,
		side,
		black,
		textile,
		black,
		trim,
		costume,
	);
	const body = joint(hips);
	const head = joint(body, 0, 0.54);
	const scarf = joint(head, 0, 0.06, -0.175);
	if (costume) costume.torso(body, head);
	else {
		taper(body, black, 0.26, 0.28, 0.17, 0.52).scale.z = 0.78;
		for (let i = 0; i < 3; i++) {
			taper(
				body,
				i === 2 ? textile : steel,
				0.15 + i * 0.121,
				0.236 + i * 0.036,
				0.208 + i * 0.03,
				0.146,
			).scale.z = 0.8;
		}
		taper(body, trim, 0.06, 0.215, 0.22, 0.058);
		box(body, trim, 0, 0.35, 0.208, 0.157, 0.157, 0.065).rotation.z =
			Math.PI / 4;
		box(body, glow, 0, 0.35, 0.249, 0.092, 0.092, 0.026).rotation.z =
			Math.PI / 4;
		shell(head, steel, 0, 0.17, 0, 0.234, 0.254, 0.224);
		shell(head, black, 0, 0.16, 0.076, 0.226, 0.211, 0.192);
		shell(head, glow, 0, 0.197, 0.116, 0.229, cyber ? 0.055 : 0.032, 0.169);
		taper(head, textile, 0.037, 0.224, 0.291, 0.14);
		box(scarf, textile, 0, 0, -0.384, 0.054, 0.133, 0.78);
		box(scarf, trim, 0, 0, -0.71, 0.056, 0.136, 0.039);
		if (samurai) {
			taper(head, trim, 0.373, 0.048, 0.492, 0.22);
			taper(head, black, 0.352, 0.064, 0.51, 0.213);
			taper(head, textile, 0.3, 0.388, 0.411, 0.031);
		} else if (cyber) {
			for (const s of [-1, 1]) {
				box(head, steel, s * 0.217, 0.184, 0, 0.065, 0.178, 0.227);
				box(
					head,
					glow,
					s * 0.22,
					0.286,
					-0.087,
					0.024,
					0.217,
					0.032,
				).rotation.x = -0.38;
			}
		} else {
			box(head, trim, 0, 0.24, 0.256, 0.046, 0.276, 0.041);
			shell(head, textile, 0, 0.41, -0.104, 0.073, 0.155, 0.314).rotation.x =
				0.31;
			if (ice)
				for (const s of [-1, 1])
					spike(
						head,
						glow,
						s * 0.186,
						0.389,
						-0.091,
						0.071,
						0.26,
						0.092,
					).rotation.x = -0.48;
		}
	}
	function arm(s: number) {
		const upper = joint(body, s * 0.28, 0.407);
		const lower = joint(upper, 0, -0.282);
		const hand = joint(lower, 0, -0.339);
		if (costume) costume.arm(upper, lower, hand);
		else {
			shell(upper, steel, 0, 0, 0, 0.152, 0.149, 0.172);
			taper(upper, trim, -0.076, 0.157, 0.163, 0.028);
			taper(upper, black, -0.186, 0.11, 0.09, 0.23);
			taper(lower, textile, -0.141, 0.093, 0.12, 0.282);
			taper(lower, trim, -0.262, 0.121, 0.12, 0.045);
			shell(hand, black, 0, 0, 0, 0.099, 0.109, 0.094);
		}
		return { upper, lower, hand };
	}
	const swordArm = arm(side),
		free = arm(-side);
	const sword = joint(swordArm.hand);
	taper(sword, black, -0.068, 0.035, 0.038, 0.432);
	for (let i = 0; i < 5; i++)
		taper(sword, trim, -0.26 + 0.09 * i, 0.04, 0.04, 0.022);
	if (samurai) taper(sword, trim, 0.15, 0.118, 0.118, 0.037);
	else box(sword, trim, 0, 0.15, 0, 0.087, 0.065, 0.49);
	// Sweep both faces of the blade along the curved spine, finishing at the cast socket.
	const curve = samurai ? -0.125 : 0;
	const tip = joint(sword, 0, 1.29, curve);
	const width = samurai ? 0.036 : 0.062;
	const blade = new T.Shape();
	blade.moveTo(0.16, -width);
	blade.quadraticCurveTo(0.8, -width, 1.29, curve);
	blade.lineTo(1.14, curve + width);
	blade.quadraticCurveTo(0.8, width, 0.16, width);
	blade.closePath();
	const edge = place(
		sword,
		new T.ExtrudeGeometry(blade, { depth: 0.026, bevelEnabled: false }),
		cyber ? glow : new T.MeshBasicMaterial({ color: 0xeafaff }),
		-0.013,
		0,
		0,
	);
	edge.rotation.set(Math.PI / 2, 0, Math.PI / 2, "ZXY");
	if (!samurai)
		box(
			sword,
			cyber ? new T.MeshBasicMaterial({ color: 0xffffff }) : glow,
			0,
			0.62,
			0,
			0.033,
			0.905,
			0.022,
		);
	const aim = new T.Euler(),
		orientation = new T.Quaternion();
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
		const { act, phase } = cue(index, time);
		const skill = sceneSkill(index, act);
		const [pitch, sweep, lift, lean] = draw[skill];
		const crush = crushing.has(skill),
			pull = skill === 1 || skill === 23;
		const follow = cast * T.MathUtils.smoothstep(phase, 0.42, 0.548);
		const recoil = hit * (pull ? -0.82 : crush ? 0.19 : 1);
		const brace = guard * (crush ? 1.26 : 0.69);
		const breath = Math.sin(time * 2.66 + side) * 0.038;
		body.rotation.set(
			0.12 +
				breath +
				0.31 * cast -
				0.63 * recoil +
				lean * windup +
				0.22 * brace +
				(crush ? 0.31 : -0.27) * follow,
			side *
				((0.42 - 0.47 * sweep) * windup -
					0.41 * cast +
					0.39 * guard +
					0.48 * recoil +
					0.61 * sweep * follow),
			side * (0.31 * hit - 0.18 * windup + 0.11 * stride),
			"YXZ",
		);
		head.rotation.set(
			-body.rotation.x * 0.73,
			-side * 0.24 - body.rotation.y * 0.87,
			0,
		);
		scarf.rotation.set(
			-0.34 + breath * 3 + 0.29 * cast + 0.25 * air,
			side * (0.19 + 0.12 * Math.sin(4 * time)),
			0,
		);
		free.upper.rotation.set(
			-0.46 + 0.93 * cast - 0.84 * guard,
			0,
			-side * (0.19 + 0.34 * air + 0.67 * hit + 0.46 * follow + 0.36 * windup),
		);
		free.lower.rotation.x = -0.89 - 0.47 * guard + 0.33 * cast;
		const { upper, lower } = swordArm;
		upper.rotation.set(
			-0.77 -
				0.97 * cast -
				lift * windup -
				0.72 * brace +
				0.53 * recoil +
				(crush ? 0.71 : -0.49) * follow,
			0,
			side * (0.12 + 0.37 * windup + 0.65 * hit + 0.48 * follow),
			"ZXY",
		);
		lower.rotation.x = -1.12 + 0.88 * cast - 0.24 * guard - 0.39 * windup;
		sword.quaternion
			.copy(body.quaternion)
			.multiply(upper.quaternion)
			.multiply(lower.quaternion)
			.invert();
		aim.set(
			0.81 +
				0.85 * cast +
				(pitch - 0.81) * windup -
				0.69 * guard -
				0.73 * recoil +
				breath +
				(crush ? 0.34 : -0.61) * follow,
			-side * (0.35 + sweep * (windup - 0.88 * follow) - 0.46 * hit),
			side * (1.04 * brace - 0.26 * windup + 0.47 * hit),
			"YXZ",
		);
		sword.quaternion.multiply(orientation.setFromEuler(aim));
	}
	pose(0, 0, 0, 0);
	return { root, tip, pose };
}
