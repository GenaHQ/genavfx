import { Color, Matrix4, type Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { figure } from "../summon/figure";
import { Sculpt } from "../summon/sculpt";
import { surface } from "../summon/sculpt-brush";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, kickLight, stand, v } from "./kick-kit";
import { shock } from "./kick-marks";

const look: KickLook = {
	tint: 0xffb23e,
	hot: 0xfff0c4,
	rim: 0xffe3b0,
	petals: 8,
};
/** Bones: the barrel, and the two skins, which swell with every beat. */
const barrel = 0,
	front = 1,
	rear = 2;
const deep = 0.52,
	mouth = 0.8;
const hide = new Color(0xf6e3bd),
	worn = new Color(0xe2bd83),
	ink = new Color(0xb5281c),
	gold = new Color(0xe2a53a);

/** Three commas that chase each other round the skin, as on the drums of a festival. */
function swirl(r: number, a: number) {
	if (r > 0.88 && r < 0.93) return ink;
	for (let k = 0; k < 3; k++) {
		const turn = a + k * ((2 * PI) / 3),
			x = r * cos(turn) - 0.36,
			y = r * sin(turn);
		if (Math.hypot(x, y) < 0.21) return ink;
		// The tail runs along a circle and thins out.
		const along = (((turn % (2 * PI)) + 2 * PI) % (2 * PI)) / 2.3;
		if (along < 1 && Math.abs(r - 0.36 - 0.2 * along) < 0.17 * (1 - along))
			return ink;
	}
	return r > 0.93 ? worn : hide;
}

/** A barrel drum along +X, with a skin at both ends, brass nails, rings and tasselled ropes. */
function drumShape() {
	const s = new Sculpt();
	s.limb(
		[
			[-deep, 0, 0, mouth],
			[-deep * 0.5, 0, 0, mouth + 0.13],
			[0, 0, 0, mouth + 0.17],
			[deep * 0.5, 0, 0, mouth + 0.13],
			[deep, 0, 0, mouth],
		],
		{
			// Lacquered staves.
			color: (_, w) =>
				hash(Math.floor(w * 24) + 3) > 0.5 ? 0xb3231a : 0x9c1b16,
			pattern: surface.horn,
			cells: [1, 24],
			gloss: 0.85,
			glow: 0.12,
			bone: barrel,
		},
		{ rows: 18, sides: 48, caps: [0, 0] },
	);
	for (const [end, bone] of [
		[1, front],
		[-1, rear],
	] as const) {
		s.patch(
			14,
			72,
			(u, w, out) => {
				const a = w * 2 * PI * end;
				out.set(
					end * (deep + 0.05 * (1 - u * u) + 0.012),
					u * mouth * cos(a),
					u * mouth * sin(a),
				);
			},
			{
				color: (u, w) => swirl(u, w * 2 * PI),
				pattern: surface.cloth,
				gloss: 0.3,
				glow: 0.3,
				bone,
			},
			true,
		);
		for (const [x, r, thick] of [
			[deep - 0.02, mouth + 0.02, 0.045],
			[deep - 0.17, mouth + 0.085, 0.028],
		] as const)
			s.limb(
				Array.from({ length: 33 }, (_, i) => {
					const a = (i / 32) * 2 * PI;
					return [end * x, r * cos(a), r * sin(a), thick] as const;
				}),
				{
					color: gold,
					pattern: surface.metal,
					gloss: 0.9,
					glow: 0.15,
					bone: barrel,
				},
				{ rows: 64, sides: 8, caps: [0, 0], up: v(1, 0, 0) },
			);
		for (let k = 0; k < 28; k++) {
			const a = (k / 28) * 2 * PI;
			s.blob(
				v(
					end * (deep - 0.09),
					(mouth + 0.055) * cos(a),
					(mouth + 0.055) * sin(a),
				),
				v(0.034, 0.034, 0.034),
				{
					color: 0xffd36a,
					pattern: surface.metal,
					gloss: 1,
					glow: 0.2,
					bone: barrel,
				},
				6,
				8,
			);
		}
	}
	// Two iron rings on the sides, with a red rope and a tassel each.
	for (const side of [1, -1]) {
		const z = side * (mouth + 0.2);
		s.limb(
			Array.from({ length: 21 }, (_, i) => {
				const a = (i / 20) * 2 * PI;
				return [0.13 * sin(a), -0.13 + 0.13 * cos(a), z, 0.024] as const;
			}),
			{ color: 0x3b2f2a, pattern: surface.metal, gloss: 0.8, bone: barrel },
			{ rows: 30, sides: 7, caps: [0, 0], up: v(0, 0, 1) },
		);
		s.limb(
			[
				[0, -0.25, z, 0.03],
				[0.02, -0.42, z + 0.03 * side, 0.03],
				[0, -0.55, z, 0.055],
			],
			{ color: 0xe8432e, pattern: surface.hair, glow: 0.2, bone: barrel },
			{ rows: 8, sides: 8 },
		);
		for (let k = 0; k < 9; k++) {
			const a = (k / 9) * 2 * PI;
			s.leaf(
				{
					base: v(0.03 * cos(a), -0.55, z + 0.03 * sin(a)),
					along: v(0.12 * cos(a), -1, 0.12 * sin(a)),
					face: v(cos(a), 0, sin(a)),
					length: 0.36,
					width: 0.03,
					rows: 5,
				},
				{
					color: k % 2 ? 0xe8432e : 0xffc14a,
					pattern: surface.hair,
					glow: 0.2,
					sway: (u) => 0.05 * u,
					seed: k / 9,
					bone: barrel,
				},
			);
		}
	}
	return s.build();
}

