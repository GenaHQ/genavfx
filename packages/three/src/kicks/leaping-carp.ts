import { Color, Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { figure } from "../summon/figure";
import { pair, Sculpt } from "../summon/sculpt";
import { ramp, type Ring, surface } from "../summon/sculpt-brush";
import { chain, follow } from "./chain";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, kickLight, v } from "./kick-kit";
import { ripples } from "./kick-marks";

const look: KickLook = {
	tint: 0x2fa8e8,
	hot: 0xffd98a,
	rim: 0xfff0c0,
	petals: 6,
};
const long = 4.4,
	bones = 14;
const fish = () => chain(bones, long);
const gold = ramp(0xff8a12, 0xffc23a, 0xfff0b0),
	fin = ramp(0xff9a1c, 0xffd35a, 0xfff6d8);
const white = new Color(0xfff4dc),
	red = new Color(0xff4a14),
	amber = new Color(0xffa51e),
	skin = new Color();

/** A golden carp with red and white patches, long whiskers and fins like silk. */
function carpShape() {
	const s = new Sculpt(),
		{ bind } = fish();
	const rings: Ring[] = [
		[0, 0, 0, 0.12, 0.13],
		[-0.35, 0.03, 0, 0.36, 0.3],
		[-0.9, 0.06, 0, 0.56, 0.42],
		[-1.5, 0.06, 0, 0.62, 0.44],
		[-2.1, 0.03, 0, 0.52, 0.36],
		[-2.7, 0, 0, 0.34, 0.24],
		[-3.2, 0, 0, 0.2, 0.13],
		[-3.5, 0, 0, 0.19, 0.08],
	];
	s.limb(
		rings,
		{
			// Patches like islands. The belly stays white.
			color: (u, w) => {
				const side = cos(w * 2 * PI),
					island =
						sin(u * 13 + 1.7 * sin(w * 9)) + 0.8 * sin(w * 12.6 + u * 21);
				skin.copy(amber).lerp(white, side > 0.25 ? 0.75 : 0);
				if (side < 0.25 && island > 0.55) skin.copy(red);
				else if (side < 0.25 && island < -0.75) skin.lerp(white, 0.7);
				return skin;
			},
			pattern: surface.scales,
			cells: [30, 26],
			gloss: 0.85,
			glow: 0.22,
			bone: (u) => bind(-3.5 * u),
		},
		{ rows: 70, sides: 40, caps: [0.05, 0] },
	);
	/** A fin with rays between two edges. `out` tells how far it stands off along the root. */
	const web = (
		from: (u: number) => Vector3,
		to: (u: number) => Vector3,
		sway: number,
		thin = 1,
	) =>
		s.patch(
			22,
			8,
			(u, w, out) =>
				out
					.copy(from(u))
					.lerp(to(u), w)
					.add(v(0, 0, 0.03 * sin(u * 40) * w * thin)),
			{
				color: (u, w) => fin(0.15 + 0.6 * w + 0.25 * sin(u * 66) ** 2),
				pattern: surface.hair,
				cells: [5, 1],
				glow: (_, w) => 0.35 + 0.5 * w,
				gloss: 0.7,
				sway: (_, w) => sway * w * w,
				bone: (u, w) => bind(from(u).lerp(to(u), w).x),
			},
		);
	// Back fin.
	web(
		(u) => v(-0.85 - 1.7 * u, 0.6 - 0.28 * u * u),
		(u) => v(-1.15 - 1.95 * u, 1.18 - 0.62 * u + 0.12 * sin(u * 9)),
		0.05,
	);
	// The tail: two long lobes that trail behind.
	for (const lobe of [1, -1])
		web(
			(u) => v(-3.42 - 0.06 * u, 0.17 * lobe * (1 - 0.7 * u)),
			(u) => v(-4.4 + 0.55 * u ** 1.6, lobe * (1.05 - 0.95 * u)),
			0.16,
		);
	pair(s, () => {
		web(
			(u) => v(-0.72 - 0.2 * u, -0.22 - 0.1 * u, 0.34),
			(u) => v(-1.25 - 0.3 * u, -0.62 + 0.36 * u, 1.05 - 0.45 * u),
			0.1,
		);
		web(
			(u) => v(-2.0 - 0.18 * u, -0.38, 0.18),
			(u) => v(-2.5 - 0.2 * u, -0.85 + 0.25 * u, 0.42),
			0.08,
		);
		// Gill cover, eye and whiskers.
		s.leaf(
			{
				base: v(-0.42, 0.02, 0.26),
				along: v(-1, 0.05, 0.42),
				face: v(0.1, 0, 1),
				length: 0.42,
				width: 0.3,
				bend: -0.08,
				fold: 0.2,
				rows: 10,
				columns: 6,
			},
			{
				color: 0xffb93a,
				pattern: surface.metal,
				gloss: 0.75,
				glow: 0.15,
				bone: bind(-0.6),
			},
		);
		s.blob(
			v(-0.27, 0.14, 0.215),
			v(0.085, 0.085, 0.06),
			{ color: 0xfff6e0, gloss: 1, glow: 0.4, bone: bind(-0.27) },
			10,
			14,
		);
		s.blob(
			v(-0.25, 0.145, 0.262),
			v(0.048, 0.052, 0.026),
			{ color: 0x1a0c08, gloss: 1, bone: bind(-0.27) },
			8,
			12,
		);
		s.limb(
			[
				[-0.03, -0.06, 0.09, 0.024],
				[0.02, -0.22, 0.3, 0.02],
				[-0.25, -0.3, 0.52, 0.015],
				[-0.62, -0.18, 0.62, 0.005],
			],
			{
				color: 0xffe0a0,
				glow: 0.7,
				gloss: 0.8,
				sway: (u) => 0.1 * u,
				bone: bind(-0.05),
			},
			{ rows: 16, sides: 6, caps: [0, 0.05] },
		);
	});
	// Round lips.
	s.patch(
		22,
		8,
		(u, w, out) => {
			const a = u * 2 * PI,
				c = w * 2 * PI;
			out.set(
				0.035 + 0.035 * cos(c),
				(0.085 + 0.03 * sin(c)) * cos(a) - 0.01,
				(0.095 + 0.03 * sin(c)) * sin(a),
			);
		},
		{
			color: (u) => gold(0.3 + 0.2 * sin(u * 6)),
			gloss: 0.9,
			glow: 0.2,
			bone: bind(0),
		},
		true,
	);
	return s.build();
}

