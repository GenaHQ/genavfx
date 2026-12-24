import { Vector3 } from "three";
import { type Joint, rig } from "./figure";
import { aim, type Sculpt } from "./sculpt";
import {
	type Binding,
	type Brush,
	type Ring,
	ramp,
	surface,
} from "./sculpt-brush";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
const bell = (x: number, width: number) => Math.exp(-((x / width) ** 2));
const smooth = (a: number, b: number, x: number) => {
	const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
	return u * u * (3 - 2 * u);
};

/** Thumb, index, middle, ring and little finger of a right hand. */
const fingers = [
	{ name: "thumb", at: [0.12, -0.03, -0.12], long: 0.43, thick: 0.057 },
	{ name: "index", at: [0.53, 0, -0.152], long: 0.4, thick: 0.047 },
	{ name: "middle", at: [0.555, 0.004, -0.05], long: 0.45, thick: 0.049 },
	{ name: "ring", at: [0.54, 0, 0.052], long: 0.415, thick: 0.046 },
	{ name: "little", at: [0.5, -0.006, 0.146], long: 0.325, thick: 0.04 },
] as const;
type Finger = (typeof fingers)[number]["name"];
const splay = [0, -0.1, -0.025, 0.05, 0.15];
/** Joints as fractions of a finger's length. */
const joints = [0, 0.46, 0.75];

/** Frame of a finger: +X towards the tip, +Y out of the nail. */
function frame(i: number, spread: number) {
	const [x, y, z] = fingers[i].at;
	if (i === 0)
		return aim(
			v(x, y, z),
			v(0.76 - 0.2 * spread, -0.12, -0.5 - 0.34 * spread),
			v(-0.35, 0.72, -0.6),
		);
	const a = splay[i] * (0.35 + 1.5 * spread);
	return aim(v(x, y, z), v(Math.cos(a), 0, Math.sin(a)), v(0, 1, 0));
}

/** Joints of an open hand, for a rig that bends it. */
export function handRig(spread = 0.6) {
	type Name = "palm" | "wrist" | `${Finger}${0 | 1 | 2}`;
	const skeleton = {
		palm: { at: [0, 0, 0] },
		// Carries the forearm, so that the hand can bend back.
		wrist: { parent: "palm", at: [-0.04, 0, 0] },
	} as unknown as Record<Name, Joint>;
	for (const [i, { name, long }] of fingers.entries())
		for (const k of [0, 1, 2] as const) {
			const p = v(joints[k] * long, 0).applyMatrix4(frame(i, spread));
			skeleton[`${name}${k}`] = {
				parent: k ? `${name}${(k - 1) as 0 | 1}` : "palm",
				at: [p.x, p.y, p.z],
			};
		}
	return rig(skeleton);
}

export interface HandOptions {
	/** Bend of the thumb and fingers: 0 is straight and 1 a fist. */
	curl?: readonly number[];
	spread?: number;
	/** Bones of `handRig`. Without them the whole hand follows the current bone. */
	bones?: ReturnType<typeof handRig>["index"];
	/** Multiplies the resolution. Hands seen from afar need little. */
	fine?: number;
	skin: Brush["color"];
	gloss?: number;
	glow?: number;
	/** Rings, a jewelled chain on the back and the wheel of the law in the palm. */
	jewels?: boolean;
}

/** Half-width of the palm and its thickness at a distance from the wrist. */
const wide = (x: number) =>
	0.132 + 0.092 * smooth(-0.02, 0.32, x) - 0.02 * smooth(0.46, 0.6, x);
const thick = (x: number) =>
	0.088 - 0.012 * smooth(0.2, 0.42, x) - 0.024 * smooth(0.44, 0.6, x);
const knuckles = fingers.slice(1).map(({ at }) => at);

/** Surface of the palm below and of the back above a point of the hand's plane. */
export function handSurface(x: number, z: number, back: boolean) {
	const flat =
		thick(x) *
		Math.max(0, 1 - Math.min(1, Math.abs(z) / wide(x)) ** 3.2) ** 0.5;
	if (back) {
		let y = flat;
		for (const [kx, , kz] of knuckles) {
			const line = kz * (0.35 + (0.65 * x) / kx);
			y += 0.02 * bell(x - kx, 0.045) * bell(z - kz, 0.04);
			y += 0.007 * bell(z - line, 0.014) * smooth(0.12, 0.3, x);
		}
		return y;
	}
	let y = flat;
	y += 0.066 * bell(x - 0.2, 0.135) * bell(z + 0.125, 0.08);
	y += 0.044 * bell(x - 0.19, 0.17) * bell(z - 0.13, 0.075);
	y -= 0.02 * bell(x - 0.34, 0.11) * bell(z, 0.09);
	for (const [kx, , kz] of knuckles)
		y += 0.026 * bell(x - kx + 0.045, 0.05) * bell(z - kz, 0.045);
	return -y;
}