/** A great festival drum stands before a belly. Whatever meets its skin is thrown back. */
export const greatDrum: MakeForm = (stage) => {
	const { clouds, streams, mark, layer } = stage;
	const drum = figure(layer, stage.sculpted("great drum", drumShape), 3, {
		tint: look.tint,
		rim: look.rim,
		relief: 0.7,
	});
	const light = kickLight(stage, look),
		wave = mark(shock);
	const root = new Matrix4(),
		skin = new Matrix4(),
		part = new Matrix4();

	/** How far the skin is from its rest, `age` seconds after a beat. */
	const shiver = (age: number) => Math.exp(-age * 9) * cos(age * 46);
	function place(
		at: Vector3,
		way: Vector3,
		size: number,
		beat: number,
		pitch = 0,
	) {
		stand(root, at, way, size, pitch);
		drum.set(barrel, root);
		for (const [bone, end] of [
			[front, 1],
			[rear, -1],
		] as const)
			drum.set(
				bone,
				skin
					.copy(root)
					.multiply(part.makeTranslation(end * deep, 0, 0))
					.multiply(part.makeScale(1 + 4 * beat, 1, 1))
					.multiply(part.makeTranslation(-end * deep, 0, 0)),
			);
	}
	/** Rings of sound that leave the skin. */
	function rings(at: Vector3, way: Vector3, age: number, power: number) {
		if (age >= 1 || power < 0.02) return;
		for (let k = 0; k < 3; k++) {
			const u = age - 0.13 * k;
			if (u <= 0) continue;
			const r = 0.75 + 1.5 * (1 - (1 - u) ** 2);
			streams.add(
				Array.from({ length: 33 }, (_, i) => {
					const a = (i / 32) * 2 * PI;
					return beside(at, way, 0.2 + 1.1 * u, r * cos(a), r * sin(a));
				}).filter((p) => p.y > 0.03),
				() => 0.1 * (1 - u) + 0.015,
				k ? look.tint : look.hot,
				power * (1 - u),
				k / 3,
			);
		}
	}

	return (moment) => {
		const { act, t, clock, at, way } = moment;
		light.gather(moment);
		if (act === "gather") {
			const form = bell(t, 0.02, 0.18, 0.5, 0.62),
				age = fract(t * 5.2) / 5.2;
			if (form < 0.01) return;
			const middle = beside(
				at,
				way,
				-2.1,
				1.75 - 1.6 * (1 - step(t, 0, 0.2)) + 0.05 * sin(clock * 3),
			);
			const power = step(t, 0.18, 0.22) * (1 - step(t, 0.46, 0.56));
			place(middle, way, 1.75, 0.3 * shiver(age * 1.4) * power, 0.1);
			drum.show({
				clock,
				form,
				opacity: 1,
				spirit: 0.3 * (1 - form) + 0.02,
				flash: 0.4 * Math.exp(-age * 14) * power,
			});
			rings(beside(middle, way, 0.9), way, age * 5.2, 0.7 * power);
			return;
		}
		if (act === "burst") {
			light.burst(at.clone().setY(1.05), t, 2.2, { fire: 0.6, count: 24 });
			const out = 1 - (1 - t) ** 2;
			place(
				beside(at, way, 0.7 + 0.5 * out, 1.05),
				way,
				1.05 + 0.5 * out,
				0.35 * (1 - t),
			);
			drum.show({
				clock,
				form: 1 - step(t, 0.1, 0.7),
				opacity: 1 - step(t, 0.4, 0.9),
				spirit: 0.3 + 0.6 * t,
			});
			rings(beside(at, way, 1.1, 1.05), way, t, 1);
			return;
		}
		// It beats twice a second for as long as it stands there.
		const gone = 1 - step(t, 0.92, 1),
			since = fract(clock * 2) / 2,
			grown = step(t, -0.01, 0.06);
		const middle = beside(at, way, 0.92, 1.02 + 0.02 * sin(clock * 5));
		place(
			middle,
			way,
			(0.55 + 0.45 * grown) * (1 + 0.04 * shiver(since)),
			0.26 * shiver(since),
		);
		drum.show({
			clock,
			form: step(t, -0.03, 0.06),
			opacity: gone,
			spirit: 0.05 + 0.4 * (1 - grown),
			flash: 0.3 * Math.exp(-since * 12) * gone,
		});
		rings(beside(middle, way, 0.55), way, since * 2, 0.8 * gone);
		wave({
			at: v(at.x + way.x * 0.7, 0.035, at.z + way.z * 0.7),
			size: 2.7,
			strength: 0.6 * (1 - since * 2) * gone,
			age: since * 2,
			color: look.tint,
		});
		for (let i = 0; i < 16; i++) {
			const f = fract(hash(i) + clock * 0.9),
				a = i * 2.4;
			clouds.add(
				beside(
					middle,
					way,
					0.5 + 1.1 * f,
					(0.75 + 0.3 * f) * sin(a),
					(0.75 + 0.3 * f) * cos(a),
				),
				0.09 + 0.08 * hash(i + 4),
				i % 2 ? look.hot : look.tint,
				0.7 * sin(f * PI) * gone,
				{ fire: 1, seed: hash(i + 7) },
			);
		}
	};
};
