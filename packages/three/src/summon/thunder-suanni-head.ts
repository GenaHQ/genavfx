import { Color, Vector3 } from "three";
import { fang } from "./imperial-dragon-head";
import { type Flank, type Muscle, muscleMesh } from "./muscle-field";
import { type Hide, pair, type Sculpt } from "./sculpt";
import { ramp, surface } from "./sculpt-brush";
import type { SuanniBones } from "./thunder-suanni-body";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
/** The middle of the skull. Everything on the head is measured from here. */
const skull = v(1.4, 1.62);
type Point = readonly [number, number, number];
const on = ([x, y, z]: Point): Point => [x + skull.x, y + skull.y, z];
const near = (x: number, y: number, z = 0) => v(x + skull.x, y + skull.y, z);
const ball = (at: Point, radius: number) => [...on(at), radius] as const;

const ivory = ramp(0xd9b06a, 0xfff3d0, 0xffffff);
/** A smooth tooth. */
const tooth = (
	s: Sculpt,
	from: Vector3,
	to: Vector3,
	radius: number,
	hook = v(0, 0),
) => fang(s, from, to, radius, hook, ivory, 0.05, surface.smooth);

/** Two muscles, one on each side. */
const both = (build: (side: 1 | -1) => Muscle): Muscle[] => [
	build(1),
	build(-1),
];

function upper(bone: number): Muscle[] {
	const hair = { bone, comb: [-1, 0.25, 0], fur: 0.022 } as const;
	const cheek = { ...hair, comb: [-1, -0.5, 0], fur: 0.045 } as const;
	const soft = { ...hair, comb: [-0.6, -0.5, 0], fur: 0.01 } as const;
	return [
		{ ...hair, at: on([-0.05, 0.03, 0]), radii: [0.28, 0.25, 0.29] },
		...both((s) => ({
			...cheek,
			at: on([0.04, -0.07, 0.19 * s]),
			radii: [0.18, 0.17, 0.12],
			blend: 0.09,
		})),
		// Brows like two fists, with a deep crease between them.
		...both((s) => ({
			...soft,
			at: on([0.19, 0.162, 0.118 * s]),
			radii: [0.115, 0.06, 0.1],
			pitch: -0.32,
			blend: 0.045,
		})),
		{
			...soft,
			from: ball([0.12, 0.12, 0], 0.115),
			to: ball([0.36, 0.045, 0], 0.095),
			wide: 1.25,
			blend: 0.06,
		},
		// Folds of the snarl across the bridge of the nose.
		...[0.2, 0.265, 0.325].map(
			(x, i): Muscle => ({
				...soft,
				fur: 0.004,
				from: ball([x, 0.15 - 0.045 * i, -0.075], 0.021),
				to: ball([x, 0.15 - 0.045 * i, 0.075], 0.021),
				blend: 0.02,
			}),
		),
		// A muzzle as broad as the skull, flat in front.
		{
			...soft,
			at: on([0.27, -0.06, 0]),
			radii: [0.19, 0.125, 0.215],
			blend: 0.06,
		},
		...both((s) => ({
			...soft,
			at: on([0.37, -0.085, 0.105 * s]),
			radii: [0.115, 0.092, 0.115],
			blend: 0.03,
		})),
		// The lip lifts off the great teeth.
		...both((s) => ({
			...soft,
			fur: 0.004,
			from: ball([0.44, -0.135, 0.07 * s], 0.03),
			to: ball([0.2, -0.165, 0.2 * s], 0.032),
			blend: 0.03,
		})),
		// Nose: a wide bulb between two flaring wings.
		{
			...soft,
			fur: 0,
			at: on([0.452, 0.022, 0]),
			radii: [0.05, 0.043, 0.062],
			blend: 0.03,
		},
		...both((s) => ({
			...soft,
			fur: 0,
			at: on([0.436, 0.008, 0.07 * s]),
			radii: [0.046, 0.036, 0.042],
			blend: 0.018,
		})),
		...both((s) => ({
			...soft,
			fur: 0,
			carve: true,
			at: on([0.484, -0.006, 0.055 * s]),
			radii: [0.026, 0.017, 0.024],
			blend: 0.012,
		})),
		// Small round ears that stand out of the mane.
		...both((s) => ({
			...hair,
			comb: [-0.2, 1, 0.3 * s],
			at: on([-0.02, 0.235, 0.29 * s]),
			radii: [0.05, 0.1, 0.075],
			pitch: 0.2,
			blend: 0.04,
		})),
		...both((s) => ({
			...hair,
			carve: true,
			at: on([0.035, 0.25, 0.305 * s]),
			radii: [0.05, 0.07, 0.048],
			pitch: 0.2,
			blend: 0.014,
		})),
		...both((s) => ({
			...soft,
			carve: true,
			at: on([0.262, 0.088, 0.142 * s]),
			radii: [0.06, 0.05, 0.058],
			blend: 0.03,
		})),
		// Lids that fall towards the nose.
		...both((s) => ({
			...soft,
			fur: 0.003,
			from: ball([0.302, 0.104, 0.086 * s], 0.025),
			to: ball([0.212, 0.142, 0.205 * s], 0.027),
			blend: 0.02,
		})),
		...both((s) => ({
			...soft,
			fur: 0.003,
			from: ball([0.29, 0.043, 0.1 * s], 0.018),
			to: ball([0.198, 0.056, 0.2 * s], 0.021),
			blend: 0.018,
		})),
		// The roof of the mouth.
		{
			...soft,
			fur: 0,
			carve: true,
			at: on([0.2, -0.235, 0]),
			radii: [0.255, 0.095, 0.165],
			blend: 0.02,
		},
	];
}