function palm(s: Sculpt, brush: Brush, fine: number, bones?: Binding) {
	s.patch(
		Math.round(34 * fine),
		Math.round(44 * fine),
		(u, w, out) => {
			const x = -0.06 + 0.665 * u;
			const a = w * Math.PI * 2;
			const side = Math.sin(a);
			const z = wide(x) * Math.sign(side) * Math.abs(side) ** 0.72;
			const back = Math.cos(a) < 0;
			const end = Math.sqrt(1 - Math.max(0, (u - 0.9) / 0.1) ** 2);
			const y = handSurface(x, z, back);
			// The edge keeps a little thickness, so that the outline stays round.
			const edge = (back ? 1 : -1) * thick(x) * 0.34 * Math.abs(Math.cos(a));
			out.set(x, (Math.abs(y) > Math.abs(edge) ? y : edge) * end, z);
		},
		{ ...brush, bone: bones },
		true,
	);
}

function finger(s: Sculpt, i: number, options: HandOptions, brush: Brush) {
	const { spread = 0.6, bones, fine = 1, jewels } = options;
	const { name, long, thick } = fingers[i];
	const bend = options.curl?.[i] ?? 0;
	const bone = (x: number): Binding => {
		if (!bones) return 0;
		const f = x / long;
		const j = [0, 1, 2].map((k) => bones[`${name}${k as 0 | 1 | 2}`]);
		if (f < 0.2) return [bones.palm, j[0], smooth(-0.1, 0.12, f)];
		if (f < 0.61) return [j[0], j[1], smooth(0.38, 0.54, f)];
		return [j[1], j[2], smooth(0.68, 0.82, f)];
	};
	const radius = (f: number) => thick * (1.06 - 0.2 * f - 0.05 * f * f);
	const start = i ? -0.05 : -0.14;
	const rings: Ring[] = [];
	for (let k = 0; k <= 8; k++) {
		const x = start + ((long - start) * k) / 8;
		const r = radius(Math.max(0, x / long)) * (i || x > 0.05 ? 1 : 1.16);
		rings.push([x, 0, 0, r, r * 1.05]);
	}
	const build = () => {
		s.limb(
			rings,
			{
				...brush,
				bone: bones && ((u) => bone(start + (long - start) * u)),
			},
			{
				rows: Math.round(42 * fine),
				sides: Math.round(20 * fine),
				caps: [0, 0.1],
				profile: (u, a) => {
					const f = (start + (long - start) * u) / long;
					const under = Math.max(0, Math.cos(a)),
						over = Math.max(0, -Math.cos(a));
					let r = 1;
					for (const j of joints.slice(1)) {
						r += 0.1 * bell(f - j, 0.045) * over;
						r -= 0.13 * bell(f - j, 0.02) * under;
					}
					r += 0.09 * under * (bell(f - 0.25, 0.12) + bell(f - 0.61, 0.08));
					r += 0.12 * under * bell(f - 0.88, 0.07);
					return r - 0.1 * over * bell(f - 0.95, 0.07);
				},
			},
		);
		// Nail. Too small to see on a distant hand.
		if (fine > 0.3)
			s.patch(
				Math.round(8 * fine),
				Math.round(10 * fine),
				(u, w, out) => {
					const f = 0.845 + 0.145 * u;
					const r =
						radius(f) * Math.sqrt(1 - Math.max(0, (f - 0.9) / 0.13) ** 2);
					const a = (2 * w - 1) * 0.92 * Math.min(1, 0.6 + 2.4 * u);
					out.set(
						f * long,
						r * (0.94 * Math.cos(a) + 0.09),
						r * 1.02 * Math.sin(a),
					);
				},
				{
					color: 0xffdf95,
					pattern: surface.smooth,
					gloss: 1,
					glow: (options.glow ?? 0) + 0.06,
					bone: bones?.[`${name}2`],
				},
			);
		if (jewels) {
			const at = i ? 0.24 : 0.3;
			s.limb(
				[-0.045, -0.02, 0.02, 0.045].map((d, k): Ring => {
					const r = radius(at) * (k % 3 ? 1.2 : 1.1);
					return [(at + d) * long, 0, 0, r, r];
				}),
				{
					color: 0xffcf5a,
					pattern: surface.metal,
					gloss: 0.8,
					bone: bones?.[`${name}0`],
				},
				{ rows: 8, sides: Math.round(20 * fine), caps: [0, 0] },
			);
			s.blob(
				v(at * long, radius(at) * 1.24),
				v(0.02, 0.014, 0.017),
				{
					color: 0xff3a2c,
					glow: 0.9,
					gloss: 1,
					bone: bones?.[`${name}0`],
				},
				6,
				8,
			);
		}
	};
	s.placed(frame(i, spread), () => {
		if (!bend) return build();
		s.warped((p) => {
			const f = p.x / long;
			for (const [k, angle] of [
				[2, 1.05],
				[1, 1.7],
				[0, i ? 1.4 : 0.5],
			] as const) {
				const w = smooth(joints[k] - 0.1, joints[k] + 0.1, f);
				const a = -bend * angle * w;
				const [x, y] = [p.x - joints[k] * long, p.y + thick * 0.3];
				p.x = joints[k] * long + x * Math.cos(a) - y * Math.sin(a);
				p.y = -thick * 0.3 + x * Math.sin(a) + y * Math.cos(a);
			}
		}, build);
	});
}

