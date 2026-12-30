import { Color, Matrix4, type Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { swarm } from "../summon/figure";
import { pair, Sculpt } from "../summon/sculpt";
import { ramp, type Ring, surface } from "../summon/sculpt-brush";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, heading, kickLight, level, stand, v } from "./kick-kit";
import { halo } from "./kick-marks";

const look: KickLook = {
	tint: 0x5b9dff,
	hot: 0xeef6ff,
	rim: 0xd6e8ff,
	petals: 7,
};
const silver = ramp(0x9fc3ff, 0xe8f3ff, 0xffffff),
	jade = new Color(0xf3fbff),
	shade = new Color(0xb9d3ea),
	rose = new Color(0xffb9c4),
	sea = new Color(0x7f9cc4),
	bright = new Color(0xd9dcc8);

/** A crescent one unit wide from its middle to a tip. It lies flat and its back points along +X. */
function crescentShape() {
	const s = new Sculpt();
	const rings: Ring[] = Array.from({ length: 25 }, (_, i) => {
		const u = (i / 24) * 2 - 1,
			a = u * 1.72,
			thick = Math.max(0, 1 - u * u) ** 0.8;
		return [
			cos(a) - 0.72 - 0.17 * thick,
			0,
			sin(a),
			0.05 * thick + 0.004,
			0.26 * thick + 0.004,
		];
	});
	s.limb(
		rings,
		{
			color: (u) => silver(1 - Math.abs(2 * u - 1)),
			pattern: surface.metal,
			glow: 0.75,
			gloss: 1,
		},
		{ rows: 48, sides: 14, caps: [0.02, 0.02] },
	);
	return s.build();
}

/** The full moon as a disc that faces +X, with its seas painted on. */
function moonShape() {
	const s = new Sculpt();
	const pools = [
		[0.32, 0.28, 0.26],
		[0.12, -0.34, 0.3],
		[-0.38, 0.1, 0.24],
		[-0.2, -0.5, 0.14],
		[0.55, -0.12, 0.13],
		[-0.5, 0.52, 0.12],
	] as const;
	s.blob(
		v(0, 0, 0),
		v(0.16, 1, 1),
		{
			color: (u, w) => {
				const polar = u * PI,
					a = w * 2 * PI,
					y = cos(polar),
					z = sin(polar) * sin(a);
				for (const [py, pz, r] of pools)
					if (
						Math.hypot(y - py, z - pz) <
						r * (0.85 + 0.15 * sin(9 * Math.atan2(y - py, z - pz)))
					)
						return sea;
				return bright;
			},
			glow: 0.3,
			gloss: 0.05,
		},
		44,
		72,
	);
	return s.build();
}

/** A hare of white jade in full leap along +X, one unit from the nose to the tail. */
function hareShape() {
	const s = new Sculpt();
	const fur = {
		color: (u: number, w: number) =>
			0.5 + 0.5 * cos(w * 2 * PI) > 0.75 ? shade : u < 0.02 ? rose : jade,
		pattern: surface.fur,
		glow: 0.35,
		gloss: 0.7,
	};
	s.limb(
		[
			[0.3, 0.1, 0, 0.09],
			[0.14, 0.07, 0, 0.14],
			[-0.1, 0.05, 0, 0.16],
			[-0.32, 0.03, 0, 0.17],
			[-0.48, 0, 0, 0.08],
		],
		fur,
		{ rows: 22, sides: 18, caps: [0.1, 0.14] },
	);
	// The head with its short nose.
	s.limb(
		[
			[0.56, 0.14, 0, 0.035],
			[0.5, 0.17, 0, 0.075],
			[0.38, 0.19, 0, 0.115],
			[0.26, 0.15, 0, 0.07],
		],
		fur,
		{ rows: 18, sides: 16, caps: [0.12, 0.1] },
	);
	s.blob(
		v(-0.52, 0.08, 0),
		v(0.075, 0.075, 0.075),
		{ color: 0xffffff, pattern: surface.fur, glow: 0.5 },
		8,
		10,
	);
	pair(s, () => {
		s.blob(
			v(0.45, 0.215, 0.075),
			v(0.024, 0.026, 0.014),
			{ color: 0xe0344a, glow: 0.6, gloss: 1 },
			7,
			8,
		);
		// Ears that lie back in the wind.
		s.leaf(
			{
				base: v(0.34, 0.27, 0.045),
				along: v(-0.95, 0.55, 0.16),
				face: v(0.4, 0.8, 0.5),
				length: 0.44,
				width: 0.06,
				bend: -0.12,
				fold: 0.5,
				rows: 10,
				columns: 4,
			},
			{
				color: (_, w) => (Math.abs(w - 0.5) < 0.26 ? rose : jade),
				pattern: surface.fur,
				glow: 0.35,
				sway: (u) => 0.02 * u,
			},
		);
		// Hind legs stretched back, forelegs reaching ahead.
		s.blob(v(-0.28, -0.02, 0.12), v(0.17, 0.12, 0.07), fur, 10, 14);
		s.limb(
			[
				[-0.32, -0.08, 0.13, 0.06],
				[-0.5, -0.15, 0.14, 0.04],
				[-0.72, -0.17, 0.14, 0.032],
			],
			fur,
			{ rows: 10, sides: 9 },
		);
		s.limb(
			[
				[0.2, 0, 0.08, 0.055],
				[0.38, -0.07, 0.09, 0.036],
				[0.55, -0.06, 0.09, 0.03],
			],
			fur,
			{ rows: 10, sides: 9 },
		);
	});
	return s.build();
}

