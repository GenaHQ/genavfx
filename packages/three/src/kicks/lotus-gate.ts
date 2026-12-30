import { Matrix4, Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { figure, swarm } from "../summon/figure";
import { Sculpt } from "../summon/sculpt";
import { ramp, surface } from "../summon/sculpt-brush";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, kickLight, stand, v } from "./kick-kit";
import { ripples } from "./kick-marks";

const look: KickLook = {
	tint: 0xff7fb4,
	hot: 0xfff0c8,
	rim: 0xffdcea,
	petals: 8,
};
const rose = ramp(0xfff6d8, 0xffd3dc, 0xff8fb8, 0xe63f86);
/** Petals of each ring from the outside in: how many, how long, how wide, and how far they lean out when open. */
const rings = [
	{ count: 10, long: 2.75, wide: 0.78, lean: 1.42, turn: 0 },
	{ count: 9, long: 2.35, wide: 0.7, lean: 1.12, turn: 0.31 },
	{ count: 7, long: 1.75, wide: 0.56, lean: 0.78, turn: 0.1 },
] as const;
const petals = rings.reduce((sum, { count }) => sum + count, 0);

/** A broad petal with a pointed tip. */
const outline = (u: number) =>
	sin(PI * Math.min(1, 0.1 + 0.9 * u ** 0.85)) ** 0.62;
function lotusShape() {
	const s = new Sculpt();
	let bone = 0;
	for (const { count, long, wide } of rings)
		for (let i = 0; i < count; i++, bone++)
			// Every petal grows along +X from the origin, hollow like a hand.
			s.patch(
				18,
				10,
				(u, w, out) => {
					const across = 2 * w - 1,
						half = wide * outline(u);
					out.set(
						long * u,
						0.34 * long * (u ** 2.4 * 0.55 - sin(u * PI) * 0.3) +
							0.36 * half * across * across,
						half * across,
					);
				},
				{
					color: (u, w) =>
						rose(0.08 + 0.86 * u ** 1.5 + 0.14 * Math.abs(2 * w - 1)),
					pattern: surface.fur,
					cells: [0.8, 1.2],
					gloss: 0.55,
					glow: (u) => 0.32 - 0.12 * u,
					sway: (u) => 0.03 * u,
					seed: hash(i),
					bone,
				},
			);
	// The seed pod and its stamens.
	s.limb(
		[
			[0, 0, 0, 0.12],
			[0.3, 0, 0, 0.24],
			[0.52, 0, 0, 0.4],
			[0.6, 0, 0, 0.38],
		],
		{
			color: 0xc9d458,
			pattern: surface.fur,
			gloss: 0.5,
			glow: 0.3,
			bone: petals,
		},
		{ rows: 12, sides: 22, caps: [0.05, 0.04] },
	);
	for (let i = 0; i < 13; i++) {
		const a = i * 2.4,
			r = 0.088 * Math.sqrt(i);
		s.blob(
			v(0.6, r * cos(a), r * sin(a)),
			v(0.05, 0.042, 0.042),
			{ color: 0x7d9a2c, gloss: 0.8, glow: 0.4, bone: petals },
			6,
			8,
		);
	}
	for (let i = 0; i < 44; i++) {
		const a = i * 2.4,
			lean = 0.55 + 0.35 * hash(i);
		s.leaf(
			{
				base: v(0.1, 0.16 * cos(a), 0.16 * sin(a)),
				along: v(1, lean * cos(a), lean * sin(a)),
				face: v(0, -sin(a), cos(a)),
				length: 0.72 + 0.22 * hash(i + 3),
				width: 0.022,
				bend: 0.1,
				rows: 5,
			},
			{
				color: (u) => (u > 0.75 ? 0xffb21e : 0xfff0a8),
				glow: 0.7,
				sway: (u) => 0.03 * u,
				seed: hash(i),
				bone: petals,
			},
		);
	}
	return s.build();
}
function petalShape() {
	const s = new Sculpt();
	s.leaf(
		{
			base: v(-0.5, 0, 0),
			along: v(1, 0, 0),
			face: v(0, 1, 0),
			length: 1,
			width: 0.3,
			bend: 0.25,
			fold: -0.35,
			outline,
			rows: 8,
			columns: 6,
		},
		{
			color: (u) => rose(0.1 + 0.8 * u),
			pattern: surface.fur,
			gloss: 0.5,
			glow: 0.35,
		},
	);
	return s.build();
}

