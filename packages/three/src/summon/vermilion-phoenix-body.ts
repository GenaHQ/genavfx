import { Color, Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { beastEye } from "./beast-eye";
import { rig } from "./figure";
import { fang } from "./imperial-dragon-head";
import { pair, Sculpt } from "./sculpt";
import {
	type Binding,
	lock,
	plume,
	type Ring,
	ramp,
	sampleRings,
	surface,
} from "./sculpt-brush";
import { phoenixWings, wing } from "./vermilion-phoenix-wing";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
const left = ([x, y, z]: readonly [number, number, number]) =>
	[x, y, -z] as const;

/** The bird flies along +X with its wings spread along Z. */
export const phoenixRig = () =>
	rig({
		chest: { at: [0, 0, 0] },
		neck: { parent: "chest", at: [0.4, 0.12, 0] },
		throat: { parent: "neck", at: [0.66, 0.42, 0] },
		head: { parent: "throat", at: [0.78, 0.8, 0] },
		beak: { parent: "head", at: [0.9, 0.86, 0] },
		shoulderR: { parent: "chest", at: wing.shoulder },
		elbowR: { parent: "shoulderR", at: wing.elbow },
		wristR: { parent: "elbowR", at: wing.wrist },
		shoulderL: { parent: "chest", at: left(wing.shoulder) },
		elbowL: { parent: "shoulderL", at: left(wing.elbow) },
		wristL: { parent: "elbowL", at: left(wing.wrist) },
		rump: { parent: "chest", at: [-0.55, 0.02, 0] },
		tail1: { parent: "rump", at: [-1.35, 0.04, 0] },
		tail2: { parent: "tail1", at: [-2.25, 0.04, 0] },
		tail3: { parent: "tail2", at: [-3.2, 0.04, 0] },
		tail4: { parent: "tail3", at: [-4.2, 0.04, 0] },
		legs: { parent: "chest", at: [-0.12, -0.24, 0] },
	});
type Rig = ReturnType<typeof phoenixRig>;

const breast = ramp(0xff9a26, 0xcf2f0c, 0x8f0c10, 0x4d0410);
const hackle = ramp(0x7a0a0e, 0xd8330c, 0xff9a1e, 0xffd35a);
const trunk: readonly Ring[] = [
	[-0.78, 0.03, 0, 0.09, 0.12],
	[-0.5, 0.0, 0, 0.21, 0.2],
	[-0.12, -0.02, 0, 0.31, 0.27],
	[0.22, 0.0, 0, 0.3, 0.26],
	[0.46, 0.13, 0, 0.2, 0.18],
	[0.62, 0.36, 0, 0.135, 0.125],
	[0.7, 0.6, 0, 0.115, 0.105],
	[0.79, 0.82, 0, 0.13, 0.12],
];

function trunkBone(index: Rig["index"], x: number, y: number): Binding {
	const { chest, neck, throat, head } = index;
	const blend = (a: number, b: number, u: number): Binding => [
		a,
		b,
		Math.max(0, Math.min(1, u)),
	];
	if (y > 0.62) return blend(throat, head, (y - 0.62) / 0.18);
	if (y > 0.26 && x > 0.4) return blend(neck, throat, (y - 0.26) / 0.3);
	return blend(chest, neck, (x - 0.22) / 0.26);
}

function plumage(s: Sculpt, index: Rig["index"]) {
	const at = (u: number) => sampleRings(trunk, u);
	s.limb(
		trunk,
		{
			color: (_, a) => breast(0.3 + 0.7 * Math.abs(2 * a - 1)),
			pattern: surface.scales,
			cells: [20, 16],
			glow: 0.1,
			bone: (u) => {
				const [x, y] = at(u);
				return trunkBone(index, x, y);
			},
		},
		{ rows: 40, sides: 24 },
	);
	// Small feathers overlap from the head to the tail.
	const rings = 34;
	for (let i = 0; i < rings; i++) {
		const u = 0.03 + (i / rings) * 0.93;
		const [x, y, z, height, width] = at(u);
		const [a, b] = [at(Math.min(1, u + 0.02)), at(Math.max(0, u - 0.02))];
		const back = v(b[0] - a[0], b[1] - a[1], 0).normalize();
		const up = v(-back.y, back.x, 0).multiplyScalar(back.x > 0 ? 1 : -1);
		const neck = Math.max(0, (u - 0.5) / 0.5);
		const count = Math.round(9 + 34 * width);
		for (let j = 0; j < count; j++) {
			const h = hash(i * 31 + j);
			const angle = ((j + 0.5 * (i % 2)) / count) * Math.PI * 2;
			const [c, d] = [Math.cos(angle), Math.sin(angle)];
			const out = up
				.clone()
				.multiplyScalar(c)
				.add(v(0, 0, d));
			s.leaf(
				{
					base: v(x, y, z)
						.addScaledVector(up, c * height * 0.96)
						.add(v(0, 0, d * width * 0.96)),
					along: back.clone().addScaledVector(out, 0.22 + 0.16 * neck),
					face: out,
					length: 0.17 + 0.07 * h + 0.07 * neck,
					width: 0.052 - 0.014 * neck,
					bend: -0.12,
					fold: 0.3,
					outline: neck > 0.35 ? lock : plume,
					rows: 5,
				},
				{
					color: (w) =>
						neck > 0.1
							? hackle(0.12 + 0.88 * w)
							: breast((c > 0 ? 0.72 : 0.28) - 0.3 * w + 0.12 * h),
					pattern: surface.feather,
					cells: [2, 1],
					glow: (w) => 0.08 + (0.2 + 0.35 * neck) * w * w,
					sway: (w) => 0.012 * w,
					bone: trunkBone(index, x, y),
					seed: h,
				},
			);
		}
	}
}

function face(s: Sculpt, index: Rig["index"]) {
	const gold = ramp(0xb56a0a, 0xffc53d, 0xfff0b8);
	s.bound(index.head, () => {
		s.blob(
			v(0.84, 0.93, 0),
			v(0.18, 0.125, 0.105),
			{
				color: (u) => hackle(0.2 + 0.4 * u),
				pattern: surface.scales,
				cells: [15, 22],
				glow: 0.12,
			},
			14,
			18,
		);
		s.limb(
			[
				[0.93, 0.945, 0, 0.066, 0.056],
				[1.02, 0.952, 0, 0.048, 0.037],
				[1.1, 0.932, 0, 0.031, 0.021],
				[1.155, 0.882, 0, 0.004, 0.004],
			],
			{ color: gold, pattern: surface.horn, gloss: 0.9, glow: 0.15 },
			{ rows: 16, sides: 12, caps: [0, 0.05] },
		);
		pair(s, () => {
			beastEye(s, {
				at: v(0.912, 0.965, 0.078),
				look: v(0.42, 0.06, 0.9),
				up: v(-0.05, 1, 0),
				radius: 0.034,
				color: 0xffb21c,
				lid: { color: 0xffb52e, gloss: 0.5, glow: 0.1 },
				upper: 0.4,
				lower: 0.26,
			});
			// Small feathers sweep back from the beak over the crown and the cheek.
			for (let i = 0; i < 54; i++) {
				const row = Math.floor(i / 9),
					h = hash(i + 200);
				const a = ((i % 9) + 0.5 * (row % 2) + 0.25) / 9.4;
				const turn = 0.12 + a * 2.5;
				const x = 0.985 - row * 0.042;
				const r = Math.sqrt(Math.max(0.05, 1 - ((x - 0.84) / 0.185) ** 2));
				const [c, d] = [Math.cos(turn), Math.sin(turn)];
				// Nothing covers the eye.
				if (
					Math.hypot(x - 0.915, 0.93 + 0.125 * r * c - 0.965) < 0.05 &&
					d > 0.5
				)
					continue;
				s.leaf(
					{
						base: v(x, 0.93 + 0.121 * r * c, 0.102 * r * d),
						along: v(-1, 0.3 * c, 0.3 * d),
						face: v(0.25, c, d),
						length: 0.075 + 0.03 * h + 0.008 * row,
						width: 0.017,
						bend: 0.06,
						outline: plume,
						rows: 5,
					},
					{
						color: (u) => hackle(0.05 + 0.1 * row + 0.45 * u),
						pattern: surface.feather,
						glow: (u) => 0.05 + 0.25 * u * u,
						seed: h,
					},
				);
			}
			// A flick of gold behind the eye and a wattle below the beak.
			for (let i = 0; i < 5; i++)
				s.leaf(
					{
						base: v(0.87 - 0.02 * i, 0.985 - 0.028 * i, 0.1),
						along: v(-1, 0.42 - 0.24 * i, 0.32),
						face: v(0.1, 0.2, 1),
						length: 0.3 - 0.025 * i,
						width: 0.022,
						bend: 0.15,
						curl: 0.2,
						rows: 7,
					},
					{ color: gold, glow: (u) => 0.3 + 0.6 * u, seed: i / 5 },
				);
			s.limb(
				[
					[0.95, 0.87, 0.034, 0.016, 0.01],
					[0.945, 0.81, 0.044, 0.027, 0.013],
					[0.93, 0.75, 0.042, 0.018, 0.01],
					[0.925, 0.71, 0.038, 0.003, 0.003],
				],
				{ color: 0xff3a22, pattern: surface.flesh, gloss: 0.8, glow: 0.3 },
				{ rows: 10, sides: 8 },
			);
		});
		// Crest: curled plumes that end in glowing beads.
		for (let i = 0; i < 7; i++) {
			const side = (i - 3) / 3;
			const long = 0.62 - 0.12 * Math.abs(side) + 0.05 * (i % 2);
			const curve: Ring[] = [0, 0.3, 0.6, 0.85, 1].map((u) => [
				0.82 - long * (0.16 * u + 0.84 * u * u) * 0.95,
				1.05 + long * Math.sin(u * 2.35) * 0.72,
				side * (0.04 + 0.2 * u),
				0.009 - 0.005 * u,
			]);
			s.limb(
				curve,
				{ color: gold, gloss: 0.7, glow: 0.4, sway: (u) => 0.03 * u, seed: i },
				{ rows: 18, sides: 6 },
			);
			for (let k = 0; k < 12; k++) {
				const [x, y, z] = sampleRings(curve, 0.18 + k * 0.066);
				for (const lean of [1, -1])
					s.leaf(
						{
							base: v(x, y, z),
							along: v(-0.8, 0.45 * lean + 0.2, 0.3 * side),
							face: v(0, 0.2, 1),
							length: 0.1 + 0.05 * Math.sin((k / 12) * Math.PI),
							width: 0.014,
							rows: 4,
						},
						{
							color: hackle,
							pattern: surface.hair,
							glow: 0.4,
							sway: 0.03 * (0.2 + k * 0.066),
							seed: i,
						},
					);
			}
			const [x, y, z] = sampleRings(curve, 1);
			s.blob(
				v(x, y, z),
				v(0.036, 0.036, 0.036),
				{ color: 0x38f0d2, glow: 1.1, gloss: 1, sway: 0.03, seed: i },
				7,
				9,
			);
		}
	});
	s.bound(index.beak, () =>
		s.limb(
			[
				[0.92, 0.885, 0, 0.03, 0.045],
				[1.0, 0.884, 0, 0.022, 0.03],
				[1.08, 0.886, 0, 0.004, 0.006],
			],
			{ color: gold, pattern: surface.horn, gloss: 0.8 },
			{ rows: 9, sides: 10 },
		),
	);
}

function train(s: Sculpt, index: Rig["index"]) {
	const chain = [
		index.rump,
		index.tail1,
		index.tail2,
		index.tail3,
		index.tail4,
	];
	const joints = [-0.55, -1.35, -2.25, -3.2, -4.2];
	const bone = (x: number): Binding => {
		if (x >= joints[0]) return [index.chest, chain[0], 0.5];
		let i = 0;
		while (i < 3 && x < joints[i + 1]) i++;
		const u = (joints[i] - x) / (joints[i] - joints[i + 1]);
		return [chain[i], chain[i + 1], Math.max(0, Math.min(1, u))];
	};
	const barbs = ramp(0x9c0f12, 0xff5a12, 0xffc545);
	// Nine trailing plumes, each with an eye of jade and gold near its tip.
	for (let i = 0; i < 9; i++) {
		const side = (i - 4) / 4;
		const long = 4.9 - 1.25 * side * side - 0.35 * (i % 2);
		const curve: Ring[] = [0, 0.25, 0.5, 0.75, 1].map((u) => [
			-0.52 - long * u,
			0.05 + 0.14 * (1 - side * side) + 0.16 * Math.sin(u * 5 + i),
			side * (0.09 + 1.15 * u ** 0.85),
			0.026 * (1 - 0.72 * u),
		]);
		const at = (u: number) => sampleRings(curve, u);
		s.limb(
			curve,
			{
				color: ramp(0xffa52a, 0xffe9a0),
				gloss: 0.7,
				glow: 0.35,
				sway: (u) => 0.1 * u * u,
				bone: (u) => bone(at(u)[0]),
				seed: i / 9,
			},
			{ rows: 40, sides: 6 },
		);
		const pairs = 44;
		for (let k = 0; k < pairs; k++) {
			const u = 0.05 + (k / pairs) * 0.9;
			const [x, y, z] = at(u);
			const reach = 0.13 + 0.2 * Math.sin(Math.PI * u ** 1.4);
			for (const lean of [-1, 1])
				s.leaf(
					{
						base: v(x, y, z),
						along: v(-1, 0.08, side * 0.3 + lean * 0.62),
						face: v(0, 1, 0),
						length: reach * 1.35,
						width: 0.034,
						bend: 0.1 * hash(k),
						curl: -0.22 * lean,
						rows: 5,
					},
					{
						color: barbs,
						pattern: surface.feather,
						cells: [2, 1],
						glow: (w) => 0.1 + 0.5 * w * w,
						sway: 0.1 * u * u + 0.012,
						bone: bone(x),
						seed: i / 9,
					},
				);
		}
		const [x, y, z] = at(0.94);
		const rings = [0xffd65a, 0xe5360f, 0x15b59a, 0x0a3f8c, 0xaef7ff].map(
			(hex) => new Color(hex),
		);
		for (const face of [1, -1])
			s.patch(
				14,
				24,
				(u, w, out) => {
					const a = w * Math.PI * 2 * face;
					out.set(
						x - 0.05 + 0.3 * u * Math.cos(a),
						y + face * 0.022 * (1 - u * u),
						z + 0.19 * u * Math.sin(a) * (1 - 0.25 * Math.cos(a)),
					);
				},
				{
					color: (u) => rings[4 - Math.min(4, Math.floor(u * 5))],
					glow: (u) => 0.75 - 0.35 * u,
					gloss: 0.8,
					sway: 0.09,
					bone: bone(x),
					seed: i / 9,
				},
			);
	}
	// Short feathers cover the root of the train.
	for (let i = 0; i < 34; i++) {
		const side = (i / 33) * 2 - 1;
		const layer = i % 3;
		s.leaf(
			{
				base: v(-0.42 - 0.07 * layer, 0.1 - 0.05 * layer, side * 0.13),
				along: v(-1, 0.1 - 0.07 * layer, side * 0.55),
				face: v(0, 1, 0),
				length: 0.85 + 0.25 * layer - 0.22 * Math.abs(side),
				width: 0.075,
				bend: -0.06,
				outline: plume,
				rows: 9,
				columns: 4,
			},
			{
				color: (u) => breast(0.85 - 0.75 * u),
				pattern: surface.feather,
				cells: [4, 1],
				glow: (u) => 0.1 + 0.5 * u ** 3,
				bone: index.rump,
				seed: hash(i),
			},
		);
	}
}

function talons(s: Sculpt, bone: number) {
	const gold = ramp(0xc97a14, 0xffcf52);
	s.bound(bone, () =>
		pair(s, () => {
			s.limb(
				[
					[-0.1, -0.2, 0.11, 0.1],
					[-0.2, -0.36, 0.13, 0.075],
					[-0.27, -0.46, 0.13, 0.035],
				],
				{
					color: breast,
					pattern: surface.fur,
					cells: [2, 5],
				},
				{ rows: 12, sides: 10 },
			);
			s.limb(
				[
					[-0.27, -0.44, 0.13, 0.03],
					[-0.22, -0.7, 0.13, 0.025],
				],
				{ color: gold, pattern: surface.plates, cells: [9, 1], gloss: 0.7 },
				{ rows: 10, sides: 8 },
			);
			for (let i = 0; i < 4; i++) {
				const a = i === 3 ? Math.PI : (i - 1) * 0.55;
				const [c, d] = [Math.cos(a), Math.sin(a)];
				const knuckle = v(-0.22 + 0.12 * c, -0.69, 0.13 + 0.12 * d);
				fang(s, v(-0.22, -0.7, 0.13), knuckle, 0.025, v(0, 0.02), gold);
				fang(
					s,
					knuckle,
					v(-0.22 + 0.21 * c, -0.82, 0.13 + 0.21 * d),
					0.02,
					v(0.04 * c, 0.03, 0.04 * d),
				);
			}
		}),
	);
}

export function phoenixShape() {
	const s = new Sculpt();
	const { index } = phoenixRig();
	plumage(s, index);
	face(s, index);
	train(s, index);
	talons(s, index.legs);
	phoenixWings(s, (side) =>
		side > 0
			? { upper: index.shoulderR, lower: index.elbowR, hand: index.wristR }
			: { upper: index.shoulderL, lower: index.elbowL, hand: index.wristL },
	);
	return s.build();
}