const gold = ramp(0xa8670f, 0xffc94d, 0xfff0b8);

function regalia(s: Sculpt) {
	// Medallion with a double row of petals on the back of the hand.
	const [cx, cz] = [0.3, 0];
	const top = (x: number, z: number) => handSurface(x, z, true);
	for (const [count, long, lift] of [
		[12, 0.1, 0.004],
		[8, 0.066, 0.016],
	])
		for (let i = 0; i < count; i++) {
			const a = ((i + (lift > 0.01 ? 0.5 : 0)) / count) * Math.PI * 2;
			const [c, d] = [Math.cos(a), Math.sin(a)];
			const base = v(cx + 0.026 * c, 0, cz + 0.026 * d);
			base.y = top(base.x, base.z) + lift + 0.006;
			s.leaf(
				{
					base,
					along: v(c, -0.03, d),
					face: v(0, 1, 0),
					length: long,
					width: 0.021,
					bend: 0.1,
					fold: 0.5,
					rows: 6,
				},
				{
					color: gold,
					pattern: surface.metal,
					gloss: 0.85,
					glow: (u) => 0.3 * u,
				},
			);
		}
	s.blob(
		v(cx, top(cx, cz) + 0.022, cz),
		v(0.03, 0.02, 0.03),
		{ color: 0xff4a30, glow: 1.2, gloss: 1 },
		10,
		14,
	);
	// Strings of beads run to the finger rings and to the bracelet.
	const ends = [
		...fingers.slice(1).map(({ long }, i) => {
			const p = v(0.2 * long, 0).applyMatrix4(frame(i + 1, 0.6));
			return [Math.min(p.x, 0.575), p.z];
		}),
		[0.01, -0.07],
		[0.01, 0.07],
	];
	for (const [ex, ez] of ends)
		for (let k = 1; k < 13; k++) {
			const u = k / 12;
			const [x, z] = [cx + (ex - cx) * u, cz + (ez - cz) * u];
			if (Math.hypot(x - cx, z - cz) < 0.085) continue;
			s.blob(
				v(x, top(x, z) + 0.006, z),
				v(0.0088, 0.0088, 0.0088),
				{ color: 0xffd768, pattern: surface.metal, gloss: 0.9 },
				4,
				6,
			);
		}
	// The wheel of the law turns in the palm.
	const under = (x: number, z: number) => handSurface(x, z, false) - 0.007;
	const light: Brush = { color: 0xfff0a0, glow: 1.5, gloss: 0.6 };
	const [wx, wz] = [0.33, 0.012];
	const tube = (points: number[][], r: number) =>
		s.limb(
			points.map(([x, z]): Ring => [x, under(x, z), z, r]),
			light,
			{ rows: points.length * 2, sides: 6, caps: [0, 0] },
		);
	for (const [r, w] of [
		[0.112, 0.0058],
		[0.092, 0.0032],
		[0.026, 0.0045],
	])
		tube(
			Array.from({ length: 33 }, (_, i) => {
				const a = (i / 32) * Math.PI * 2;
				return [wx + r * Math.cos(a), wz + r * Math.sin(a)];
			}),
			w,
		);
	for (let i = 0; i < 8; i++) {
		const [c, d] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)];
		tube(
			[0.026, 0.058, 0.09].map((r) => [wx + r * c, wz + r * d]),
			0.004,
		);
	}
	// Heart, head and life lines.
	for (const line of [
		[
			[0.42, 0.2],
			[0.455, 0.13],
			[0.468, 0.05],
			[0.478, -0.04],
			[0.51, -0.11],
		],
		[
			[0.27, 0.19],
			[0.225, 0.13],
			[0.2, 0.09],
		],
		[
			[0.41, -0.2],
			[0.4, -0.15],
			[0.18, -0.045],
			[0.1, -0.035],
			[0.03, -0.045],
		],
	])
		tube(line, 0.0034);
}

export function sacredHand(s: Sculpt, options: HandOptions) {
	const { skin, gloss = 0.55, glow = 0, bones, fine = 1, jewels } = options;
	const brush: Brush = { color: skin, pattern: surface.metal, gloss, glow };
	palm(s, brush, fine, bones?.palm);
	for (let i = 0; i < fingers.length; i++) finger(s, i, options, brush);
	if (jewels) s.bound(bones?.palm ?? 0, () => regalia(s));
}
