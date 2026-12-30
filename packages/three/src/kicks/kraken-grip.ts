import { Color, Matrix4, type Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { figure } from "../summon/figure";
import { muscleMesh } from "../summon/muscle-field";
import { type Hide, pair, Sculpt } from "../summon/sculpt";
import { ramp, surface } from "../summon/sculpt-brush";
import { chain } from "./chain";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, kickLight, stand, v } from "./kick-kit";
import { ripples } from "./kick-marks";

const look: KickLook = {
	tint: 0x7a4dff,
	hot: 0x7fffe6,
	rim: 0xcbb8ff,
	petals: 10,
};
const joints = 16,
	long = 5.4,
	arms = 7;
const spine = () => chain(joints, long);
const skin = ramp(0x1a0f45, 0x4a28b0, 0x9a5cf0, 0xe9b8ff);
/** Half of the thickness of an arm. The tip is at 0 and the root at 1. */
const thick = (u: number) => 0.02 + 0.33 * u ** 0.85;

/** An arm of a sea monster with two rows of suckers below. */
function armShape() {
	const s = new Sculpt(),
		{ bind } = spine();
	s.limb(
		Array.from(
			{ length: 12 },
			(_, i) =>
				[-(long * i) / 11, 0, 0, thick(i / 11), thick(i / 11) * 1.06] as const,
		),
		{
			color: (u, w) => {
				const below = 0.5 + 0.5 * cos(w * 2 * PI);
				// Spots of a lighter colour on the back.
				const spot = sin(u * 60 + 3 * sin(w * 12)) * sin(w * 25 + u * 9);
				return skin(
					below > 0.68 ? 0.85 : 0.22 + 0.24 * below + (spot > 0.55 ? 0.3 : 0),
				);
			},
			pattern: surface.flesh,
			gloss: 0.9,
			glow: (u, w) =>
				0.08 + 0.18 * (0.5 + 0.5 * cos(w * 2 * PI)) + 0.3 * (1 - u) ** 6,
			bone: (u) => bind(-long * u),
		},
		{ rows: 84, sides: 16, caps: [0.01, 0] },
	);
	let x = 0.18;
	while (x < long * 0.94) {
		const u = x / long,
			r = thick(u);
		for (const hand of [1, -1])
			s.blob(
				v(-x, -r * 0.9, hand * r * 0.44),
				v(r * 0.34, r * 0.2, r * 0.34),
				{
					color: (p) => (p > 0.88 ? 0x3b1a70 : p > 0.7 ? 0xffd0f0 : 0xd79af0),
					gloss: 0.9,
					glow: (p) => (p > 0.88 ? 0.9 : 0.25),
					bone: bind(-x),
				},
				6,
				9,
				// The rim stands out and the middle is hollow.
				(d) => (d.y < -0.9 ? 0.72 : 1),
			);
		x += Math.max(0.1, r * 0.78);
	}
	return s.build();
}
const mantle = new Color();
/** The head: a high soft mantle and two old eyes. It looks along +X. */
function headShape() {
	const s = new Sculpt();
	const both = <V>(build: (z: 1 | -1) => V) => [build(1), build(-1)];
	const mesh = muscleMesh(
		[
			{ bone: 0, at: [-0.35, 1.25, 0], radii: [0.95, 1.05, 0.9], pitch: -0.35 },
			{
				bone: 0,
				at: [-0.8, 2, 0],
				radii: [0.6, 0.75, 0.6],
				pitch: -0.5,
				blend: 0.4,
			},
			{ bone: 0, at: [0.1, 0.55, 0], radii: [0.75, 0.6, 0.85], blend: 0.3 },
			...both((z) => ({
				bone: 0,
				at: [0.42, 1, 0.6 * z] as const,
				radii: [0.36, 0.34, 0.34] as const,
				blend: 0.16,
			})),
			// Heavy brows over the eyes make it grim.
			...both((z) => ({
				bone: 0,
				from: [0.72, 1.18, 0.34 * z, 0.09] as const,
				to: [0.36, 1.42, 0.86 * z, 0.1] as const,
				blend: 0.1,
			})),
			...both((z) => ({
				bone: 0,
				carve: true,
				at: [0.7, 1, 0.66 * z] as const,
				radii: [0.2, 0.19, 0.2] as const,
				blend: 0.05,
			})),
		],
		0.075,
	);
	s.cover(mesh, ({ position: p, normal: n, hollow }): Hide => {
		const spot = sin(p.x * 7 + 2 * sin(p.z * 5)) * sin(p.y * 6) * cos(p.z * 6);
		mantle.copy(skin(0.24 + 0.16 * Math.max(0, n.y) + (spot > 0.35 ? 0.3 : 0)));
		return {
			color: mantle,
			pattern: surface.flesh,
			side: 0.5,
			glow: hollow ? 0 : 0.1 + (spot > 0.35 ? 0.35 : 0),
			gloss: 0.9,
			fur: 0,
		};
	});
	pair(s, () => {
		s.blob(
			v(0.66, 1, 0.64),
			v(0.19, 0.19, 0.19),
			{ color: 0xffc21f, gloss: 1, glow: 0.7 },
			14,
			18,
		);
		// A slit that lies flat, as octopuses have it.
		s.blob(
			v(0.82, 1.0, 0.71),
			v(0.05, 0.035, 0.12),
			{ color: 0x07040f, gloss: 1 },
			8,
			12,
		);
		s.limb(
			[
				[-0.5, 1.7, 0.6, 0.14, 0.05],
				[-0.9, 1.9, 1.15, 0.2, 0.03],
				[-1.4, 1.95, 1.35, 0.02, 0.01],
			],
			{
				color: (u) => skin(0.4 + 0.5 * u),
				pattern: surface.flesh,
				gloss: 0.9,
				glow: 0.2,
				sway: (u) => 0.1 * u,
			},
			{ rows: 12, sides: 12 },
		);
	});
	return s.build();
}