function lower(bone: number): Muscle[] {
	const hair = { bone, comb: [-1, -0.5, 0], fur: 0.02 } as const;
	return [
		...both((s) => ({
			...hair,
			from: ball([-0.06, -0.17, 0.19 * s], 0.066),
			to: ball([0.3, -0.255, 0.095 * s], 0.055),
			blend: 0.06,
		})),
		{ ...hair, at: on([0.14, -0.285, 0]), radii: [0.2, 0.045, 0.13] },
		// A square chin that juts out.
		{
			...hair,
			at: on([0.36, -0.262, 0]),
			radii: [0.075, 0.062, 0.115],
			blend: 0.05,
		},
		{
			...hair,
			fur: 0,
			carve: true,
			at: on([0.18, -0.195, 0]),
			radii: [0.235, 0.055, 0.115],
			blend: 0.02,
		},
	];
}

const gold = new Color(0xeda423),
	bronze = new Color(0xa85208),
	cream = new Color(0xffeab8),
	dark = new Color(0x1c0a06),
	flesh = new Color(0x8c1c1a),
	ear = new Color(0xc9654a),
	nose = new Color(0x3a0f0c),
	paint = new Color();
const smooth = (a: number, b: number, x: number) => {
	const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

function face({ position, normal, fur, hollow }: Flank): Hide {
	const [x, y, z] = [position.x - skull.x, position.y - skull.y, position.z];
	const side = Math.abs(z);
	paint.copy(gold).lerp(bronze, 0.5 * smooth(0.1, 0.26, y));
	// Cream round the muzzle and under the eyes, dark in the folds of the nose.
	const muzzle = smooth(0.17, 0.3, x) * smooth(0.05, -0.02, y);
	paint.lerp(cream, 0.85 * muzzle);
	paint.lerp(cream, 0.6 * smooth(0.02, -0.06, y) * smooth(0.12, 0.2, side));
	const bridge = x > 0.15 && y > 0.03 && side < 0.11;
	if (bridge) paint.lerp(bronze, 0.65 * smooth(0.55, 0.95, normal.x));
	const eye = Math.hypot(x - 0.262, (y - 0.088) * 1.25, side - 0.142);
	const lid = 1 - smooth(0.07, 0.094, eye);
	paint.lerp(dark, 0.92 * lid);
	const mouth = hollow && y < -0.12;
	const cup = hollow && y > 0.18;
	const snout = x > 0.4 && Math.hypot((y - 0.01) / 0.055, side / 0.118) < 1;
	const lips = (1 - smooth(-0.158, -0.138, y)) * smooth(0.02, 0.1, x);
	if (mouth) paint.copy(flesh);
	else if (cup) paint.copy(ear);
	else if (snout) paint.copy(nose);
	else paint.lerp(dark, 0.9 * lips);
	return {
		color: paint,
		pattern: surface.fur,
		side: 0.5,
		glow: 0.02,
		gloss: mouth || snout ? 0.85 : 0.3,
		fur: mouth || snout || lid > 0.3 ? 0 : fur,
	};
}

function chin({ position, hollow, fur }: Flank): Hide {
	const y = position.y - skull.y;
	const mouth = hollow || y > -0.2;
	paint.copy(mouth ? flesh : cream);
	return {
		color: paint,
		pattern: surface.fur,
		side: 0.5,
		gloss: mouth ? 0.85 : 0.25,
		fur: mouth ? 0 : fur,
	};
}

function features(s: Sculpt, bone: number) {
	s.bound(bone, () =>
		pair(s, () => {
			// Round, bulging eyes full of lightning.
			const eye = near(0.222, 0.092, 0.137);
			const gaze = v(0.86, 0.02, 0.5).normalize();
			const across = new Vector3().crossVectors(v(0, 1, 0), gaze).normalize();
			const up = new Vector3().crossVectors(gaze, across);
			const r = 0.058;
			s.blob(eye, v(r, r, r), { color: 0xffd45a, gloss: 1, glow: 0.5 }, 14, 18);
			s.patch(
				14,
				22,
				(u, w, out) => {
					const [q, a] = [u * 0.62, w * Math.PI * 2];
					out
						.copy(eye)
						.addScaledVector(across, 1.035 * r * q * Math.cos(a))
						.addScaledVector(up, 1.035 * r * q * Math.sin(a))
						.addScaledVector(gaze, 1.035 * r * Math.sqrt(1 - q * q));
				},
				{ color: 0x46b4ff, pattern: surface.iris, glow: 1.5, gloss: 1 },
			);
			// Upper row: a great fang, cheek teeth behind it and small teeth in front.
			tooth(
				s,
				near(0.385, -0.13, 0.088),
				near(0.395, -0.315, 0.078),
				0.031,
				v(0.028, 0),
			);
			for (let i = 0; i < 5; i++)
				tooth(
					s,
					near(0.315 - i * 0.05, -0.145, 0.125 + 0.011 * i),
					near(0.315 - i * 0.05, -0.218 + 0.006 * i, 0.12 + 0.011 * i),
					0.022,
				);
			for (let i = 0; i < 3; i++)
				tooth(
					s,
					near(0.432 - 0.006 * i, -0.135, 0.012 + 0.022 * i),
					near(0.438 - 0.006 * i, -0.185, 0.012 + 0.022 * i),
					0.0125,
				);
		}),
	);
}

function jaw(s: Sculpt, bone: number) {
	s.bound(bone, () => {
		// The tongue curls up at the tip.
		s.limb(
			[
				[...near(-0.03, -0.215).toArray(), 0.022, 0.075],
				[...near(0.12, -0.21).toArray(), 0.024, 0.08],
				[...near(0.26, -0.195).toArray(), 0.021, 0.068],
				[...near(0.36, -0.155).toArray(), 0.014, 0.045],
				[...near(0.4, -0.115).toArray(), 0.006, 0.02],
			],
			{ color: 0xf0605c, pattern: surface.flesh, gloss: 0.9 },
			{
				rows: 22,
				sides: 16,
				profile: (_, a) => 1 - 0.35 * Math.max(0, -Math.cos(a)) ** 12,
			},
		);
		pair(s, () => {
			tooth(
				s,
				near(0.365, -0.225, 0.075),
				near(0.392, -0.07, 0.082),
				0.028,
				v(0.02, 0),
			);
			for (let i = 0; i < 5; i++)
				tooth(
					s,
					near(0.29 - i * 0.05, -0.222, 0.092 + 0.014 * i),
					near(0.29 - i * 0.05, -0.158, 0.092 + 0.014 * i),
					0.02,
				);
			for (let i = 0; i < 3; i++)
				tooth(
					s,
					near(0.41, -0.222, 0.01 + 0.019 * i),
					near(0.418, -0.178, 0.01 + 0.019 * i),
					0.0105,
				);
		});
	});
}

/** A temple lion's head: fists of brows, a nose like a bulb and a square, toothed mouth. */
export function suanniHead(s: Sculpt, { head, jaw: hinge }: SuanniBones) {
	s.cover(muscleMesh(upper(head), 0.0178), face);
	s.cover(muscleMesh(lower(hinge), 0.0185), chin);
	features(s, head);
	jaw(s, hinge);
}
