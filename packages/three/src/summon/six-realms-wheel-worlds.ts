import { Matrix4, type Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { aim, Sculpt } from "./sculpt";
import { type Brush, plume, ramp, surface } from "./sculpt-brush";
import {
	blaze,
	box,
	grain,
	hall,
	island,
	pine,
	thorn,
	v,
} from "./six-realms-wheel-parts";
import { beasts, ghosts, hell } from "./six-realms-wheel-underworlds";

const { cos, sin, PI, max, min } = Math;

/** Light and dark tint of every world, in the order they stand on the wheel. */
export const realms = [
	{ name: "heaven", tint: 0xffdf8a },
	{ name: "warriors", tint: 0xff3352 },
	{ name: "people", tint: 0x4fb6ff },
	{ name: "beasts", tint: 0x8fe04a },
	{ name: "ghosts", tint: 0xa566ff },
	{ name: "hell", tint: 0xff6a14 },
] as const;

/** Places of the worlds in the resting shape, far enough apart not to shade one another. */
export const berth = (i: number) =>
	v(2.6 * ((i % 3) - 1), 0, 2.6 * (Math.floor(i / 3) - 0.5));

/** Palaces of gold and jade over a sea of clouds. */
function heaven(s: Sculpt) {
	const floor = island(s, {
		ground: ramp(0xd9d2c4, 0xf4efe2, 0xffffff),
		rock: ramp(0x5d6a88, 0xb9c4da, 0xf2f0e6),
		height: (x, z) => 0.1 * max(0, -z) + 0.03 * grain(x * 6, z * 6),
		below: { gloss: 0.6 },
		seed: 3,
	});
	const palace = {
		roof: ramp(0xb06a08, 0xffc83a, 0xfff0a8),
		wall: 0xf6ead2,
		trim: 0xc2331c,
		lamp: 0xffd98a,
	};
	hall(s, v(0, floor(0, -0.62), -0.62), 0.92, 3, palace, 5);
	hall(s, v(-0.7, floor(-0.7, -0.12), -0.14), 0.44, 2, palace);
	hall(s, v(0.72, floor(0.72, -0.1), -0.1), 0.44, 2, palace);
	const marble: Brush = {
		color: 0xf7f1e4,
		gloss: 0.7,
		pattern: surface.fur,
	};
	// A bridge leaves the terrace and ends in the air.
	for (let i = 0; i < 12; i++) {
		const u = i / 11;
		const at = v(
			0.36 * sin(u * 0.7),
			0.02 + 0.16 * sin(u * PI),
			0.36 + 0.62 * u,
		);
		box(s, at, v(0.085, 0.014, 0.03), marble);
		for (const side of [1, -1])
			box(s, at.clone().add(v(0.078 * side, 0.045)), v(0.01, 0.045, 0.012), {
				color: 0xffcf5a,
				pattern: surface.metal,
				gloss: 0.8,
			});
	}
	// Banks of cloud curl round the foot of the palaces.
	for (let i = 0; i < 30; i++) {
		const a = i * 2.4;
		const r = 0.72 + 0.34 * hash(i + 4);
		const size = 0.1 + 0.12 * hash(i + 9);
		s.blob(
			v(r * cos(a), -0.1 + 0.13 * hash(i), r * sin(a)),
			v(size * 1.35, size * 0.82, size * 1.15),
			{
				color: (u) => cloud(1 - u),
				gloss: 0.35,
				glow: 0.12,
				sway: 0.008,
				seed: hash(i),
			},
			9,
			12,
			(d) => 1 + 0.13 * sin(7 * d.x + i) * sin(6 * d.y + 2) * cos(6 * d.z),
		);
	}
	// Falls of light pour over the edge.
	for (const [a, long] of [
		[0.6, 0.9],
		[2.5, 0.7],
		[4.4, 0.8],
	])
		s.leaf(
			{
				base: v(0.86 * cos(a), -0.12, 0.86 * sin(a)),
				along: v(0.12 * cos(a), -1, 0.12 * sin(a)),
				face: v(cos(a), 0, sin(a)),
				length: long,
				width: 0.11,
				outline: plume,
				rows: 12,
				columns: 4,
			},
			{
				color: 0xcfeaff,
				pattern: surface.hair,
				glow: (u) => 0.4 * (1 - u),
				sway: (u) => 0.03 * u,
			},
		);
}
const cloud = ramp(0xb6c0de, 0xffffff, 0xfff6e0);

const steel: Brush = { color: 0xaab0bb, pattern: surface.steel, gloss: 0.75 };
const rust: Brush = { color: 0x6b4634, pattern: surface.metal, gloss: 0.4 };
const shaft: Brush = { color: 0x4a2a1c, pattern: surface.horn, gloss: 0.3 };

/** A weapon that was left standing. Its shaft may be broken off. */
function weapon(
	s: Sculpt,
	at: Vector3,
	long: number,
	lean: Vector3,
	kind: number,
) {
	const up = lean.clone().add(v(0, 1)).normalize();
	s.placed(aim(at, up, v(0.1, 0, 1)), () => {
		s.limb(
			[
				[-0.12, 0, 0, 0.013],
				[long, 0, 0, 0.012],
			],
			shaft,
			{ rows: 3, sides: 6, caps: [0, 0.02] },
		);
		if (kind === 0) {
			// The end of the shaft has splintered.
			for (let i = 0; i < 5; i++)
				thorn(
					s,
					[
						v(long - 0.02, 0.006 * cos(i * 1.3), 0.006 * sin(i * 1.3)),
						v(
							long + 0.05 + 0.05 * hash(i),
							0.022 * cos(i * 1.3),
							0.022 * sin(i * 1.3),
						),
					],
					0.006,
					shaft,
					3,
					4,
				);
			return;
		}
		const blade = kind === 1 ? 0.2 : 0.3;
		for (const side of [1, -1])
			s.leaf(
				{
					base: v(long - 0.02, 0),
					along: v(1, 0),
					face: v(0, 0, side),
					length: blade,
					width: kind === 1 ? 0.036 : 0.05,
					curl: kind === 1 ? 0 : 0.35 * side,
					fold: 0.34,
					rows: 7,
				},
				steel,
			);
		s.blob(v(long, 0), v(0.026, 0.022, 0.022), rust, 5, 8);
		// A tassel hangs under the blade.
		for (let i = 0; i < 6; i++)
			s.leaf(
				{
					base: v(long - 0.02, 0),
					along: v(-1, 0.7 * cos(i * 1.05), 0.7 * sin(i * 1.05)),
					face: v(0, sin(i * 1.05), cos(i * 1.05)),
					length: 0.09,
					width: 0.01,
					rows: 3,
					columns: 1,
				},
				{ color: 0xc01624, pattern: surface.hair, sway: 0.01 },
			);
	});
}

/** A torn war flag on a pole. */
function flag(s: Sculpt, at: Vector3, long: number, turn: number, dye: number) {
	s.limb(
		[
			[at.x, at.y, at.z, 0.016],
			[at.x + 0.03, at.y + long, at.z, 0.011],
		],
		shaft,
		{ rows: 3, sides: 7, caps: [0, 0.03], up: v(1, 0) },
	);
	thorn(
		s,
		[
			v(at.x + 0.03, at.y + long, at.z),
			v(at.x + 0.032, at.y + long + 0.12, at.z),
		],
		0.026,
		steel,
		5,
		6,
	);
	const [c, d] = [cos(turn), sin(turn)];
	const wide = 0.42;
	s.patch(
		14,
		12,
		(u, w, out) => {
			// The far edge is in shreds and the cloth hangs in waves.
			const torn = 1 - 0.34 * u * grain(w * 7, 3 + turn) * step(u);
			const x = wide * u * torn;
			const wave = 0.05 * sin(u * 8 + 3 * w + turn) * u;
			out.set(
				at.x + 0.025 + x * c - wave * d,
				at.y + long * 0.97 - 0.32 * w * long - 0.12 * u * u,
				at.z + x * d + wave * c,
			);
		},
		{
			color: (u, w) =>
				cloth(dye, 0.75 - 0.6 * u + 0.4 * (grain(u * 9, w * 9) - 0.5)),
			pattern: surface.cloth,
			gloss: 0.3,
			sway: (u) => 0.035 * u,
		},
	);
}
const step = (u: number) => max(0, min(1, (u - 0.35) / 0.5));
const dyes = [
	ramp(0x2b0508, 0xb01325, 0xff5146),
	ramp(0x140c12, 0x4b2a33, 0xa9705a),
];
const cloth = (dye: number, u: number) => dyes[dye](u);

/** A field after a battle that has no end. */
function warriors(s: Sculpt) {
	const floor = island(s, {
		ground: ramp(0x2a0a08, 0x7c2417, 0xc65a30),
		rock: ramp(0x1c0a0b, 0x5c1f1a, 0x8c3a28),
		height: (x, z) =>
			0.16 * max(0, -z) + 0.1 * grain(x * 3.4 + 2, z * 3.4) - 0.03,
		seed: 11,
	});
	for (let i = 0; i < 34; i++) {
		const a = i * 2.4;
		const r = 0.36 + 0.56 * hash(i + 2);
		const x = r * cos(a),
			z = r * sin(a);
		// The front stays low, so that the hole is in view.
		const back = z < 0.1 ? 1 : 0.55;
		weapon(
			s,
			v(x, floor(x, z), z),
			(0.26 + 0.4 * hash(i + 5)) * back,
			v(0.9 * (hash(i + 7) - 0.5), 0, 0.7 * (hash(i + 8) - 0.5)),
			i % 3,
		);
	}
	flag(s, v(-0.5, floor(-0.5, -0.5), -0.5), 1.12, -0.3, 0);
	flag(s, v(0.28, floor(0.28, -0.72), -0.72), 1.34, 0.15, 0);
	flag(s, v(0.74, floor(0.74, -0.2), -0.2), 0.86, 0.5, 1);
	flag(s, v(-0.84, floor(-0.84, 0), 0.02), 0.66, -2.7, 1);
	// Shields lie where they fell, and one leans on a spear.
	for (let i = 0; i < 6; i++) {
		const a = 0.5 + i * 1.13;
		const x = 0.7 * cos(a),
			z = 0.7 * sin(a);
		s.placed(
			aim(
				v(x, floor(x, z) + 0.05, z),
				v(cos(a * 3), 0.35, sin(a * 3)),
				v(0.5 * cos(a), 1, 0.5 * sin(a)),
				0.15,
			),
			() => {
				s.patch(
					8,
					20,
					(u, w, out) => {
						const t = w * 2 * PI,
							r = 1 - u;
						out.set(r * cos(t), 0.3 * (1 - r * r), r * sin(t));
					},
					{
						color: (u, w) =>
							u > 0.72 || u < 0.16 || (w * 8) % 1 < 0.16 ? 0xc9913a : 0x7a1c1c,
						pattern: surface.metal,
						gloss: 0.55,
					},
					true,
				);
			},
		);
	}
	// The giant sword of a champion, driven in to half its length.
	const at = v(-0.12, floor(-0.12, -0.62) - 0.1, -0.62);
	s.placed(aim(at, v(-0.18, 1, 0.02), v(0, 0.02, 1)), () => {
		for (const side of [1, -1])
			s.leaf(
				{
					base: v(1.02, 0),
					along: v(-1, 0),
					face: v(0, side, 0),
					length: 1.1,
					width: 0.105,
					fold: 0.3,
					outline: () => 1,
					rows: 12,
					columns: 6,
				},
				{ ...steel, color: 0x8d8f9c },
			);
		box(s, v(1.04, 0), v(0.035, 0.05, 0.22), { ...rust, color: 0xb0772c });
		s.limb(
			[
				[1.06, 0, 0, 0.032],
				[1.34, 0, 0, 0.028],
			],
			shaft,
			{ rows: 6, sides: 8, up: v(0, 0, 1) },
		);
		s.blob(
			v(1.37, 0),
			v(0.05, 0.05, 0.05),
			{ ...rust, color: 0xb0772c },
			7,
			10,
		);
	});
	blaze(s, v(0.5, floor(0.5, 0.45), 0.45), 0.16, 7, ember, 4);
	blaze(s, v(-0.62, floor(-0.62, 0.42), 0.42), 0.13, 6, ember, 8);
}
const ember = ramp(0xff2a08, 0xff8a1c, 0xffe08a);

/** Snowy mountains over a walled town by a river. */
function people(s: Sculpt) {
	const peak = (x: number, z: number, px: number, pz: number, r: number) =>
		max(0, 1 - Math.hypot(x - px, z - pz) / r) ** 1.25;
	const height = (x: number, z: number) => {
		const crag = 0.75 + 0.5 * grain(x * 8 + 3, z * 8);
		const range =
			0.86 * peak(x, z, 0.05, -0.68, 0.42) +
			0.62 * peak(x, z, -0.48, -0.55, 0.36) +
			0.54 * peak(x, z, 0.52, -0.56, 0.36) +
			0.3 * peak(x, z, -0.84, -0.22, 0.26);
		return range * crag + 0.03 * grain(x * 5, z * 5) - 0.05 * river(x, z);
	};
	const river = (x: number, z: number) =>
		max(0, 1 - Math.abs(x - 0.62 + 0.14 * sin(z * 7)) / 0.08) *
		(z > -0.3 ? 1 : 0);
	const land = ramp(0x2f6d33, 0x5d9a45, 0x7c7a62, 0x9aa0a8, 0xffffff, 0xffffff);
	const floor = island(s, {
		ground: land,
		rock: ramp(0x33291f, 0x7a6248, 0xa98f68),
		height,
		seed: 21,
	});
	s.leaf(
		{
			base: v(0.62, floor(0.62, -0.28) + 0.04, -0.28),
			along: v(0.06, -0.02, 1),
			face: v(0, 1, 0),
			length: 1.12,
			width: 0.055,
			outline: plume,
			fold: 0,
			rows: 16,
		},
		{ color: 0x5fc8ff, pattern: surface.hair, gloss: 1, glow: 0.25 },
	);
	const wall: Brush = { color: 0x8b8274, pattern: surface.fur, cells: [1, 2] };
	// The town lies in front of the hills, inside a wall with towers.
	const [cx, cz, r] = [-0.1, 0.3, 0.46];
	const posts = 10;
	for (let i = 0; i < posts; i++) {
		const [a, b] = [i, i + 1].map((k) => (k / posts) * 2 * PI + 0.31);
		const p = v(cx + r * cos(a), 0, cz + 0.72 * r * sin(a)),
			q = v(cx + r * cos(b), 0, cz + 0.72 * r * sin(b));
		const base = -0.14;
		const middle = p.clone().lerp(q, 0.5);
		const long = p.distanceTo(q);
		s.placed(
			aim(v(middle.x, base, middle.z), q.clone().sub(p), v(0, 1, 0)),
			() => {
				box(s, v(0, 0.05), v(long / 2, 0.06, 0.022), wall, 1);
				for (let k = 0; k < 6; k++)
					box(
						s,
						v((k / 5 - 0.5) * long * 0.86, 0.125),
						v(0.013, 0.016, 0.022),
						wall,
					);
			},
		);
		box(s, v(p.x, base + 0.08, p.z), v(0.036, 0.1, 0.036), wall, 0.86);
		thorn(
			s,
			[v(p.x, base + 0.17, p.z), v(p.x, base + 0.27, p.z)],
			0.058,
			{ color: 0x34507a, pattern: surface.scales, cells: [4, 10] },
			4,
			8,
		);
	}
	const home = {
		roof: ramp(0x1d2c4a, 0x44659a, 0x8fb0dc),
		wall: 0xe9dcc0,
		trim: 0x6a3a20,
		lamp: 0xffc766,
	};
	hall(s, v(cx, -0.14, cz - 0.06), 0.34, 2, home);
	for (let i = 0; i < 9; i++) {
		const a = i * 0.698 + 0.2;
		hall(
			s,
			v(cx + 0.32 * cos(a), -0.15, cz + 0.225 * sin(a)),
			0.11 + 0.03 * hash(i),
			1,
			home,
			2,
		);
	}
	// Pines climb the slopes.
	for (let i = 0; i < 26; i++) {
		const a = PI + 0.12 + i * 0.118;
		const far = 0.52 + 0.34 * hash(i + 6);
		// None grow in the snow.
		if (floor(far * cos(a), far * sin(a)) > 0.24) continue;
		pine(
			s,
			v(far * cos(a), floor(far * cos(a), far * sin(a)), far * sin(a)),
			0.1 + 0.07 * hash(i),
			i,
		);
	}
}

/** The six worlds. The bone of each is its place in `realms`. */
export function worldsShape() {
	const s = new Sculpt();
	for (const [i, build] of [
		heaven,
		warriors,
		people,
		beasts,
		ghosts,
		hell,
	].entries())
		s.placed(new Matrix4().setPosition(berth(i)), () =>
			s.bound(i, () => build(s)),
		);
	return s.build();
}
