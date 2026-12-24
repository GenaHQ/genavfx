import { Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { handRig, sacredHand } from "./sacred-hand";
import { Sculpt } from "./sculpt";
import { ramp, surface } from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
const skin = ramp(0xb9690d, 0xffb52e, 0xffdc7e);
const gold = ramp(0x8a4f0c, 0xffc94d, 0xfff3c4);

/** Resting on its palm with the fingers along +X. One unit from the wrist to the middle finger. */
export const palmRig = () => handRig(0.62);

function bracelet(s: Sculpt) {
	const band = (x: number, r: number, color: number) =>
		s.limb(
			[
				[x - 0.018, 0, 0, r, r * 1.3],
				[x, 0, 0, r + 0.012, r * 1.3 + 0.012],
				[x + 0.018, 0, 0, r, r * 1.3],
			],
			{ color, pattern: surface.metal, gloss: 0.8 },
			{ rows: 8, sides: 40, caps: [0, 0] },
		);
	band(-0.06, 0.1, 0xffd45e);
	band(-0.19, 0.108, 0xffd45e);
	s.limb(
		[
			[-0.18, 0, 0, 0.104, 0.137],
			[-0.125, 0, 0, 0.11, 0.144],
			[-0.07, 0, 0, 0.1, 0.132],
		],
		{ color: 0x9c1f16, pattern: surface.metal, gloss: 0.6 },
		{ rows: 6, sides: 40, caps: [0, 0] },
	);
	for (let i = 0; i < 14; i++) {
		const a = (i / 14) * Math.PI * 2;
		const [c, d] = [Math.cos(a), Math.sin(a)];
		s.blob(
			v(-0.125, 0.112 * c, 0.146 * d),
			v(0.028, 0.02, 0.02),
			{
				color: i % 2 ? 0x34e0c8 : 0xfff2b0,
				glow: 0.6,
				gloss: 1,
			},
			7,
			10,
		);
		s.leaf(
			{
				base: v(-0.045, 0.1 * c, 0.13 * d),
				along: v(1, 0.12 * c, 0.12 * d),
				face: v(0, c, d),
				length: 0.075,
				width: 0.027,
				bend: 0.14,
				fold: 0.35,
				rows: 6,
			},
			{ color: gold, pattern: surface.metal, gloss: 0.8 },
		);
	}
	// A rosary of large beads hangs round the wrist.
	for (let i = 0; i < 26; i++) {
		const a = (i / 26) * Math.PI * 2;
		const [c, d] = [Math.cos(a), Math.sin(a)];
		s.blob(
			v(-0.25 - 0.03 * c, 0.142 * c - 0.012, 0.176 * d),
			v(0.023, 0.023, 0.023),
			{
				color: i % 13 ? 0x7c2412 : 0xffe28a,
				gloss: 0.95,
				glow: i % 13 ? 0.05 : 0.7,
			},
			8,
			10,
		);
	}
}

function sleeve(s: Sculpt) {
	s.limb(
		[
			[-0.04, 0, 0, 0.088, 0.128],
			[-0.3, 0, 0, 0.098, 0.125],
			[-0.6, 0.02, 0, 0.125, 0.14],
			[-0.95, 0.06, 0, 0.14, 0.15],
		],
		{ color: skin, pattern: surface.metal, gloss: 0.5 },
		{ rows: 18, sides: 26, caps: [0, 0] },
	);
	// Two layers of robe with deep folds. They flare towards the wrist.
	// `w` runs along the arm, so that the woven border follows the cuff.
	const robe = (inner: boolean, a: number, w: number, out: Vector3) => {
		const x = inner ? -0.36 - 0.5 * w : -0.44 - 0.95 * w;
		const flare = (inner ? 0.19 : 0.225) - 0.05 * w;
		const fold =
			1 +
			(0.075 * Math.sin(a * 9 + 2.2 * w) + 0.03 * Math.sin(a * 17 + 1.3)) *
				(1 - 0.35 * w);
		// Cloth hangs from the arm.
		const sag = 0.12 * Math.max(0, -Math.cos(a)) ** 2 * (1 - 0.3 * w);
		return out.set(
			x - 0.05 * Math.cos(a) * (1 - w),
			Math.cos(a) * flare * fold - sag,
			Math.sin(a) * flare * 1.05 * fold,
		);
	};
	for (const [inner, color] of [
		[true, ramp(0xffe9b0, 0xffc65a)],
		[false, ramp(0xd8431c, 0x8a1510)],
	] as const)
		s.patch(
			190,
			18,
			(u, w, out) => {
				robe(inner, u * Math.PI * 2, w, out);
			},
			{
				color: (_, w) => color(w),
				pattern: surface.cloth,
				cells: [inner ? 5 : 7, 0.88],
				gloss: 0.2,
				sway: (_, w) => 0.012 * (1 - w),
			},
		);
	// Golden lotus embroidery along the sleeve.
	for (let ring = 0; ring < 3; ring++)
		for (let i = 0; i < 9; i++) {
			const a = ((i + ring * 0.5) / 9) * Math.PI * 2;
			const seat = robe(false, a, 0.24 + 0.22 * ring, v(0, 0, 0));
			// Just above the cloth.
			seat.y += 0.006 * Math.cos(a);
			seat.z += 0.006 * Math.sin(a);
			for (const lean of [-0.6, 0, 0.6])
				s.leaf(
					{
						base: seat,
						along: v(1, -lean * Math.sin(a), lean * Math.cos(a)),
						face: v(0.1, Math.cos(a), Math.sin(a)),
						length: 0.07,
						width: 0.017,
						bend: 0.16,
						rows: 5,
					},
					{
						color: gold,
						pattern: surface.metal,
						gloss: 0.7,
						glow: 0.25,
						seed: hash(i),
					},
				);
		}
}

export function palmShape() {
	const s = new Sculpt();
	const { index } = palmRig();
	sacredHand(s, {
		skin: (u) => skin(0.45 + 0.35 * u),
		bones: index,
		spread: 0.62,
		fine: 1.35,
		jewels: true,
	});
	s.bound(index.wrist, () => {
		bracelet(s);
		sleeve(s);
	});
	return s.build();
}
