import { Matrix4, Vector3 } from "three";
import { hash } from "../ultimate-palette";
import { celestialSword } from "./celestial-sword";
import {
	arm,
	bell,
	gilt,
	leg,
	light,
	mix,
	night,
	plate,
	type Studio,
	silk,
	v,
} from "./mirrored-selves-form";
import { aim, pair } from "./sculpt";
import { type Ring, spike, surface } from "./sculpt-brush";

const { PI, sin, cos, abs, min } = Math;
const at = (p: readonly number[]) => v(p[0], p[1], p[2]);

/** Direction of a resting arm, and the way its outer side faces. */
const down = at(arm.wrist).sub(at(arm.shoulder)).normalize();
const outer = new Vector3().crossVectors(v(1, 0), v(0, 0).sub(down));
/** Middle of the closed hand. */
const grip = at(arm.wrist).addScaledVector(down, 0.075);
/** Length of the sword, and the tip of its blade in the resting shape. */
const bladeScale = 1.22;
const guard = grip.clone().add(v(0.12, 0));
export const swordTip = guard.clone().add(v(0.76 * bladeScale, 0));
export const swordHeel = guard.clone().add(v(0.2, 0));

/** A point beside the arm: `t` along it from the shoulder, `r` out of it at `angle`. */
function beside(t: number, r: number, angle: number, out: Vector3) {
	return out
		.set(...arm.shoulder)
		.addScaledVector(down, t)
		.addScaledVector(outer, r * cos(angle))
		.add(v(r * sin(angle), 0));
}