/** A lotus as large as the goal opens on the goal line. The ball sinks into its petals. */
export const lotusGate: MakeForm = (stage) => {
	const { clouds, streams, mark, layer } = stage;
	const cover = { tint: look.tint, rim: look.rim };
	const flower = figure(
			layer,
			stage.sculpted("lotus gate", lotusShape),
			petals + 1,
			cover,
		),
		loose = swarm(layer, stage.sculpted("lotus petal", petalShape), 40, cover);
	const light = kickLight(stage, look),
		pond = mark(ripples);
	const root = new Matrix4(),
		petal = new Matrix4(),
		part = new Matrix4();

	/** Place the flower so that it looks along `way`, or up when `pitch` is a quarter turn. `open` runs from bud to bloom. */
	function bloom(
		at: Vector3,
		way: Vector3,
		size: number,
		pitch: number,
		open: (ring: number) => number,
		spin: number,
		clock: number,
	) {
		stand(root, at, way, size, pitch);
		let bone = 0;
		for (const [k, { count, lean, turn }] of rings.entries())
			for (let i = 0; i < count; i++, bone++) {
				const a = turn + spin * (k % 2 ? -0.6 : 1) + (i * 2 * PI) / count,
					o = open(k);
				petal.copy(root).multiply(part.makeRotationX(a));
				// A petal leans out from the axis of the flower.
				petal
					.multiply(part.makeTranslation(0, 0.1, 0))
					.multiply(
						part.makeRotationZ(
							0.08 + lean * o + 0.03 * sin(clock * 3 + i * 1.7 + k),
						),
					);
				petal.multiply(
					part.makeScale(0.55 + 0.45 * o, 0.8 + 0.2 * o, 0.45 + 0.55 * o),
				);
				flower.set(bone, petal);
			}
		flower.set(petals, petal.copy(root).multiply(part.makeRotationX(spin)));
	}
	function drift(
		at: Vector3,
		count: number,
		reach: number,
		power: number,
		clock: number,
		fall = 0.4,
	) {
		for (let i = 0; i < count; i++) {
			const f = fract(hash(i) + clock * fall),
				a = i * 2.4 + clock * 0.8,
				r = reach * (0.35 + 0.65 * hash(i + 3)),
				s =
					0.34 *
					(0.6 + 0.6 * hash(i + 5)) *
					power *
					step(f, 0, 0.15) *
					(1 - step(f, 0.85, 1));
			if (s < 0.01) continue;
			part
				.makeRotationY(a)
				.multiply(petal.makeRotationX(clock * 2 + i))
				.multiply(petal.makeRotationZ(sin(clock * 3 + i)));
			loose.add(
				part
					.scale(new Vector3(s, s, s))
					.setPosition(
						v(at.x + r * cos(a), at.y + 2.9 * (1 - f), at.z + r * sin(a)),
					),
			);
		}
	}

	return (moment) => {
		const { act, t, clock, at, way } = moment;
		light.gather(moment);
		loose.begin();
		if (act === "gather") {
			// It opens behind the keeper like a halo.
			const form = bell(t, 0.02, 0.18, 0.5, 0.62);
			if (form > 0.01) {
				const open = step(t, 0.06, 0.4);
				bloom(
					beside(at, way, -1.7, 1.35 + 0.05 * sin(clock * 3)),
					way,
					0.82,
					0.1,
					(k) => Math.min(1, open * (1.15 - 0.1 * k)),
					0.35 * clock,
					clock,
				);
				flower.show({
					clock,
					form,
					opacity: 1,
					spirit: 0.25 * (1 - form) + 0.04,
					heat: 0.05,
				});
			}
			pond({
				at: beside(at, way, -0.6, 0.035),
				size: 3.4,
				strength: 0.8 * bell(t, 0, 0.12, 0.7, 0.95),
				color: look.tint,
			});
			drift(at, 24, 2.4, bell(t, 0.1, 0.25, 0.8, 1), clock);
			loose.show({ clock, form: 1, opacity: 1 });
			return;
		}
		if (act === "burst") {
			light.burst(at.clone().setY(1.1), t, 2.6, { fire: 0.5, count: 26 });
			for (let i = 0; i < 36; i++) {
				const a = i * 2.4,
					r = 3.6 * (0.25 + 0.75 * hash(i)) * (1 - (1 - t) ** 2),
					s = 0.55 * (1 - step(t, 0.55, 1));
				if (s < 0.01) continue;
				part
					.makeRotationY(a + clock)
					.multiply(petal.makeRotationX(clock * 4 + i));
				loose.add(
					part
						.scale(new Vector3(s, s, s))
						.setPosition(
							beside(
								at,
								way,
								0.6 * r * Math.abs(cos(a)),
								Math.max(0.08, 1.2 + r * sin(a) * 0.6 - 1.4 * t * t),
								r * cos(a * 1.7),
							),
						),
				);
			}
			loose.show({ clock, form: 1, opacity: 1 });
			return;
		}
		const open = step(t, 0, 0.09),
			shut = step(t, 0.92, 1),
			middle = beside(at, way, 0.35, 1.22);
		bloom(
			middle,
			way,
			1.02 + 0.02 * sin(clock * 4),
			0,
			(k) => open * (1 - 0.85 * shut) * (1.05 - 0.05 * k),
			0.4 * clock,
			clock,
		);
		flower.show({
			clock,
			form: bell(t, -0.02, 0.05, 0.96, 1),
			opacity: 1,
			spirit: 0.05 + 0.3 * (1 - open),
			heat: 0.05,
			flash: 0.35 * (1 - step(t, 0, 0.06)),
		});
		pond({
			at: v(at.x + way.x * 0.6, 0.035, at.z + way.z * 0.6),
			size: 3.9,
			strength: 0.75 * open * (1 - shut),
			color: look.tint,
		});
		// Rings of light around the bloom.
		for (let k = 0; k < 4; k++) {
			const r = (2.95 + 0.28 * k) * open * (1 - 0.6 * shut);
			streams.add(
				Array.from({ length: 34 }, (_, i) => {
					const a =
						(i / 33) * PI * 1.5 + k * 1.57 + clock * (k % 2 ? -1.6 : 1.6);
					return beside(middle, way, 0.25 + 0.2 * k, r * sin(a), r * cos(a));
				}).filter((p) => p.y > 0.03),
				(u) => 0.08 * sin(u * PI) + 0.008,
				k % 2 ? look.hot : look.tint,
				0.75 * open * (1 - shut),
				k / 4,
			);
		}
		for (let i = 0; i < 18; i++) {
			const f = fract(hash(i) + clock * 0.6),
				a = i * 2.4;
			clouds.add(
				beside(
					middle,
					way,
					0.4 + 0.9 * f,
					2.4 * hash(i + 2) * sin(a),
					2.7 * hash(i + 2) * cos(a),
				),
				0.12 + 0.14 * hash(i + 4),
				i % 2 ? look.hot : look.tint,
				0.65 * sin(f * PI) * open * (1 - shut),
				{ fire: 1, seed: hash(i + 7) },
			);
		}
		drift(beside(at, way, 1), 18, 3, open * (1 - shut), clock, 0.3);
		loose.show({ clock, form: 1, opacity: 1 });
	};
};