/** A golden carp leaps out of the grass as out of a pond, high over everybody, and dives into the goal. */
export const leapingCarp: MakeForm = (stage) => {
	const { clouds, streams, mark } = stage;
	const body = fish(),
		carp = figure(
			stage.layer,
			stage.sculpted("leaping carp", carpShape),
			bones,
			{
				tint: 0xffa51e,
				rim: look.rim,
			},
		);
	const light = kickLight(stage, look),
		pond = mark(ripples),
		splash = mark(ripples);

	/** Beat of the tail: the further back, the wider. */
	function swim(line: Vector3[], clock: number, wide: number) {
		return line.map((p, i) => {
			const a = line[Math.max(0, i - 1)],
				b = line[Math.min(line.length - 1, i + 1)];
			const side = new Vector3(a.z - b.z, 0, b.x - a.x);
			if (side.lengthSq() < 1e-8) return p.clone();
			return p
				.clone()
				.addScaledVector(
					side.normalize(),
					wide * (i / bones) ** 1.5 * sin(clock * 13 - i * 0.62),
				);
		});
	}
	/** Drops that a leap throws up. `age` runs from 0 to 1. */
	function drops(at: Vector3, age: number, size: number, seed: number) {
		if (age <= 0 || age >= 1) return;
		for (let i = 0; i < 26; i++) {
			const a = i * 2.4 + seed,
				out = size * (0.25 + 0.75 * hash(i + seed)) * age,
				high = size * (0.7 + 1.1 * hash(i + 9 + seed));
			clouds.add(
				v(
					at.x + out * cos(a),
					at.y + 0.1 + high * 4 * age * (1 - age) * 0.7,
					at.z + out * sin(a),
				),
				0.14 + 0.22 * hash(i + 4),
				i % 3 ? 0x7fd2ff : 0xf2fbff,
				0.8 * (1 - age),
				{ fire: 0.25, seed: hash(i + seed), spin: a },
			);
		}
		for (let k = 0; k < 9; k++) {
			const a = k * 0.7 + seed,
				lean = 0.35 + 0.5 * hash(k + seed);
			streams.add(
				[0, 0.25, 0.5, 0.75, 1].map((u) => {
					const h = u * age * 1.2;
					return v(
						at.x + cos(a) * size * h * lean,
						at.y +
							Math.max(0.02, size * (2.2 * h - 2.1 * h * h) * (1 - 0.4 * age)),
						at.z + sin(a) * size * h * lean,
					);
				}),
				(u) => 0.14 * (1 - u) + 0.02,
				k % 2 ? 0x59c4ff : 0xeaf8ff,
				0.8 * (1 - age),
				k / 9,
			);
		}
	}

	return (moment) => {
		const { act, t, clock, at, way, path } = moment;
		light.gather(moment);
		if (act === "burst") {
			const down = at.clone().setY(0);
			drops(down, t * 0.98 + 0.01, 3.4, 5);
			splash({
				at: down.setY(0.04),
				size: 3.6,
				strength: 1 - t,
				age: t,
				color: look.tint,
			});
			light.burst(at, t, 2.4, { fire: 0.55, count: 24 });
			return;
		}
		if (act === "gather") {
			const water = bell(t, 0.02, 0.16, 0.7, 0.95);
			pond({
				at: beside(at, way, -2, 0.035),
				size: 4.2,
				strength: water,
				age: 0.6,
				color: look.tint,
			});
			// One leap behind the player, from one side to the other.
			const turn = (u: number) =>
				beside(
					at,
					way,
					-2.7 + 0.5 * cos(PI * u),
					3.35 * sin(PI * u) - 0.35,
					-3.1 * cos(PI * u),
				);
			const s = step(t, 0.05, 0.2) * 0.3 + ((t - 0.05) / 0.5) * 0.72;
			const line = follow(turn, Math.min(1, s), bones, body.gap * 0.95).map(
				(p, i) => (s > 1 ? p.add(v(0, -(s - 1) * 7 * (1 - i / 40))) : p),
			);
			const form = bell(t, 0.02, 0.08, 0.5, 0.6);
			if (form > 0.01) {
				body.lay(carp, swim(line, clock, 0.4), () => 0.95);
				carp.show({
					clock,
					form,
					opacity: 1,
					spirit: 0.25 * (1 - form) + 0.06,
					heat: 0.15,
				});
			}
			drops(turn(0).setY(0), (t - 0.05) / 0.3, 1.9, 1);
			drops(turn(1).setY(0), (t - 0.42) / 0.3, 1.9, 7);
			return;
		}
		if (!path) return;
		const size = 1.18 * (0.5 + 0.5 * step(t, 0, 0.14)),
			line = follow(path, t, bones, body.gap * size);
		// The ball rides on its nose.
		const nose = line[0].clone().sub(line[1]).normalize().multiplyScalar(-0.24);
		body.lay(
			carp,
			swim(
				line.map((p) => p.add(nose)),
				clock,
				0.34,
			),
			() => size,
		);
		carp.show({
			clock,
			form: step(t, -0.03, 0.06),
			opacity: 1 - step(t, 0.97, 1),
			spirit: 0.05 + 0.4 * (1 - step(t, 0, 0.1)),
			heat: 0.2,
		});
		const start = path(0).setY(0);
		drops(start, t / 0.34, 2.6, 3);
		pond({
			at: start.setY(0.04),
			size: 3.4,
			strength: 1 - step(t, 0.2, 0.6),
			age: t * 1.6,
			color: look.tint,
		});
		// Water runs off its sides and draws the arc of the leap.
		for (let k = 0; k < 5; k++) {
			const a = k * 1.2566 + clock * 4;
			const trail = follow(path, t, 20, 0.36).filter((p) => p.y > 0.02);
			if (trail.length > 3)
				streams.add(
					trail.map((p, i) =>
						p
							.clone()
							.add(
								v(
									0,
									(0.5 + 0.02 * i) * cos(a + i * 0.42),
									(0.5 + 0.02 * i) * sin(a + i * 0.42),
								),
							),
					),
					(u) => 0.15 * (1 - u * 0.7),
					k % 2 ? 0x49b9ff : k ? 0xe8f7ff : look.hot,
					0.7,
					k / 5,
				);
		}
		for (let i = 0; i < 30; i++) {
			const f = fract(hash(i) + clock * 1.5),
				p = line[Math.floor(hash(i + 7) * (bones - 1))];
			if (p.y < 0.1) continue;
			clouds.add(
				v(
					p.x + (hash(i) - 0.5) * 0.7,
					Math.max(0.05, p.y - 1.7 * f * f - 0.2),
					p.z + (hash(i + 2) - 0.5) * 0.9,
				),
				0.1 + 0.16 * hash(i + 3),
				i % 3 ? 0x86d5ff : 0xffffff,
				0.75 * (1 - f),
				{ fire: 0.3, seed: hash(i + 1) },
			);
		}
	};
};
