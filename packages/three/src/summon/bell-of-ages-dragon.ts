import { CatmullRomCurve3, type Matrix4, Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { fang } from "./imperial-dragon-head";
import { aim, pair, type Sculpt } from "./sculpt";
import { type Brush, type Ring, ramp, surface } from "./sculpt-brush";
import { grain, v } from "./six-realms-wheel-parts";

const { cos, sin, PI, max } = Math;

/** From the green in the hollows to the bright metal that hands have rubbed. */
export const patina = ramp(0x173d30, 0x43846a, 0x6f6a3c, 0xa8712c, 0xeec573);
/** Bronze that has stood in the rain. `shine` moves it from green to gold. */
export const weathered = (shine: number, seed = 0, gloss = 0.55): Brush => ({
	color: (u, w) =>
		patina(shine + 0.42 * (grain(u * 11 + seed, w * 9, seed) - 0.5)),
	pattern: surface.metal,
	gloss,
});

const tooth = ramp(0xb27a30, 0xf3cd7c, 0xfff0c4);

/** A cast dragon's head. It looks along +X and is about 1 long. */
export function castHead(s: Sculpt, fine = 1) {
	const at = (n: number) => Math.max(4, Math.round(n * fine));
	const skin = weathered(0.72, 3);
	const worn = weathered(0.95, 5, 0.75);
	// Skull and snout, with a brow that stands over the eyes and nostrils that flare.
	s.limb(
		[
			[-0.18, 0.02, 0, 0.2, 0.19],
			[0.05, 0.06, 0, 0.22, 0.22],
			[0.26, 0.05, 0, 0.17, 0.18],
			[0.5, 0.03, 0, 0.115, 0.14],
			[0.7, 0.06, 0, 0.12, 0.155],
			[0.8, 0.06, 0, 0.07, 0.1],
		],
		skin,
		{
			rows: at(26),
			sides: at(20),
			profile: (u, a) =>
				1 + 0.12 * max(0, sin(a)) * sin(u * 30) - 0.16 * max(0, -sin(a)) ** 3,
		},
	);
	pair(s, (side) => {
		s.blob(v(0.74, 0.13, 0.085), v(0.075, 0.055, 0.05), worn, at(7), at(9));
		s.blob(
			v(0.22, 0.17, 0.135),
			v(0.062, 0.055, 0.045),
			{ color: 0xffd27a, glow: 1.4, gloss: 1 },
			at(7),
			at(9),
		);
		// Brows in three locks.
		for (let i = 0; i < 3; i++)
			s.leaf(
				{
					base: v(0.31 - 0.07 * i, 0.2 + 0.02 * i, 0.12),
					along: v(-0.8, 0.75 + 0.3 * i, 0.5),
					face: v(0.2, 0.4, 1),
					length: 0.25 + 0.05 * i,
					width: 0.045,
					curl: 0.5,
					rows: at(6),
				},
				worn,
			);
		// Horns sweep back and turn up at the end.
		s.limb(
			[
				[0.03, 0.2, 0.09, 0.055],
				[-0.18, 0.34, 0.16, 0.046],
				[-0.42, 0.38, 0.2, 0.034],
				[-0.6, 0.52, 0.17, 0.004],
			],
			worn,
			{
				rows: at(16),
				sides: at(9),
				profile: (u) => 1 + 0.1 * sin(u * 60) * (1 - u),
			},
		);
		// The mane stands off the cheeks like flames.
		for (let i = 0; i < 7; i++)
			s.leaf(
				{
					base: v(-0.05 - 0.02 * i, 0.2 - 0.075 * i, 0.17),
					along: v(-1, 0.55 - 0.2 * i, 0.45),
					face: v(0.3, 0.2, 1),
					length: 0.36 + 0.14 * hash(i + side),
					width: 0.062,
					bend: 0.16,
					curl: 0.3,
					rows: at(8),
				},
				weathered(0.6 + 0.3 * hash(i), i),
			);
		// Whiskers roll up at the tip.
		s.limb(
			[
				[0.68, 0.06, 0.14, 0.022],
				[0.78, 0, 0.3, 0.02],
				[0.62, -0.06, 0.42, 0.016],
				[0.42, 0.02, 0.44, 0.012],
				[0.44, 0.12, 0.42, 0.004],
			],
			worn,
			{ rows: at(18), sides: at(6) },
		);
		for (let i = 0; i < 6; i++) {
			const x = 0.75 - 0.075 * i;
			const long = i === 1 ? 0.17 : 0.07;
			fang(
				s,
				v(x, -0.03, 0.1),
				v(x + 0.01, -0.03 - long, 0.1),
				i === 1 ? 0.026 : 0.017,
				v(-0.02, 0),
				tooth,
				0,
				surface.smooth,
			);
		}
	});
	// The lower jaw hangs open under a beard.
	s.limb(
		[
			[-0.02, -0.08, 0, 0.12, 0.16],
			[0.2, -0.17, 0, 0.075, 0.13],
			[0.42, -0.22, 0, 0.05, 0.105],
			[0.62, -0.2, 0, 0.042, 0.08],
			[0.68, -0.17, 0, 0.02, 0.04],
		],
		skin,
		{ rows: at(16), sides: at(14) },
	);
	s.limb(
		[
			[0.12, -0.08, 0, 0.03, 0.07],
			[0.4, -0.12, 0, 0.026, 0.06],
			[0.62, -0.06, 0, 0.018, 0.04],
			[0.72, 0, 0, 0.006, 0.014],
		],
		{ color: 0xc0521f, pattern: surface.metal, gloss: 0.7 },
		{ rows: at(12), sides: at(8) },
	);
	for (let i = 0; i < 5; i++)
		s.leaf(
			{
				base: v(0.5 - 0.08 * i, -0.25, 0.05 * (i % 2 ? 1 : -1)),
				along: v(-0.5, -1, 0.2 * (i - 2)),
				face: v(1, 0, 0.3),
				length: 0.26,
				width: 0.045,
				curl: 0.4,
				rows: at(6),
			},
			weathered(0.75, i),
		);
}

export interface Coil {
	/** Middle line from the tail or the first neck to the last. */
	line: readonly Vector3[];
	thick: number;
	/** Direction of the back at a place on the line. */
	back: (at: Vector3) => Vector3;
	rows: number;
	sides: number;
	/** Girth along the body. */
	girth?: (u: number) => number;
	fins: number;
	scales: number;
}

/** The scaled body of a cast dragon, with a comb of fins along the back. */
export function castBody(
	s: Sculpt,
	{ line, thick, back, rows, sides, girth = () => 1, fins, scales }: Coil,
) {
	const path = new CatmullRomCurve3([...line], false, "centripetal");
	const count = 24;
	s.limb(
		Array.from({ length: count + 1 }, (_, i): Ring => {
			const p = path.getPoint(i / count);
			return [p.x, p.y, p.z, thick * girth(i / count)];
		}),
		{
			color: (u, w) =>
				patina(
					0.42 +
						0.36 * max(0, sin(w * 2 * PI)) +
						0.4 * (grain(u * 30, w * 8, 2) - 0.5),
				),
			pattern: surface.scales,
			cells: [scales, 12],
			gloss: 0.6,
		},
		{ rows, sides, up: back(path.getPoint(0.5)) },
	);
	for (let i = 0; i < fins; i++) {
		const u = (i + 0.5) / fins;
		const p = path.getPoint(u);
		const up = back(p);
		const along = path.getTangent(u);
		s.leaf(
			{
				base: p.clone().addScaledVector(up, thick * girth(u) * 0.86),
				along: up.clone().addScaledVector(along, -0.7),
				face: new Vector3().crossVectors(along, up),
				length: thick * girth(u) * 1.15,
				width: thick * 0.36,
				curl: 0.3,
				rows: 4,
			},
			weathered(0.85, i % 5, 0.7),
		);
	}
	return path;
}

/** A short leg that ends in four claws. It starts at the origin of `matrix` and reaches along +X. */
export function castLeg(s: Sculpt, matrix: Matrix4, fine = 1) {
	const at = (n: number) => Math.max(4, Math.round(n * fine));
	s.placed(matrix, () => {
		s.limb(
			[
				[-0.1, 0.06, 0, 0.2],
				[0.3, 0.16, 0, 0.17],
				[0.62, 0.02, 0, 0.1],
				[0.92, 0, 0, 0.11],
			],
			{ ...weathered(0.6, 7), pattern: surface.scales, cells: [7, 8] },
			{ rows: at(12), sides: at(10) },
		);
		for (let i = 0; i < 4; i++) {
			const a = (i - 1.5) * 0.5;
			s.limb(
				[
					[0.9, 0, 0, 0.075],
					[0.9 + 0.24 * cos(a), 0.09, 0.28 * sin(a), 0.066],
					[0.9 + 0.42 * cos(a), 0.0, 0.5 * sin(a), 0.045],
					[0.9 + 0.52 * cos(a), -0.12, 0.6 * sin(a), 0.004],
				],
				weathered(0.95, i, 0.8),
				{ rows: at(8), sides: at(7) },
			);
		}
	});
}

/** Two dragons that share one arched body: the loop from which the bell would hang. */
export function dragonLoop(s: Sculpt, base: number, size: number) {
	const p = (x: number, y: number, z = 0) =>
		v(x * size, base + y * size, z * size);
	const line = [
		p(-0.62, 0.2),
		p(-0.6, 0.55),
		p(-0.38, 0.92),
		p(0, 1.06),
		p(0.38, 0.92),
		p(0.6, 0.55),
		p(0.62, 0.2),
	];
	const middle = p(0, 0.3);
	const out = (q: Vector3) => q.clone().sub(middle).setZ(0).normalize();
	const path = castBody(s, {
		line,
		thick: 0.17 * size,
		back: () => v(0, 1, 0),
		rows: 70,
		sides: 18,
		girth: (u) => 0.86 + 0.24 * sin(u * PI),
		fins: 0,
		scales: 30,
	});
	// The comb follows the outside of the arch.
	for (let i = 0; i < 19; i++) {
		const u = 0.06 + (i / 18) * 0.88;
		const q = path.getPoint(u);
		const up = out(q);
		s.leaf(
			{
				base: q.clone().addScaledVector(up, 0.15 * size),
				along: up
					.clone()
					.addScaledVector(path.getTangent(u), u < 0.5 ? 0.6 : -0.6),
				face: v(0, 0, 1),
				length: (0.2 + 0.05 * (i % 2)) * size,
				width: 0.062 * size,
				curl: u < 0.5 ? -0.3 : 0.3,
				rows: 5,
			},
			weathered(0.9, i % 5, 0.7),
		);
	}
	for (const side of [1, -1]) {
		// Each head bites the crown of the bell and looks away from the other.
		s.placed(
			aim(p(0.64 * side, 0.3), v(side, -0.42, 0), v(0, 1, 0), 0.64 * size),
			() => castHead(s, 0.9),
		);
		for (const z of [1, -1])
			castLeg(
				s,
				aim(
					p(0.5 * side, 0.42, 0.1 * z),
					v(-0.25 * side, -0.75, 0.75 * z),
					v(side, 0.2, 0.4 * z),
					0.4 * size,
				),
				0.8,
			);
	}
	// A pearl burns under the arch.
	s.blob(
		p(0, 0.34),
		v(0.16, 0.16, 0.16).multiplyScalar(size),
		{ color: 0xffd98a, glow: 1.5, gloss: 1 },
		12,
		16,
	);
	for (let i = 0; i < 10; i++) {
		const a = (i / 10) * 2 * PI;
		s.leaf(
			{
				base: p(0.13 * cos(a), 0.2, 0.13 * sin(a)),
				along: v(0.5 * cos(a), 1, 0.5 * sin(a)),
				face: v(cos(a), 0, sin(a)),
				length: 0.34 * size,
				width: 0.055 * size,
				curl: 0.35,
				rows: 6,
			},
			weathered(0.95, i % 3, 0.8),
		);
	}
}