export function arms(studio: Studio) {
	const { s, b, fine, n } = studio;
	pair(s, (side) => {
		const [shoulder, elbow, wrist] =
			side > 0
				? [b.shoulderR, b.elbowR, b.wristR]
				: [b.shoulderL, b.elbowL, b.wristL];
		const [a, e, w] = [at(arm.shoulder), at(arm.elbow), at(arm.wrist)];
		const along = (p: Vector3, q: Vector3, u: number, r: number): Ring => {
			const m = p.clone().lerp(q, u);
			return [m.x, m.y, m.z, r];
		};
		// Sleeve, gathered above the elbow.
		s.limb(
			[
				along(a, e, -0.1, 0.062),
				along(a, e, 0.25, 0.064),
				along(a, e, 0.6, 0.066),
				along(a, e, 0.92, 0.056),
				along(e, w, 0.12, 0.046),
			],
			{
				color: (u) => silk(0.15 + 0.75 * u),
				pattern: surface.cloth,
				cells: [2, 0.85],
				gloss: 0.3,
				bone: (u) =>
					u < 0.5
						? mix(b.chest, shoulder, u * 5)
						: mix(shoulder, elbow, (u - 0.74) / 0.22),
			},
			{
				rows: n(24),
				sides: n(20),
				caps: [0.1, 0],
				up: v(1, 0, 0),
				profile: (u, angle) =>
					1 +
					0.06 * u * sin(angle * 5 + u * 9) +
					0.05 * bell(u - 0.8, 0.12) * sin(u * 120),
			},
		);
		// Four plates close over the shoulder like the scales of a crab.
		for (let k = 0; k < 4; k++) {
			const from = -0.088 + 0.05 * k;
			const dome = (t: number) =>
				0.106 *
				(t < 0.02 ? Math.sqrt(Math.max(0, 1 - ((t - 0.02) / 0.118) ** 2)) : 1) *
				(1 - 0.05 * k);
			const edge = (u: number, angle: number, out: Vector3) => {
				const t = from + 0.066 * u;
				beside(
					t,
					dome(t) + 0.011 * u * u + 0.004 * bell(angle, 0.12),
					angle,
					out,
				);
				// Pointed in the middle of the lower edge.
				return out.addScaledVector(down, 0.02 * u * bell(angle, 0.45));
			};
			const wide = 1.72 - 0.12 * k;
			const bone = mix(b.chest, shoulder, 0.42 + 0.18 * k);
			s.patch(n(8), n(24), (u, q, out) => edge(u, (1 - 2 * q) * wide, out), {
				...plate,
				bone,
			});
			s.limb(
				Array.from({ length: 15 }, (_, i): Ring => {
					const p = edge(1, ((i / 14) * 2 - 1) * wide, v(0, 0));
					return [p.x, p.y, p.z, 0.0052];
				}),
				{ ...gilt, bone },
				{ rows: n(28), sides: 6, caps: [0.02, 0.02] },
			);
			if (!fine) continue;
			for (let i = 0; i < 7; i++)
				s.blob(
					edge(0.72, (i / 3 - 1) * wide * 0.84, v(0, 0)),
					v(0.0058, 0.0058, 0.0058),
					{ ...gilt, bone },
					4,
					7,
				);
		}
		// A crest stands on the shoulder.
		for (let k = 0; k < 3; k++)
			s.leaf(
				{
					base: beside(-0.05 + 0.03 * k, 0.09, 0, v(0, 0)),
					along: v(-0.5, 0.9 - 0.3 * k, 0.75),
					face: v(1, 0.3, 0),
					length: 0.13 - 0.022 * k,
					width: 0.02,
					curl: -0.16,
					fold: 0.6,
					outline: spike,
					rows: n(7),
				},
				{ ...gilt, bone: mix(b.chest, shoulder, 0.42) },
			);
		s.bound(elbow, () => {
			s.blob(e, v(0.054, 0.052, 0.054), plate, n(12), n(18));
			s.leaf(
				{
					base: e.clone().addScaledVector(outer, 0.045),
					along: v(-0.7, 0.2, 0.75),
					face: v(0, 1, 0.3),
					length: 0.1,
					width: 0.026,
					fold: 0.7,
					outline: spike,
					rows: n(6),
				},
				gilt,
			);
			// Vambrace: broad at the elbow, with a keel and a flared cuff.
			s.limb(
				[
					along(e, w, 0.1, 0.05),
					along(e, w, 0.35, 0.052),
					along(e, w, 0.7, 0.041),
					along(e, w, 0.88, 0.038),
					along(e, w, 1, 0.047),
				],
				{ ...plate, cells: [3, 2] },
				{
					rows: n(26),
					sides: n(22),
					caps: [0, 0],
					up: outer,
					profile: (u, angle) =>
						1 + 0.16 * bell(angle - PI, 0.2) * sin(PI * min(1, u * 1.05)),
				},
			);
			for (const u of [0.12, 0.42, 0.72, 0.99]) {
				const m = e.clone().lerp(w, u);
				const r = u < 0.5 ? 0.053 : u < 0.8 ? 0.042 : 0.049;
				s.limb(
					Array.from({ length: 13 }, (_, i): Ring => {
						const q = (i / 12) * PI * 2;
						const p = m
							.clone()
							.addScaledVector(outer, r * cos(q))
							.add(v(r * sin(q), 0));
						return [p.x, p.y, p.z, 0.0042];
					}),
					gilt,
					{ rows: n(26), sides: 5, caps: [0, 0], up: down },
				);
			}
			s.blob(
				e.clone().lerp(w, 0.42).addScaledVector(outer, 0.06),
				v(0.012, 0.018, 0.009),
				light,
				6,
				10,
			);
		});
		s.bound(wrist, () => {
			hand(studio, side);
			if (side > 0)
				s.placed(aim(guard, v(1, 0), v(0, 0, 1), bladeScale), () =>
					celestialSword(s, { fine, light: 0xd8f4ff }),
				);
		});
	});
}

