import { Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { handRig, handSurface, sacredHand } from "./sacred-hand";
import { aim, Sculpt } from "./sculpt";
import { type Ring, ramp, surface } from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
const { sin, cos, abs, exp, PI } = Math;

const spread = 0.12;
/** An open right hand with the fingers along +X. The pose folds all of them but the index. */
export const judgeRig = () => handRig(spread);
type Bones = ReturnType<typeof judgeRig>["index"];

const skin = ramp(0x080919, 0x1b2150, 0x5564ae);
const steel = ramp(0x070817, 0x2a3266, 0x8c9ce0);
const light = 0xcfd8ff;

/** Fingers as `sacredHand` lays them out: knuckle, length, thickness and splay. */
const fingers = {
	index: { at: [0.53, 0, -0.152], long: 0.4, thick: 0.047, splay: -0.1 },
	middle: {
		at: [0.555, 0.004, -0.05],
		long: 0.45,
		thick: 0.049,
		splay: -0.025,
	},
	ring: { at: [0.54, 0, 0.052], long: 0.415, thick: 0.046, splay: 0.05 },
	little: { at: [0.5, -0.006, 0.146], long: 0.325, thick: 0.04, splay: 0.15 },
} as const;
type Finger = keyof typeof fingers | "thumb";
const thumb = { long: 0.43, thick: 0.057 };
const frame = (name: Finger) => {
	if (name === "thumb")
		return aim(
			v(0.12, -0.03, -0.12),
			v(0.76 - 0.2 * spread, -0.12, -0.5 - 0.34 * spread),
			v(-0.35, 0.72, -0.6),
		);
	const { at, splay } = fingers[name];
	const a = splay * (0.35 + 1.5 * spread);
	return aim(v(at[0], at[1], at[2]), v(cos(a), 0, sin(a)), v(0, 1, 0));
};
/** Tip of the index finger in the resting pose. */
export const tip = v(fingers.index.long, 0).applyMatrix4(frame("index"));
/** A point on the index finger: place from knuckle to tip, angle from the nail and lift. */
export const onFinger = (f: number, angle: number, lift: number) => {
	const { long, thick } = fingers.index;
	const r = thick * (1.06 - 0.25 * f) + lift;
	return v(f * long, r * cos(angle), r * sin(angle)).applyMatrix4(
		frame("index"),
	);
};

/** One lame of a gauntlet over the back of a finger, with a bright rim. */
function lame(
	s: Sculpt,
	{ long, thick }: { long: number; thick: number },
	from: number,
	to: number,
	reach = 1.85,
) {
	const at = (u: number, w: number, out = v(0, 0), lift = 0) => {
		const a = (2 * w - 1) * reach;
		const f = from + (to - from) * u;
		const r =
			thick * (1.06 - 0.25 * f) * (1.19 + 0.2 * u ** 3 + 0.03 * sin(u * 9)) +
			thick * 0.2 * exp(-((a / 0.22) ** 2)) * (0.4 + 0.6 * u) +
			lift;
		// Plates come to a point over the back and sweep away at the sides.
		const x =
			f * long + (to - from) * long * (0.3 - 0.75 * abs(a / reach) ** 1.4) * u;
		return out.set(x, r * cos(a), r * sin(a));
	};
	s.patch(
		9,
		22,
		(u, w, out) => {
			at(u, w, out);
		},
		{
			color: (u, w) =>
				steel(0.25 + 0.5 * u + 0.35 * exp(-(((w - 0.5) / 0.05) ** 2))),
			pattern: surface.metal,
			gloss: 0.9,
		},
	);
	const rim = (u: number, r: number, glow: number) =>
		s.limb(
			Array.from({ length: 15 }, (_, k): Ring => {
				const p = at(u, k / 14, v(0, 0), 0.001);
				return [p.x, p.y, p.z, r];
			}),
			{ color: light, pattern: surface.metal, gloss: 0.9, glow },
			{ rows: 28, sides: 6, caps: [0.02, 0.02], up: v(1, 0, 0) },
		);
	rim(1, 0.0031, 0.4);
	rim(0.55, 0.0014, 1.2);
}

/** A jagged vein of light that lies on a surface. */
function vein(
	s: Sculpt,
	points: readonly Vector3[],
	width: number,
	glow = 1.5,
) {
	s.limb(
		points.map((p, i): Ring => {
			const u = i / (points.length - 1);
			return [p.x, p.y, p.z, width * (1 - 0.8 * u) + 0.0006];
		}),
		{ color: 0xdfe4ff, glow, gloss: 0.6 },
		{ rows: points.length * 3, sides: 5, caps: [0.02, 0.02] },
	);
}

function gauntlet(s: Sculpt, bones: Bones) {
	for (const name of ["index", "middle", "ring", "little", "thumb"] as const) {
		const finger = name === "thumb" ? thumb : fingers[name];
		s.placed(frame(name), () => {
			const plates =
				name === "index"
					? ([
							[0, 0.03, 0.17],
							[0, 0.14, 0.28],
							[0, 0.25, 0.41],
							[1, 0.45, 0.56],
							[1, 0.54, 0.7],
							[2, 0.74, 0.86],
							[2, 0.84, 0.97],
						] as const)
					: ([
							[0, 0.06, 0.24],
							[0, 0.21, 0.4],
							[1, 0.47, 0.6],
							[1, 0.57, 0.72],
							[2, 0.78, 0.98],
						] as const);
			for (const [joint, from, to] of plates)
				s.bound(bones[`${name}${joint}`], () => lame(s, finger, from, to));
			// A spur stands on every knuckle.
			const r = finger.thick;
			for (const [joint, f, size] of [
				[0, 0, 1.25],
				[1, 0.45, 0.8],
			] as const)
				if (name !== "thumb" || joint)
					s.bound(bones[`${name}${joint}`], () => {
						const x = f * finger.long;
						s.blob(
							v(x, r * 0.95),
							v(r * 0.95 * size, r * 0.62 * size, r * 0.9 * size),
							{ color: steel(0.55), pattern: surface.metal, gloss: 0.95 },
							10,
							16,
						);
						s.limb(
							[
								[x - r * 0.5 * size, r * 1.2, 0, r * 0.4 * size],
								[x - r * 0.1 * size, r * 1.95 * size, 0, r * 0.26 * size],
								[x - r * 0.9 * size, r * 3 * size, 0, 0.0008],
							],
							{
								color: (u) => steel(0.4 + 0.7 * u),
								pattern: surface.metal,
								gloss: 0.95,
								glow: (u) => 0.9 * u * u,
							},
							{ rows: 12, sides: 9, caps: [0, 0], up: v(0, 0, 1) },
						);
					});
		});
	}
	// The nail is a blade of light.
	s.placed(frame("index"), () =>
		s.bound(bones.index2, () => {
			const { long, thick } = fingers.index;
			for (const face of [1, -1])
				s.leaf(
					{
						base: v(0.83 * long, thick * 0.62),
						along: v(1, -0.22),
						face: v(0.1, face),
						length: 0.105,
						width: 0.027,
						fold: 0.5,
						outline: (u) => 1 - u ** 2.2,
						rows: 10,
						columns: 4,
					},
					{ color: 0xe9edff, glow: 1.1, gloss: 1, pattern: surface.metal },
				);
			for (let k = 0; k < 5; k++) {
				const turn = 0.9 + k * 1.1;
				vein(
					s,
					Array.from({ length: 8 }, (_, i) => {
						const f = 0.98 - i * 0.034 - 0.02 * hash(k);
						const a = turn + (i % 2 ? 0.34 : -0.2) * (0.5 + hash(i + 9 * k));
						const r = thick * (1.06 - 0.25 * f) * (f > 0.93 ? 0.82 : 1.01);
						return v(f * long, r * cos(a), r * sin(a));
					}),
					0.0032,
				);
			}
		}),
	);
	s.bound(bones.palm, () => back(s));
}

/** Scales, a boss and lightning on the back of the hand. */
function back(s: Sculpt) {
	const top = (x: number, z: number) => handSurface(x, z, true);
	const [cx, cz] = [0.27, 0.005];
	for (let row = 0; row < 5; row++)
		for (let k = 0; k < 7; k++) {
			const x = 0.03 + row * 0.088;
			const z = ((k - 3 + (row % 2 ? 0.5 : 0)) / 3) * (0.115 + 0.02 * row);
			if (abs(z) > 0.185) continue;
			s.leaf(
				{
					base: v(x, top(x, z) + 0.004, z),
					along: v(1, 0.05, z * 0.35),
					face: v(-0.12, 1, z * 2.6),
					length: 0.125,
					width: 0.034,
					bend: -0.05,
					fold: 0.35,
					outline: (u) => (u < 0.55 ? 1 : 1 - ((u - 0.55) / 0.45) ** 1.6),
					rows: 9,
					columns: 4,
				},
				{
					color: (u, w) =>
						steel(0.2 + 0.45 * u + 0.4 * exp(-(((w - 0.5) / 0.09) ** 2))),
					pattern: surface.metal,
					gloss: 0.9,
					glow: (u) => 0.5 * u ** 6,
				},
			);
		}
	const y = top(cx, cz);
	for (const [r, lift, color, glow] of [
		[0.074, 0.018, steel(0.7), 0],
		[0.058, 0.026, 0xdfe6ff, 0.5],
	] as const)
		s.limb(
			Array.from({ length: 25 }, (_, i): Ring => {
				const a = (i / 24) * 2 * PI;
				return [cx + r * cos(a), y + lift, cz + r * sin(a), 0.0075];
			}),
			{ color, pattern: surface.metal, gloss: 0.9, glow },
			{ rows: 48, sides: 8, caps: [0, 0], up: v(0, 1, 0) },
		);
	s.blob(
		v(cx, y + 0.024, cz),
		v(0.047, 0.026, 0.047),
		{ color: 0x8f9cff, glow: 1.4, gloss: 1, pattern: surface.vein },
		12,
		18,
	);
	for (let k = 0; k < 7; k++) {
		const a = (k / 7) * 2 * PI + 0.2;
		vein(
			s,
			Array.from({ length: 9 }, (_, i) => {
				const r = 0.075 + i * 0.018;
				const b = a + (i % 2 ? 0.13 : -0.13) * (0.4 + hash(i + k * 5));
				const [x, z] = [cx + 1.25 * r * cos(b), cz + r * sin(b)];
				return v(x, top(x, Math.max(-0.2, Math.min(0.2, z))) + 0.017, z);
			}),
			0.0032,
		);
	}
}

/** Bracer and forearm. Its end is lost in the cloud. */
function arm(s: Sculpt) {
	s.limb(
		[
			[-0.02, 0, 0, 0.088, 0.13],
			[-0.3, 0, 0, 0.1, 0.13],
			[-0.8, 0, 0, 0.145, 0.165],
			[-1.35, 0, 0, 0.17, 0.18],
		],
		{ color: (u) => skin(0.55 - 0.3 * u), pattern: surface.metal, gloss: 0.5 },
		{ rows: 18, sides: 26, caps: [0, 0] },
	);
	for (let k = 0; k < 7; k++) {
		const x = -0.05 - 0.165 * k;
		const r = 0.108 + 0.013 * k;
		const cuff = (u: number, w: number, out = v(0, 0)) => {
			const a = w * 2 * PI;
			// Every cuff opens towards the hand in eleven points.
			const point = abs(((w * 11) % 1) - 0.5) * 2;
			const flare =
				r * (1 + 0.34 * u * u) + 0.012 * exp(-(((u - 0.3) / 0.08) ** 2));
			return out.set(
				x - 0.17 + u * (0.15 + 0.07 * (1 - point)),
				flare * cos(a),
				flare * 1.18 * sin(a),
			);
		};
		s.patch(
			11,
			88,
			(u, w, out) => {
				cuff(u, w, out);
			},
			{
				color: (u, w) =>
					steel(0.16 + 0.5 * u + 0.25 * (0.5 + 0.5 * cos(w * 22 * PI))),
				pattern: surface.metal,
				gloss: 0.9,
			},
			true,
		);
		s.limb(
			Array.from({ length: 89 }, (_, i): Ring => {
				const p = cuff(1, i / 88);
				return [p.x, p.y, p.z, 0.0045];
			}),
			{ color: light, pattern: surface.metal, gloss: 0.9, glow: 0.55 },
			{ rows: 120, sides: 5, caps: [0, 0], up: v(1, 0, 0) },
		);
		// Barbs sweep back along the arm.
		if (k % 2) continue;
		for (let i = 0; i < 5; i++) {
			const a = ((i - 2) / 5) * 3.6;
			const p = v(x - 0.1, r * 1.1 * cos(a), r * 1.3 * sin(a));
			s.limb(
				[
					[p.x, p.y, p.z, 0.028, 0.02],
					[p.x - 0.07, p.y * 1.45, p.z * 1.42, 0.018, 0.012],
					[p.x - 0.21, p.y * 1.75, p.z * 1.7, 0.001],
				],
				{
					color: (u) => steel(0.4 + 0.7 * u),
					pattern: surface.metal,
					gloss: 0.95,
					glow: (u) => 0.8 * u * u,
				},
				{ rows: 12, sides: 8, caps: [0, 0], up: v(0, -sin(a), cos(a)) },
			);
		}
	}
	for (let k = 0; k < 6; k++)
		vein(
			s,
			Array.from({ length: 24 }, (_, i) => {
				const x = -0.02 - i * 0.05;
				const a = k * 1.05 + (i % 2 ? 0.16 : -0.16) * (0.4 + hash(i + k * 7));
				const r = 0.112 + 0.078 * (i / 23);
				return v(x, r * 1.12 * cos(a), r * 1.34 * sin(a));
			}),
			0.007,
		);
}

export function judgeShape() {
	const s = new Sculpt();
	const { index } = judgeRig();
	sacredHand(s, {
		skin: (u) => skin(0.35 + 0.4 * u),
		bones: index,
		spread,
		fine: 1.25,
		gloss: 0.75,
	});
	gauntlet(s, index);
	s.bound(index.wrist, () => arm(s));
	return s.build();
}

/** Hoop with raised signs that turns round the finger. Its axis is +X and its radius 1. */
export function hoopShape() {
	const s = new Sculpt();
	const band = (r: number, x: number, w: number, glow: number) =>
		s.limb(
			Array.from({ length: 49 }, (_, i): Ring => {
				const a = (i / 48) * 2 * PI;
				return [x, r * cos(a), r * sin(a), w, w];
			}),
			{ color: light, pattern: surface.metal, gloss: 0.9, glow },
			{ rows: 96, sides: 7, caps: [0, 0], up: v(1, 0, 0) },
		);
	band(1, -0.15, 0.026, 0.4);
	band(1, 0.15, 0.026, 0.4);
	s.patch(
		96,
		3,
		(u, w, out) => {
			const a = u * 2 * PI;
			out.set(0.3 * w - 0.15, 0.985 * cos(a), 0.985 * sin(a));
		},
		{ color: 0x1b2050, pattern: surface.metal, gloss: 0.9, glow: 0.12 },
	);
	const signs = 14;
	for (let i = 0; i < signs; i++) {
		const a = (i / signs) * 2 * PI;
		// Strokes between the points of a small grid read as letters of an unknown script.
		const dot = (n: number) => {
			const h = Math.floor(hash(n) * 9);
			const [x, b] = [((h % 3) - 1) * 0.09, a + (Math.floor(h / 3) - 1) * 0.11];
			return v(x, 1.02 * cos(b), 1.02 * sin(b));
		};
		for (let k = 0; k < 4; k++) {
			const [p, q] = [dot(i * 11 + k), dot(i * 11 + k + 1)];
			if (p.distanceTo(q) < 0.02) continue;
			s.limb(
				[
					[p.x, p.y, p.z, 0.02],
					[(p.x + q.x) / 2, (p.y + q.y) * 0.503, (p.z + q.z) * 0.503, 0.024],
					[q.x, q.y, q.z, 0.014],
				],
				{ color: 0xe6eaff, glow: 1.5, gloss: 0.8 },
				{ rows: 5, sides: 5, caps: [0.02, 0.02] },
			);
		}
		if (i % 2) continue;
		for (const side of [1, -1])
			s.limb(
				[
					[side * 0.16, cos(a), sin(a), 0.045],
					[side * 0.42, 1.06 * cos(a), 1.06 * sin(a), 0.002],
				],
				{
					color: (u) => steel(0.6 + 0.5 * u),
					pattern: surface.metal,
					gloss: 0.95,
					glow: (u) => 0.8 * u,
				},
				{ rows: 6, sides: 6, caps: [0, 0], up: v(0, -sin(a), cos(a)) },
			);
	}
	return s.build();
}

/** A star of thunder: a cracked core under a crown of spikes. */
export function starShape() {
	const s = new Sculpt();
	s.blob(
		v(0, 0),
		v(0.4, 0.4, 0.4),
		{ color: 0xe8ecff, pattern: surface.smooth, gloss: 0.9, glow: 1.5 },
		14,
		20,
		(d) => 1 + 0.12 * abs(sin(d.x * 6)) * abs(sin(d.y * 7 + 1)),
	);
	for (let i = 0; i < 14; i++) {
		const y = 1 - (2 * (i + 0.5)) / 14;
		const f = Math.sqrt(1 - y * y);
		const d = v(f * cos(i * 2.4), y, f * sin(i * 2.4));
		const long = i % 3 ? 0.8 : 1.6;
		s.limb(
			[
				[d.x * 0.4, d.y * 0.4, d.z * 0.4, 0.1],
				[d.x * 0.7, d.y * 0.7, d.z * 0.7, 0.05],
				[d.x * long, d.y * long, d.z * long, 0.002],
			],
			{
				color: 0xe8ecff,
				gloss: 1,
				glow: 1.3,
			},
			{ rows: 8, sides: 5, caps: [0, 0], up: v(d.y, d.z, d.x) },
		);
	}
	return s.build();
}

/** A blade of glass that lightning melted out of the ground. It stands on the origin. */
export function glassShape() {
	const s = new Sculpt();
	for (let k = 0; k < 4; k++) {
		const a = k * 2.1;
		const tall = [1, 0.62, 0.48, 0.34][k];
		const foot = k ? 0.13 : 0;
		const lean = k ? 0.34 : 0.05;
		s.limb(
			[
				[foot * cos(a), -0.1, foot * sin(a), 0.1, 0.07],
				[
					(foot + lean * 0.4) * cos(a),
					tall * 0.45,
					(foot + lean * 0.4) * sin(a),
					0.115,
					0.075,
				],
				[
					(foot + lean * 0.75) * cos(a),
					tall * 0.8,
					(foot + lean * 0.75) * sin(a),
					0.062,
					0.04,
				],
				[(foot + lean) * cos(a), tall, (foot + lean) * sin(a), 0.002],
			],
			{
				color: (u, w) => steel(0.3 + 0.55 * u + 0.25 * sin(w * 19 + k)),
				pattern: surface.vein,
				gloss: 1,
				glow: (u) => 0.95 - 0.6 * u,
			},
			{ rows: 16, sides: 6, caps: [0, 0], up: v(0, 0, 1) },
		);
	}
	return s.build();
}
