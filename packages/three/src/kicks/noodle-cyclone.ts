import { Color, Euler, Matrix4, Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { figure, swarm } from "../summon/figure";
import { Sculpt } from "../summon/sculpt";
import { chain } from "./chain";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, kickLight, stand, v } from "./kick-kit";

const look: KickLook = {
	tint: 0xffb348,
	hot: 0xfff0c2,
	rim: 0xffe6b0,
	petals: 7,
};
const strands = 7,
	joints = 26,
	long = 13;
const noodle = () => chain(joints, long);

/** One flat noodle, a hand wide. */
function noodleShape() {
	const s = new Sculpt(),
		{ bind } = noodle();
	s.limb(
		[
			[0, 0, 0, 0.05, 0.08],
			[-long / 2, 0, 0, 0.065, 0.11],
			[-long, 0, 0, 0.05, 0.08],
		],
		{
			color: (u, w) =>
				sin(w * 2 * PI) > 0.2 ? 0xffe9b4 : u % 0.2 < 0.1 ? 0xffdf9a : 0xffe4a8,
			gloss: 0.85,
			glow: 0.2,
			bone: (u) => bind(-long * u),
		},
		{ rows: 130, sides: 8, caps: [0.01, 0.01] },
	);
	return s.build();
}
const white = new Color(0xfff6ea),
	pink = new Color(0xff5f8f),
	blue = new Color(0x2f62b8),
	red = new Color(0xc22a1a);
/** A slice of fish cake with a pink swirl. */
function swirlShape() {
	const s = new Sculpt();
	const edge = (a: number) => 0.34 + 0.03 * cos(a * 12);
	const face = (y: number) =>
		s.patch(
			14,
			48,
			(u, w, out) => {
				const a = (y > 0 ? -1 : 1) * w * 2 * PI,
					r = u * edge(a);
				out.set(r * cos(a), y, r * sin(a));
			},
			{
				color: (u, w) =>
					u < 0.78 &&
					Math.abs(fract(u * 2.2 + (y > 0 ? -1 : 1) * w) - 0.5) < 0.17
						? pink
						: white,
				gloss: 0.6,
				glow: 0.12,
				seed: 0.3,
			},
		);
	face(0.06);
	face(-0.06);
	s.patch(
		2,
		48,
		(u, w, out) => {
			const a = w * 2 * PI;
			out.set(edge(a) * cos(a), 0.06 - 0.12 * u, edge(a) * sin(a));
		},
		{ color: 0xffeedd, gloss: 0.6 },
		true,
	);
	return s.build();
}
/** A ring of spring onion. */
function onionShape() {
	const s = new Sculpt();
	s.patch(
		28,
		10,
		(u, w, out) => {
			const a = u * 2 * PI,
				c = w * 2 * PI,
				r = 0.15 + 0.045 * cos(c);
			out.set(r * cos(a), 0.09 * sin(c), r * sin(a));
		},
		{
			color: (_, w) => (cos(w * 2 * PI) > 0 ? 0x3fae35 : 0xcdf29a),
			gloss: 0.7,
			glow: 0.2,
		},
		true,
	);
	return s.build();
}
/** Half an egg with a soft yolk. */
function eggShape() {
	const s = new Sculpt();
	s.blob(
		v(0, 0, 0),
		v(0.36, 0.24, 0.28),
		{ color: 0xf3d3a2, gloss: 0.7 },
		14,
		20,
		(d) => (d.y > 0 ? Math.sqrt(1 / (1 + 24 * d.y * d.y)) : 1),
	);
	s.patch(
		10,
		24,
		(u, w, out) => {
			const a = -w * 2 * PI;
			out.set(
				0.35 * u * cos(a),
				0.052 + 0.03 * Math.max(0, 1 - (u / 0.55) ** 2),
				0.27 * u * sin(a),
			);
		},
		{
			color: (u) => (u < 0.55 ? 0xff9d1c : 0xfffaf0),
			gloss: 0.9,
			glow: (u) => (u < 0.55 ? 0.5 : 0.05),
		},
	);
	return s.build();
}
/** Two chopsticks of red lacquer with gold bands, along +X. */
function stickShape() {
	const s = new Sculpt();
	s.limb(
		[
			[0, 0, 0, 0.035],
			[1.6, 0, 0, 0.06],
			[3.2, 0, 0, 0.085],
		],
		{
			color: (u) => (u > 0.62 && (u * 40) % 3 < 1 ? 0xf0b43a : 0xa81d12),
			gloss: 0.95,
			glow: 0.05,
		},
		{ rows: 60, sides: 4, caps: [0.02, 0.01] },
	);
	return s.build();
}
/** A soup bowl for giants, with a band of waves. */
function bowlShape() {
	const s = new Sculpt();
	const outer = (u: number) => 0.62 + 1.25 * sin((u * PI) / 2) ** 0.9,
		height = (u: number) => 0.28 + 1.15 * u ** 1.5;
	const ring = (a: number, r: number, y: number, out: Vector3) =>
		out.set(r * cos(a), y, r * sin(a));
	s.patch(
		30,
		64,
		(u, w, out) => ring(-w * 2 * PI, outer(u), height(u), out),
		{
			color: (u, w) => {
				if (u > 0.94) return red;
				if (u > 0.5 && u < 0.86)
					return Math.abs(u - 0.68 - 0.1 * sin(w * 20 * PI)) < 0.045 ||
						Math.abs(u - 0.52) < 0.02 ||
						Math.abs(u - 0.84) < 0.02
						? blue
						: white;
				return u < 0.08 ? red : white;
			},
			gloss: 0.95,
			glow: 0.06,
		},
		true,
	);
	s.patch(
		24,
		64,
		(u, w, out) => ring(w * 2 * PI, outer(u) - 0.09, height(u) + 0.02, out),
		{ color: 0xfff3e2, gloss: 0.95 },
		true,
	);
	s.patch(
		4,
		64,
		(u, w, out) =>
			ring(-w * 2 * PI, 1.87 - 0.09 * u, 1.43 + 0.03 * sin(u * PI), out),
		{ color: 0xc22a1a, gloss: 0.95 },
		true,
	);
	s.patch(
		8,
		40,
		(u, w, out) => ring(-w * 2 * PI, 0.7 - 0.06 * u, 0.32 * u, out),
		{ color: 0xc22a1a, gloss: 0.95 },
		true,
	);
	// The soup.
	s.patch(
		12,
		48,
		(u, w, out) =>
			ring(-w * 2 * PI, 1.72 * u, 1.24 + 0.015 * sin(u * 20 + w * 25), out),
		{ color: (u) => (u > 0.92 ? 0xffcf6a : 0xd98526), gloss: 1, glow: 0.35 },
	);
	return s.build();
}