/** Right hand: a fist round the grip. Left hand: two fingers point, the others fold. */
function hand({ s, fine, n }: Studio, side: number) {
	// X runs along the grip, Y back to the wrist and Z out of the back of the hand.
	const place = new Matrix4()
		.makeBasis(v(1, 0), down.clone().negate(), outer)
		.setPosition(grip);
	const glove = {
		color: night,
		pattern: surface.cloth,
		cells: [1, 0.85],
		gloss: 0.4,
	} as const;
	s.placed(place, () => {
		s.blob(v(-0.002, 0.03, 0.012), v(0.045, 0.045, 0.024), glove, n(9), n(14));
		for (let k = 0; k < 4; k++) {
			const x = 0.034 - 0.0225 * k;
			const points = side < 0 && k < 2;
			const r = 0.0112 - 0.0007 * k;
			const curl = Array.from({ length: 7 }, (_, i): Ring => {
				const a = 1.35 - (i / 6) * 4.1;
				return [x, 0.027 * sin(a) - 0.004, 0.027 * cos(a), r * (1 - 0.04 * i)];
			});
			const straight: Ring[] = [
				[x, 0.02, 0.018, r],
				[x * 0.8, -0.03, 0.02, r],
				[x * 0.6, -0.075, 0.016, r * 0.92],
				[x * 0.5, -0.115, 0.01, r * 0.75],
			];
			s.limb(points ? straight : curl, glove, {
				rows: n(12),
				sides: n(8),
				caps: [0.08, 0.1],
				up: v(1, 0, 0),
			});
			// A small plate covers every knuckle.
			if (fine)
				for (let i = 0; i < 2; i++) {
					const a = 1.0 - 1.15 * i;
					const p = points
						? v(x * (1 - 0.2 * i), 0.005 - 0.045 * i, 0.03)
						: v(x, 0.036 * sin(a) - 0.004, 0.036 * cos(a));
					s.blob(p, v(0.0105, 0.0135, 0.0085), plate, 6, 9);
				}
		}
		s.limb(
			[
				[0.03, 0.035, -0.004, 0.0125],
				[0.048, 0.012, -0.022, 0.0122],
				[0.038, -0.006, -0.036, 0.0105],
			],
			glove,
			{ rows: n(9), sides: n(8), caps: [0.1, 0.12], up: v(1, 0, 0) },
		);
		for (let k = 0; k < 3; k++)
			s.patch(
				n(4),
				n(10),
				(u, w, out) => {
					const x = (w - 0.5) * (0.094 - 0.006 * k);
					out.set(
						-x,
						0.072 - 0.022 * k - 0.028 * u,
						0.033 + 0.006 * u - 6 * x * x + 0.002 * k,
					);
				},
				k === 1 ? gilt : plate,
			);
	});
}

