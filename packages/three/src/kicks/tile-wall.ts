import { Matrix4, Vector3 } from "three";
import { cos, hash, PI, sin, step } from "../ultimate-palette";
import { figure } from "../summon/figure";
import { Sculpt } from "../summon/sculpt";
import { spike } from "../summon/sculpt-brush";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, kickLight, stand, v } from "./kick-kit";
import { shock } from "./kick-marks";

const look: KickLook = {
	tint: 0x2fbf86,
	hot: 0xf2ffd8,
	rim: 0xd8ffe8,
	petals: 8,
};
const across = 9,
	rows = 2,
	count = across * rows,
	wide = 1.155,
	high = 1.5,
	deep = 0.62;
const red = 0xd3281f,
	green = 0x138a55,
	blue = 0x1f57b8,
	gold = 0xd9941f;

/** A flat disc, or a ring when `hole` is above 0, on the face of a tile. */
function disc(
	s: Sculpt,
	y: number,
	z: number,
	r: number,
	color: number,
	bone: number,
	hole = 0,
) {
	s.patch(
		2,
		26,
		(u, w, out) => {
			const a = w * 2 * PI,
				q = r * (hole + (1 - hole) * u);
			out.set(0.018 * sin(u * PI) + 0.004, y + q * cos(a), z + q * sin(a));
		},
		{ color, gloss: 0.7, glow: 0.12, bone },
		true,
	);
}
const bar = (
	s: Sculpt,
	from: readonly [number, number],
	to: readonly [number, number],
	r: number,
	color: number,
	bone: number,
) =>
	s.limb(
		[
			[0, from[0], from[1], r * 0.5, r],
			[0, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, r * 0.5, r * 0.8],
			[0, to[0], to[1], r * 0.5, r],
		],
		{ color, gloss: 0.7, glow: 0.12, bone },
		{ rows: 8, sides: 8, up: v(1, 0, 0) },
	);
/** The pictures on the tiles, all about the ball, the temple and the sky. Drawn in the plane x = 0, one unit high. */
const pictures: readonly ((s: Sculpt, bone: number) => void)[] = [
	// A ball with its seams.
	(s, bone) => {
		disc(s, 0, 0, 0.36, blue, bone, 0.86);
		disc(s, 0, 0, 0.12, blue, bone);
		for (let k = 0; k < 5; k++) {
			const a = k * 1.2566;
			bar(
				s,
				[0.12 * cos(a), 0.12 * sin(a)],
				[0.3 * cos(a), 0.3 * sin(a)],
				0.02,
				blue,
				bone,
			);
		}
	},
	// Three stems of bamboo.
	(s, bone) => {
		for (const [z, color] of [
			[-0.23, green],
			[0, red],
			[0.23, green],
		] as const)
			for (const y of [-0.27, 0, 0.27])
				bar(s, [y - 0.1, z], [y + 0.1, z], 0.055, color, bone);
	},
	// A lotus.
	(s, bone) => {
		for (let k = 0; k < 7; k++) {
			const a = (k - 3) * 0.5;
			s.leaf(
				{
					base: v(0.012, -0.24, 0),
					along: v(0, cos(a), sin(a)),
					face: v(1, 0, 0),
					length: 0.56 - 0.05 * Math.abs(k - 3),
					width: 0.085,
					fold: 0.1,
					rows: 8,
					columns: 4,
				},
				{ color: k % 2 ? red : gold, gloss: 0.7, glow: 0.14, bone },
			);
		}
		bar(s, [-0.3, -0.26], [-0.3, 0.26], 0.03, green, bone);
	},
	// The sun with its rays.
	(s, bone) => {
		disc(s, 0, 0, 0.17, red, bone);
		for (let k = 0; k < 12; k++) {
			const a = k * 0.5236;
			s.leaf(
				{
					base: v(0.012, 0.21 * cos(a), 0.21 * sin(a)),
					along: v(0, cos(a), sin(a)),
					face: v(1, 0, 0),
					length: k % 2 ? 0.13 : 0.2,
					width: 0.035,
					outline: spike,
					fold: 0.1,
					rows: 4,
				},
				{ color: gold, gloss: 0.7, glow: 0.14, bone },
			);
		}
	},
	// Three peaks over water.
	(s, bone) => {
		for (const [z, h, color] of [
			[-0.17, 0.42, green],
			[0.19, 0.36, green],
			[0.02, 0.6, blue],
		] as const)
			s.leaf(
				{
					base: v(0.012 + 0.01 * h, -0.2, z),
					along: v(0, 1, 0),
					face: v(1, 0, 0),
					length: h,
					width: 0.16,
					outline: (u) => 1 - u,
					fold: 0.05,
					rows: 3,
				},
				{ color, gloss: 0.7, glow: 0.12, bone },
			);
		for (const y of [-0.28, -0.37])
			bar(s, [y, -0.3], [y, 0.3], 0.022, blue, bone);
	},
	// Nine little moons.
	(s, bone) => {
		for (let i = 0; i < 9; i++)
			disc(
				s,
				0.27 * (1 - Math.floor(i / 3)),
				0.22 * ((i % 3) - 1),
				0.085,
				[red, green, blue][i % 3],
				bone,
				0.4,
			);
	},
];
/** Every tile of the wall stands on a bone of its own, with its middle at the origin. */
function wallShape() {
	const s = new Sculpt();
	const box = (d: Vector3) =>
		(Math.abs(d.x) ** 9 + Math.abs(d.y) ** 9 + Math.abs(d.z) ** 9) ** (-1 / 9);
	const unit = new Matrix4();
	for (let bone = 0; bone < count; bone++) {
		// Ivory in the middle and jade on both sides, so both teams see a picture on ivory.
		s.blob(
			v(0, 0, 0),
			v(deep / 2, high / 2 - 0.012, wide / 2 - 0.012),
			{ color: 0xfff3d6, gloss: 0.85, glow: 0.1, bone },
			18,
			28,
			box,
		);
		s.blob(
			v(0, 0, 0),
			v(deep / 2 - 0.14, high / 2 + 0.004, wide / 2 + 0.004),
			{ color: 0x149a62, gloss: 0.9, glow: 0.16, bone },
			18,
			28,
			box,
		);
		const draw = pictures[(bone * 5 + (bone >> 2)) % pictures.length];
		for (const side of [1, -1]) {
			unit.makeRotationY(side > 0 ? 0 : PI);
			unit
				.scale(new Vector3(1, 1.18, 1.05))
				.premultiply(new Matrix4().makeTranslation((side * deep) / 2, 0, 0));
			s.placed(unit, () => draw(s, bone));
		}
	}
	return s.build();
}