/** Arms of a deep-sea giant break through the goal line and catch whatever comes. */
export const krakenGrip: MakeForm = (stage) => {
	const { clouds, streams, mark, layer } = stage;
	const body = spine(),
		cover = { tint: look.tint, rim: look.rim },
		limbs = Array.from({ length: arms }, () =>
			figure(layer, stage.sculpted("kraken arm", armShape), joints, cover),
		),
		head = figure(layer, stage.sculpted("kraken head", headShape), 1, cover);
	const light = kickLight(stage, look),
		pool = mark(ripples);
	const root = new Matrix4();

	/**
	 * Raise arm `k` out of the ground at `foot`. `up` is how much of it has come out, `lean` tilts it to its right,
	 * and `curl` rolls its tip in towards the pitch.
	 */
	function raise(
		k: number,
		foot: Vector3,
		way: Vector3,
		up: number,
		lean: number,
		curl: number,
		size: number,
		clock: number,
	) {
		const out: Vector3[] = [];
		const gap = body.gap * size;
		let a = PI / 2,
			ahead = 0,
			y = -(1 - up) * long * size * 0.95 - 0.25,
			right = 0;
		for (let i = 0; i < joints; i++) {
			out.push(beside(foot, way, ahead, y, right));
			const u = (i + 1) / (joints - 1);
			// From the root to the tip it bends more and more.
			a -= curl * 0.55 * u ** 2.2;
			const side =
				lean * (0.45 + 0.8 * sin(u * 2.4)) +
				0.32 * sin(clock * 3.1 + k * 1.7 - u * 4) * u;
			const flat = Math.sqrt(Math.max(0, 1 - Math.min(0.9, side * side)));
			ahead += gap * cos(a) * flat;
			y += gap * sin(a) * flat;
			right += gap * Math.max(-0.95, Math.min(0.95, side));
		}
		out.reverse();
		body.lay(
			limbs[k],
			out,
			() => size,
			() => v(-way.x, 0.12, -way.z),
		);
		return out[0];
	}
	function splash(at: Vector3, age: number, reach: number, seed: number) {
		if (age <= 0 || age >= 1) return;
		for (let i = 0; i < 16; i++) {
			const a = i * 2.4 + seed,
				r = reach * (0.3 + 0.7 * hash(i + seed)) * age;
			clouds.add(
				v(
					at.x + r * cos(a),
					Math.max(
						0.05,
						at.y +
							0.1 +
							(1.1 + 2 * hash(i + 4 + seed)) * age * (1.5 - 1.6 * age),
					),
					at.z + r * sin(a),
				),
				0.13 + 0.16 * hash(i + 2),
				i % 3 ? 0x8f7bff : look.hot,
				0.85 * (1 - age),
				{ fire: 0.4, seed: hash(i + seed), spin: a },
			);
		}
	}

	return (moment) => {
		const { act, t, clock, at, way } = moment;
		light.gather(moment);
		if (act === "gather") {
			// The monster rises from a dark pool behind the keeper.
			const water = bell(t, 0, 0.12, 0.6, 0.9),
				up = step(t, 0.04, 0.32) * (1 - step(t, 0.46, 0.62)),
				middle = beside(at, way, -2.4);
			pool({
				at: middle.clone().setY(0.035),
				size: 4,
				strength: water,
				color: look.tint,
			});
			head.set(
				0,
				stand(
					root,
					beside(
						middle,
						way,
						-0.4,
						-2.7 * (1 - up) - 0.35 + 0.06 * sin(clock * 3),
					),
					way,
					1.05,
					-0.06,
				),
			);
			head.show({
				clock,
				form: step(up, 0.02, 0.2),
				opacity: 1,
				spirit: 0.03,
				heat: 0.05,
			});
			for (let k = 0; k < arms; k++) {
				// They leave the face free. The one in the middle rises behind the head.
				const from = (k / (arms - 1) - 0.5) * 2,
					a = from ? Math.sign(from) * (0.4 + 0.6 * Math.abs(from)) : 0;
				raise(
					k,
					beside(
						middle,
						way,
						from ? 0.35 - 0.7 * Math.abs(a) : -1.5,
						0,
						2.3 * a,
					),
					way,
					up * (0.8 + 0.2 * hash(k)),
					0.34 * a,
					0.62 + 0.25 * sin(clock * 2.6 + k),
					0.72,
					clock,
				);
				limbs[k].show({
					clock,
					form: step(up, 0.02, 0.2),
					opacity: 1,
					spirit: 0.03,
				});
				splash(
					beside(middle, way, 0, 0, 2.3 * a),
					(t - 0.03 - 0.02 * k) / 0.24,
					1.2,
					k * 3,
				);
			}
			return;
		}
		if (act === "burst") {
			light.burst(at.clone().setY(1.1), t, 2.5, { fire: 0.5, count: 24 });
			pool({
				at: beside(at, way, 0.3, 0.035),
				size: 3.8 * (1 + 0.2 * t),
				strength: 1 - t,
				color: look.tint,
			});
			for (let k = 0; k < arms; k++)
				splash(
					beside(at, way, 0.4, 0, (k - 3) * 0.95),
					0.05 + 0.95 * t,
					1.6,
					k * 5,
				);
			return;
		}
		const gone = 1 - step(t, 0.93, 1);
		pool({
			at: beside(at, way, 0.5, 0.035),
			size: 4.1,
			strength: 0.95 * step(t, 0, 0.04) * gone,
			color: look.tint,
		});
		for (let k = 0; k < arms; k++) {
			const a = (k - (arms - 1) / 2) / ((arms - 1) / 2),
				start = 0.006 * ((k * 3) % arms),
				up = step(t, start, start + 0.07) * gone;
			const foot = beside(at, way, 0.55 + 0.3 * (k % 2), 0, 3 * a);
			// They sweep across the mouth of the goal, against each other.
			const tip = raise(
				k,
				foot,
				way,
				up * (0.72 + 0.1 * (k % 2)),
				-0.42 * a + 0.34 * sin(clock * 2.2 + k * 2.1),
				0.5 + 0.3 * sin(clock * 2.9 + k * 1.3),
				0.86,
				clock,
			);
			limbs[k].show({
				clock,
				form: step(up, 0.01, 0.15),
				opacity: 1,
				spirit: 0.03,
				heat: 0.04,
			});
			splash(foot, (t - start) / 0.1, 1.3, k * 3);
			if (k % 2 === 0)
				clouds.add(tip, 0.25, look.hot, 0.35 * up, { fire: 1, seed: k / arms });
		}
		for (let i = 0; i < 20; i++) {
			const f = fract(hash(i) + clock * 0.8);
			clouds.add(
				beside(
					at,
					way,
					0.3 + 0.9 * hash(i + 1),
					0.1 + 2.2 * f,
					(hash(i + 2) - 0.5) * 6.4,
				),
				0.07 + 0.08 * hash(i + 3),
				i % 2 ? look.hot : 0xb9a4ff,
				0.7 * sin(f * PI) * gone,
				{ fire: 0.8, seed: hash(i + 5) },
			);
		}
		for (let k = 0; k < 3; k++)
			streams.add(
				Array.from({ length: 24 }, (_, i) =>
					beside(
						at,
						way,
						0.9 + 0.3 * k + 0.2 * sin(i * 0.5 + clock * 4),
						0.08,
						(i / 11.5 - 1) * (3.4 - 0.4 * k),
					),
				),
				(u) => 0.09 * sin(u * PI) + 0.01,
				k % 2 ? look.hot : look.tint,
				0.5 * gone,
				k / 3,
			);
	};
};