/** A crescent of moonlight sweeps low over the ground, and jade hares leap beside it. */
export const moonHare: MakeForm = (stage) => {
	const { clouds, streams, mark, layer } = stage;
	const cover = { tint: look.tint, rim: look.rim };
	const blades = swarm(
			layer,
			stage.sculpted("moon crescent", crescentShape),
			12,
			cover,
		),
		moon = swarm(layer, stage.sculpted("full moon", moonShape), 1, cover),
		hares = swarm(layer, stage.sculpted("moon hare", hareShape), 8, {
			...cover,
			relief: 0.4,
		});
	const light = kickLight(stage, look),
		glow = mark(halo, { flat: false });
	const root = new Matrix4();

	/** A hare in a chain of leaps. `beat` is its place in one of them. */
	function hare(at: Vector3, way: Vector3, beat: number, size: number) {
		if (size < 0.01) return;
		const f = fract(beat);
		hares.add(
			stand(
				root,
				at.clone().add(v(0, 0.24 * size + 2.6 * f * (1 - f) * size)),
				way,
				size,
				0.75 * (0.5 - f),
			),
		);
	}
	const show = (clock: number, opacity = 1, spirit = 0.08) => {
		for (const flock of [blades, hares])
			flock.show({ clock, form: 1, opacity, spirit });
	};
	function sparkle(
		at: Vector3,
		count: number,
		reach: number,
		power: number,
		clock: number,
	) {
		for (let i = 0; i < count; i++) {
			const f = fract(hash(i) + clock * 0.7),
				a = i * 2.4,
				r = reach * Math.sqrt(hash(i + 3));
			clouds.add(
				v(at.x + r * cos(a), at.y + 1.5 * f, at.z + r * sin(a)),
				0.07 + 0.07 * hash(i + 6),
				i % 3 ? look.hot : look.tint,
				0.8 * sin(f * PI) * power,
				{ fire: 1, seed: hash(i + 9) },
			);
		}
	}

	return (moment) => {
		const { act, t, clock, at, way, path } = moment;
		light.gather(moment);
		for (const flock of [blades, moon, hares]) flock.begin();
		if (act === "gather") {
			// The moon rises behind the player, and hares run round it.
			const form = bell(t, 0.02, 0.2, 0.48, 0.62),
				middle = beside(at, way, -2.6, 0.4 + 1.9 * step(t, 0, 0.26));
			if (form > 0.01) {
				moon.add(
					stand(root, middle, way, 1.75 * (0.7 + 0.3 * form), 0, 0.2 * clock),
				);
				moon.show({
					clock,
					form,
					opacity: 1,
					spirit: 0.2 * (1 - form) + 0.03,
				});
				glow({
					at: middle,
					size: 3.8,
					strength: 0.5 * form,
					color: look.tint,
				});
			}
			const inward = step(t, 0.5, 0.95),
				power = bell(t, 0.04, 0.18, 0.86, 1);
			for (let i = 0; i < 5; i++) {
				const a = i * 1.257 + clock * 2.2,
					r = 2.2 - 0.9 * inward;
				hare(
					beside(at, way, r * cos(a), 0.05, r * sin(a)),
					beside(v(0, 0), way, -sin(a), 0, cos(a)),
					clock * 2.1 + i * 0.37,
					0.72 * power,
				);
			}
			show(clock);
			sparkle(at, 20, 2, power, clock);
			return;
		}
		if (act === "burst") {
			const middle = at.clone().setY(Math.max(0.55, at.y));
			light.burst(middle, t, 1.9, { fire: 0.7, count: 20 });
			const out = 1 - (1 - t) ** 2;
			for (let i = 0; i < 10; i++) {
				const a = i * 0.628;
				stand(
					root,
					beside(
						middle,
						way,
						2.4 * out * cos(a),
						0.5 * sin(i * 2) * out,
						2.4 * out * sin(a),
					),
					beside(v(0, 0), way, cos(a), 0, sin(a)),
					0.5 * (1 - step(t, 0.35, 0.95)),
					0,
					0.8 * sin(i),
				);
				blades.add(root);
			}
			for (let i = 0; i < 4; i++) {
				const a = i * 1.571 + 0.6,
					run = beside(v(0, 0), way, cos(a), 0, sin(a));
				hare(
					beside(at.clone().setY(0), run, 0.7 + 3 * t),
					run,
					t * 2,
					0.6 * (1 - step(t, 0.6, 1)),
				);
			}
			show(clock);
			sparkle(middle, 16, 2, 1 - t, clock);
			return;
		}
		if (!path) return;
		const p = path(t),
			ahead = level(heading(path, t), way),
			long = path(0).distanceTo(path(1)) || 1,
			grown = step(t, 0, 0.12),
			gone = 1 - step(t, 0.96, 1);
		const flat = v(p.x, Math.max(0.3, p.y), p.z),
			wide = 1.25 * (0.4 + 0.6 * grown);
		// Its back runs ahead, and it rocks a little from side to side.
		blades.add(
			stand(
				root,
				beside(flat, ahead, 0.12),
				ahead,
				wide,
				0.05,
				0.1 * sin(clock * 9),
			),
		);
		glow({
			at: flat,
			size: 1.5 * wide,
			strength: 0.5 * gone,
			color: look.tint,
		});
		for (const [i, side] of [1, -1, 1, -1].entries()) {
			const lag = 0.9 + 0.75 * i,
				s = t - lag / long;
			if (s < 0) continue;
			hare(
				beside(path(s).setY(0.03), ahead, 0, 0, side * (0.75 + 0.12 * i)),
				ahead,
				clock * 2.6 + i * 0.45,
				0.6 - 0.05 * i,
			);
		}
		show(clock, gone);
		// Light streams from both tips and from the edge.
		for (let k = 0; k < 7; k++) {
			const side = (k / 6) * 2 - 1,
				back = 0.1 + 0.55 * side * side;
			streams.add(
				Array.from({ length: 14 }, (_, i) => {
					const s = Math.max(0, t - (i * 0.24 + back) / long);
					return beside(
						path(s).setY(flat.y + 0.05 * sin(i * 0.8 + k - clock * 9)),
						ahead,
						0,
						0,
						side * wide * (1 - 0.03 * i),
					);
				}),
				(u) => 0.11 * (1 - u) + 0.01,
				k % 2 ? look.tint : look.hot,
				(0.35 + 0.55 * Math.abs(side)) * gone,
				k / 7,
			);
		}
		for (let i = 0; i < 20; i++) {
			const behind = (i + fract(clock * 9)) * 0.2,
				s = t - behind / long;
			if (s < 0) break;
			const age = behind / 4;
			clouds.add(
				beside(
					path(s).setY(flat.y + 0.4 * age * hash(i)),
					ahead,
					0,
					0,
					2.2 * (hash(i + 2) - 0.5) * wide,
				),
				0.1 + 0.1 * hash(i + 5),
				i % 3 ? look.hot : look.tint,
				0.7 * (1 - age) * gone,
				{ fire: 1, seed: hash(i + 8) },
			);
		}
	};
};