/** A wall of giant game tiles slams down across the pitch, stands, and tumbles over at the end. */
export const tileWall: MakeForm = (stage) => {
	const { clouds, streams, mark, layer } = stage;
	const wall = figure(layer, stage.sculpted("tile wall", wallShape), count, {
		tint: look.tint,
		rim: look.rim,
		relief: 0.6,
	});
	const light = kickLight(stage, look),
		thud = mark(shock);
	const tile = new Matrix4(),
		part = new Matrix4();
	const nowhere = new Matrix4().makeScale(0, 0, 0);
	const column = (i: number) => (i % across) - (across - 1) / 2,
		row = (i: number) => Math.floor(i / across);

	function dust(at: Vector3, way: Vector3, age: number, power: number) {
		if (age <= 0 || age >= 1) return;
		for (let i = 0; i < 40; i++) {
			const z = (hash(i) - 0.5) * across * wide,
				hand = i % 2 ? 1 : -1;
			clouds.add(
				beside(
					at,
					way,
					hand * (0.4 + 1.5 * age * (0.4 + hash(i + 2))),
					0.2 + 0.5 * age * hash(i + 4),
					z,
				),
				0.4 + 0.6 * age,
				0xe0d6bd,
				0.45 * power * (1 - age),
				{ seed: hash(i + 6), spin: i },
			);
		}
	}

	return (moment) => {
		const { act, t, clock, at, way, breadth = 1 } = moment;
		// Columns to each side of the middle one.
		const reach = Math.round(((across * breadth - 1) / 2) * 1.0001);
		light.gather(moment);
		if (act === "gather") {
			// The tiles tumble in from all sides and line up behind the player like a hand of cards.
			const form = bell(t, 0.02, 0.16, 0.5, 0.62);
			if (form < 0.01) return;
			for (let i = 0; i < count; i++) {
				const settle = step(t, 0.02 + 0.012 * i, 0.16 + 0.012 * i),
					away = 1 - settle;
				const a = PI - column(i) * 0.27,
					r = 2.9 + 3 * away;
				const place = beside(
					at,
					way,
					r * cos(a) * 0.95,
					0.72 +
						1.08 * row(i) +
						0.06 * sin(clock * 5 + i) +
						2.6 * away * hash(i),
					r * sin(a) * 0.95,
				);
				const face = beside(v(0, 0), way, -cos(a), 0, -sin(a));
				stand(tile, place, face, 0.7, 5 * away * (hash(i + 3) - 0.5), 6 * away);
				wall.set(i, tile);
			}
			wall.show({
				clock,
				form,
				opacity: 1,
				spirit: 0.3 * (1 - form) + 0.02,
				flash: 0.4 * bell(t, 0.33, 0.36, 0.38, 0.45),
			});
			return;
		}
		if (act === "burst") {
			light.burst(at.clone().setY(0.9), t, 2, { fire: 0.3, count: 18 });
			dust(at, way, 0.2 + 0.8 * t, 1);
			// Broken tiles slide away and fade.
			for (let i = 0; i < count; i++) {
				if (Math.abs(column(i)) > reach) {
					wall.set(i, nowhere);
					continue;
				}
				stand(
					tile,
					beside(
						at,
						way,
						-0.9 - 0.7 * row(i) - 0.6 * t,
						0.31,
						column(i) * wide * (1 + 0.1 * t),
					),
					way,
					1,
					PI / 2,
					0.2 * (hash(i) - 0.5),
				);
				wall.set(i, tile);
			}
			wall.show({
				clock,
				form: 1 - step(t, 0.05, 0.75),
				opacity: 1,
				spirit: 0.2 * t,
			});
			return;
		}
		// 0 to 0.09: they fall from above, from the middle outwards. 0.9 to 1: they tip over one after the other.
		for (let i = 0; i < count; i++) {
			const z = column(i),
				start = 0.012 * Math.abs(z) * 0.8 + 0.016 * row(i),
				fall = Math.min(1, Math.max(0, (t - start) / 0.035));
			if (fall <= 0 || Math.abs(z) > reach) {
				wall.set(i, nowhere);
				continue;
			}
			const bounce =
				t > start + 0.035
					? 0.09 *
						Math.exp(-(t - start - 0.035) * 130) *
						Math.abs(sin((t - start - 0.035) * 260))
					: 0;
			const y = high * (row(i) + 0.5) + 7 * (1 - fall) ** 2 + bounce;
			const tip =
				step(t, 0.905 + 0.006 * (z + 4), 0.945 + 0.006 * (z + 4)) ** 2 *
				(PI / 2);
			stand(tile, beside(at, way, 0, 0, z * wide), way, 1);
			// Tip over backwards about the lower edge.
			tile
				.multiply(part.makeTranslation(-deep / 2, 0, 0))
				.multiply(part.makeRotationZ(tip))
				.multiply(part.makeTranslation(deep / 2, y, 0));
			wall.set(i, tile);
		}
		const landed = step(t, 0.03, 0.07) * (1 - step(t, 0.88, 0.95));
		wall.show({
			clock,
			form: 1,
			opacity: 1,
			flash: 0.5 * bell(t, 0, 0.03, 0.05, 0.1),
			spirit: 0.02,
		});
		dust(at, way, (t - 0.02) / 0.16, 1);
		dust(at, way, (t - 0.93) / 0.12, 0.8);
		if (t < 0.12)
			thud({
				at: v(at.x, 0.04, at.z),
				size: 6.5 * breadth,
				strength: 1 - t / 0.12,
				age: t / 0.12,
				color: look.tint,
			});
		// Jade light along the foot and the top of the wall.
		const half = ((2 * reach + 1) * wide) / 2;
		for (const [k, y] of [0.06, 0.06, high * rows + 0.05].entries())
			streams.add(
				Array.from({ length: 26 }, (_, i) =>
					beside(
						at,
						way,
						k === 0 ? 0.42 : k === 1 ? -0.42 : 0,
						y + 0.03 * sin(i * 0.9 + clock * 6),
						(i / 12.5 - 1) * half,
					),
				),
				() => 0.07,
				k === 2 ? look.hot : look.tint,
				0.55 * landed * (0.75 + 0.25 * sin(clock * 5 + k)),
				k / 3,
			);
		for (let i = 0; i < 12; i++) {
			const f = (hash(i) + clock * 0.35) % 1;
			clouds.add(
				beside(
					at,
					way,
					0.5 * (i % 2 ? 1 : -1),
					0.2 + 2.9 * f,
					(hash(i + 3) - 0.5) * 2 * half,
				),
				0.1 + 0.08 * hash(i),
				look.hot,
				0.6 * sin(f * PI) * landed,
				{ fire: 1, seed: hash(i + 5) },
			);
		}
	};
};