/** A whirlwind of noodles as tall as a gate. The ball dances round its foot, and dinner flies about its head. */
export const noodleCyclone: MakeForm = (stage) => {
	const { clouds, streams, layer } = stage;
	const cover = { tint: look.tint, rim: look.rim };
	const body = noodle(),
		shape = stage.sculpted("noodle", noodleShape),
		noodles = Array.from({ length: strands }, () =>
			figure(layer, shape, joints, cover),
		);
	const bowl = figure(
			layer,
			stage.sculpted("noodle bowl", bowlShape),
			1,
			cover,
		),
		swirls = swarm(
			layer,
			stage.sculpted("noodle swirl", swirlShape),
			10,
			cover,
		),
		onions = swarm(
			layer,
			stage.sculpted("noodle onion", onionShape),
			24,
			cover,
		),
		eggs = swarm(layer, stage.sculpted("noodle egg", eggShape), 4, cover),
		sticks = swarm(
			layer,
			stage.sculpted("noodle sticks", stickShape),
			2,
			cover,
		);
	const light = kickLight(stage, look);
	const root = new Matrix4(),
		turn = new Matrix4(),
		angles = new Euler();

	/** The whirl: its foot, how far its head hangs back, its height, and how far it is wound up. */
	function whirl(
		foot: Vector3,
		lean: Vector3,
		high: number,
		wide: number,
		clock: number,
		form: number,
	) {
		const axis = (h: number) =>
			foot
				.clone()
				.addScaledVector(lean, h * h)
				.add(v(0, high * h));
		const radius = (h: number) =>
			wide * (0.16 + 0.84 * h ** 1.25) * (1 + 0.08 * sin(h * 14 - clock * 8));
		for (const [k, strand] of noodles.entries()) {
			const line = Array.from({ length: joints }, (_, i) => {
				const h = 1 - i / (joints - 1),
					a = (k * 2 * PI) / strands - clock * 11 + h * (6.4 + 0.5 * hash(k)),
					r = radius(h) * (1 + 0.12 * sin(k * 2.3 + h * 9));
				return axis(h * (0.94 + 0.1 * hash(k + 3))).add(
					v(r * cos(a), 0.12 * sin(a * 2 + k), r * sin(a)),
				);
			});
			// The flat side faces the middle of the whirl.
			body.lay(
				strand,
				line,
				() => 0.95 + 0.25 * hash(k + 9),
				(i) =>
					line[i]
						.clone()
						.sub(axis(1 - i / (joints - 1)))
						.setY(0.01),
			);
			strand.show({
				clock,
				form,
				opacity: 1,
				spirit: 0.35 * (1 - form),
				heat: 0.1,
			});
		}
		const ride = (i: number, near: number, tumble: number, size: number) => {
			const h = fract(hash(i + 20) + clock * 0.22) * 0.8 + 0.2,
				a = i * 2.4 - clock * (7 + 2 * hash(i)),
				r = radius(h) + near;
			root.makeRotationFromEuler(
				angles.set(clock * tumble + i, i * 1.7, clock * 2.3 + i),
			);
			return root
				.scale(new Vector3(size, size, size))
				.setPosition(axis(h).add(v(r * cos(a), 0, r * sin(a))));
		};
		for (let i = 0; i < 8; i++) swirls.add(ride(i, 0.35, 3, 1.05));
		for (let i = 0; i < 22; i++)
			onions.add(ride(i + 30, 0.1 + 0.6 * hash(i), 6, 1));
		for (let i = 0; i < 4; i++) eggs.add(ride(i + 60, 0.5, 2.6, 1.05));
		for (let k = 0; k < 4; k++)
			streams.add(
				Array.from({ length: 26 }, (_, i) => {
					const h = i / 25,
						a = k * 1.57 - clock * 9 + h * 7.5,
						r = radius(h) + 0.3;
					return axis(h).add(v(r * cos(a), 0, r * sin(a)));
				}),
				(u) => 0.12 * sin(PI * u),
				k % 2 ? look.hot : look.tint,
				0.6 * form,
				k / 4,
			);
		// Steam off the top and dust at the foot.
		for (let i = 0; i < 34; i++) {
			const f = fract(hash(i) + clock * 0.8),
				a = i * 2.4 - clock * 2,
				top = i % 3 > 0,
				r = top ? radius(1) * (0.3 + 0.8 * f) : 0.5 + 1.2 * f;
			clouds.add(
				axis(top ? 0.75 + 0.45 * f : 0.02 + 0.08 * f).add(
					v(r * cos(a), 0, r * sin(a)),
				),
				0.4 + 0.5 * f,
				top ? 0xfff2dd : 0xd8bf93,
				0.32 * sin(f * PI) * form,
				{ seed: hash(i + 6), spin: a },
			);
		}
	}
	return (moment) => {
		const { act, t, clock, at, way, path } = moment;
		light.gather(moment);
		for (const flock of [swirls, onions, eggs, sticks]) flock.begin();
		const state = { clock, form: 1, opacity: 1 };
		if (act === "gather") {
			// The bowl comes up behind the cook, and chopsticks draw the noodles out of it.
			const form = bell(t, 0.02, 0.2, 0.47, 0.58);
			if (form > 0.01) {
				const from = beside(at, way, -2.9, -1.2 * (1 - step(t, 0, 0.24)));
				bowl.set(0, stand(root, from, way, 1.05));
				bowl.show({ ...state, form, spirit: 0.4 * (1 - form) });
				const pull = step(t, 0.12, 0.42);
				whirl(
					from.clone().add(v(0, 1.25)),
					way.clone().multiplyScalar(0.3),
					0.5 + 2.1 * pull,
					1.05,
					clock * 0.55,
					form,
				);
				for (const side of [0.16, -0.16])
					sticks.add(
						stand(
							root,
							beside(from, way, 0.25, 1.9 + 1.5 * pull, side),
							way,
							0.95,
						)
							.multiply(turn.makeRotationY(side * 0.5 + 0.9))
							.multiply(turn.makeRotationZ(0.75)),
					);
				state.form = form;
			}
		} else if (act === "burst") {
			light.burst(at, t, 2.6, { fire: 0.5 });
			for (let i = 0; i < 30; i++) {
				const a = i * 2.4,
					r = 4.2 * (1 - (1 - t) ** 2) * (0.25 + 0.75 * hash(i)),
					flock = i % 5 === 0 ? swirls : i % 7 === 0 ? eggs : onions;
				root.makeRotationFromEuler(angles.set(clock * 7 + i, i, clock * 5));
				flock.add(
					root.setPosition(
						v(
							at.x + r * cos(a),
							Math.max(0.12, at.y + 3.4 * hash(i + 5) * t - 4.2 * t * t + 0.4),
							at.z + r * sin(a),
						),
					),
				);
			}
			state.form = 1 - step(t, 0.65, 1);
		} else if (path) {
			const form = step(t, -0.04, 0.1),
				tall = 0.35 + 0.65 * step(t, 0, 0.2),
				p = path(t);
			// Its axis runs straight on while the ball swings round it.
			const foot = path(Math.max(0, t - 0.02))
				.lerp(path(0).lerp(path(1), t), 0.35)
				.setY(0.05);
			whirl(
				foot,
				way.clone().multiplyScalar(-0.9),
				4.4 * tall,
				1.75 * tall,
				clock,
				form * (1 - step(t, 0.97, 1)),
			);
			for (const side of [1, -1])
				sticks.add(
					stand(
						root,
						foot.clone().add(v(0, 3.3 * tall)),
						v(cos(clock * 5 * side + side), 0, sin(clock * 5 * side + side)),
						tall,
					)
						.multiply(turn.makeTranslation(-1.6, 0.4 * side, 0))
						.multiply(turn.makeRotationZ(0.35 * side)),
				);
			clouds.add(p, 0.55, look.hot, 0.6, { fire: 1 });
			state.form = form;
		}
		for (const flock of [swirls, onions, eggs, sticks]) flock.show(state);
	};
};