export function legs({ s, b, fine, n }: Studio) {
	pair(s, (side) => {
		const [thigh, knee, ankle] =
			side > 0 ? [b.thighR, b.kneeR, b.ankleR] : [b.thighL, b.kneeL, b.ankleL];
		const [h, k, a] = [at(leg.thigh), at(leg.knee), at(leg.ankle)];
		const ring = (
			p: Vector3,
			q: Vector3,
			u: number,
			r: number,
			x = 0,
		): Ring => {
			const m = p.clone().lerp(q, u);
			return [m.x + x, m.y, m.z, r];
		};
		// Full trousers, gathered into the greaves.
		s.limb(
			[
				ring(h, k, -0.06, 0.088),
				ring(h, k, 0.25, 0.096),
				ring(h, k, 0.55, 0.092),
				ring(h, k, 0.85, 0.076),
				ring(k, a, 0.1, 0.062),
				ring(k, a, 0.3, 0.05),
			],
			{
				color: (u) => silk(0.35 + 0.6 * u),
				pattern: surface.cloth,
				cells: [3, 0.85],
				gloss: 0.25,
				bone: (u) => mix(thigh, knee, (u - 0.62) / 0.2),
			},
			{
				rows: n(34),
				sides: n(24),
				caps: [0.06, 0],
				up: v(1, 0, 0),
				profile: (u, angle) =>
					1 +
					0.05 * sin(angle * 4 + u * 10) * u +
					0.035 * sin(u * 60 + angle) * bell(u - 0.72, 0.2),
			},
		);
		s.bound(knee, () => {
			// Greave with a keel down the shin.
			s.limb(
				[
					ring(k, a, 0.06, 0.064),
					ring(k, a, 0.28, 0.065, -0.006),
					ring(k, a, 0.55, 0.056, -0.004),
					ring(k, a, 0.82, 0.044),
					ring(k, a, 0.95, 0.05),
				],
				{ ...plate, cells: [3, 2] },
				{
					rows: n(30),
					sides: n(24),
					caps: [0, 0],
					up: v(1, 0, 0),
					profile: (u, angle) =>
						1 +
						0.17 * bell(angle - PI, 0.2) * (1 - 0.4 * u) +
						0.03 * bell(abs(angle - PI) - 0.75, 0.1),
				},
			);
			for (const [u, r] of [
				[0.07, 0.067],
				[0.5, 0.06],
				[0.94, 0.052],
			]) {
				const m = k.clone().lerp(a, u);
				s.limb(
					Array.from({ length: 13 }, (_, i): Ring => {
						const q = (i / 12) * PI * 2;
						return [
							m.x + r * cos(q) * 1.02,
							m.y + 0.014 * cos(q),
							m.z + r * sin(q),
							0.0048,
						];
					}),
					gilt,
					{ rows: n(26), sides: 5, caps: [0, 0] },
				);
			}
		});
		// Knee cop: a boss between two fans.
		s.bound(mix(thigh, knee, 0.55), () => {
			s.blob(
				k.clone().add(v(0.03, 0.005)),
				v(0.052, 0.066, 0.056),
				plate,
				n(12),
				n(18),
				(d) => 1 + 0.1 * bell(d.z, 0.16) * Math.max(0, d.x),
			);
			if (fine) {
				s.blob(
					k.clone().add(v(0.085, 0.006)),
					v(0.008, 0.016, 0.013),
					light,
					6,
					10,
				);
				for (const z of [1, -1])
					for (let i = 0; i < 5; i++)
						s.leaf(
							{
								base: k.clone().add(v(0.03, 0.005, 0.044 * z)),
								along: v(0.25 - 0.3 * i, 0.9 - 0.42 * i, 0.42 * z),
								face: v(0.2, 0, z),
								length: 0.062,
								width: 0.0135,
								fold: 0.6,
								rows: 4,
							},
							gilt,
						);
			}
		});
		s.bound(ankle, () => {
			const { x, z } = a;
			// Boot of overlapping plates with a raised toe.
			s.limb(
				[
					[x - 0.075, 0.042, z, 0.026, 0.03],
					[x - 0.045, 0.055, z, 0.05, 0.04],
					[x + 0.005, 0.066, z, 0.064, 0.042],
					[x + 0.07, 0.044, z + 0.004, 0.042, 0.047],
					[x + 0.135, 0.03, z + 0.006, 0.028, 0.044],
					[x + 0.2, 0.034, z + 0.002, 0.013, 0.02],
				],
				plate,
				{
					rows: n(30),
					sides: n(20),
					caps: [0.08, 0.05],
					lift: (u, angle) =>
						// Flat underneath, stepped plates on top.
						(cos(angle) > 0 ? 0.012 * cos(angle) : 0) +
						(u > 0.5 && cos(angle) < 0
							? 0.006 * abs(sin(u * 26)) * -cos(angle)
							: 0),
				},
			);
			s.limb(
				[
					[x - 0.078, 0.012, z, 0.012, 0.03],
					[x, 0.01, z, 0.011, 0.04],
					[x + 0.08, 0.01, z + 0.004, 0.011, 0.05],
					[x + 0.17, 0.014, z + 0.004, 0.01, 0.032],
				],
				{ color: night, gloss: 0.3 },
				{ rows: n(12), sides: n(8), caps: [0.1, 0.1] },
			);
			if (fine)
				for (const q of [1, -1])
					for (let i = 0; i < 3; i++)
						s.leaf(
							{
								base: v(x - 0.02, 0.1 + 0.012 * i, z + 0.036 * q),
								along: v(-1, 0.55 - 0.32 * i, 0.38 * q),
								face: v(0.1, 0.1, q),
								length: 0.11 - 0.018 * i,
								width: 0.0125,
								fold: 0.5,
								rows: 5,
							},
							{ ...gilt, seed: hash(i) },
						);
		});
	});
}
