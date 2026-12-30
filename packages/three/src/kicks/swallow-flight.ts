import { Color, Matrix4, Quaternion, Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { figure, swarm } from "../summon/figure";
import { pair, Sculpt } from "../summon/sculpt";
import { ramp, surface } from "../summon/sculpt-brush";
import { follow } from "./chain";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, heading, kickLight, v } from "./kick-kit";

const look: KickLook = {
	tint: 0x3aa2ff,
	hot: 0xe6f6ff,
	rim: 0xc4e8ff,
	petals: 5,
};
const back = new Color(0x1b4fc4),
	night = new Color(0x0c1d4c),
	cream = new Color(0xfff3dc),
	rust = new Color(0xe0642e);
const vane = ramp(0x2a66dc, 0x15358f, 0x0a1740);
/** Bones of the great swallow. */
const trunk = 0,
	right = 1,
	left = 2;

/** A swallow with sickle wings and two long tail streamers. `lift` turns its wings up, in radians. */
function swallowShape(lift = 0) {
	const s = new Sculpt();
	s.limb(
		[
			[0.62, 0.02, 0, 0.02],
			[0.5, 0.05, 0, 0.11],
			[0.32, 0.04, 0, 0.13],
			[0.05, 0, 0, 0.17],
			[-0.3, 0, 0, 0.12],
			[-0.62, 0.02, 0, 0.04],
		],
		{
			// Blue above, cream below, and a rusty throat.
			color: (u, w) => {
				const down = 0.5 + 0.5 * cos(w * 2 * PI);
				if (down < 0.62) return u < 0.12 ? night : back;
				return u > 0.06 && u < 0.3 ? rust : cream;
			},
			pattern: surface.feather,
			cells: [5, 1],
			glow: 0.14,
			gloss: 0.6,
			bone: trunk,
		},
		{ rows: 26, sides: 16, caps: [0.05, 0.05] },
	);
	s.limb(
		[
			[0.57, 0.03, 0, 0.035],
			[0.72, 0.01, 0, 0.004],
		],
		{ color: 0x15161c, gloss: 0.8, bone: trunk },
		{ rows: 5, sides: 8, caps: [0, 0.05] },
	);
	pair(s, (side) => {
		const bone = side > 0 ? right : left;
		s.blob(
			v(0.5, 0.09, 0.075),
			v(0.022, 0.022, 0.014),
			{ color: 0x05060a, gloss: 1, bone: trunk },
			6,
			8,
		);
		s.warped(
			(p) => {
				// Turn about the shoulder.
				const y = p.y - 0.05,
					z = p.z - 0.09,
					c = cos(lift),
					n = sin(lift);
				p.set(p.x, 0.05 + y * c + z * n, 0.09 + z * c - y * n);
			},
			() => {
				// One vane for the arm, then long feathers that make the sickle.
				for (const face of [0.012, -0.012])
					s.patch(
						22,
						8,
						(u, w, out) => {
							const front = 0.26 + 0.2 * sin(u * 2.2) - 0.95 * u ** 2.4,
								chord = 0.36 * (1 - u) ** 0.55 + 0.01;
							out.set(
								front - chord * w,
								0.05 + 0.1 * sin(u * PI) + 0.03 * sin(w * PI) + face,
								0.09 + 1.32 * u,
							);
						},
						{
							color: (u, w) => (w < 0.14 ? cream : vane(0.25 * u + 0.75 * w)),
							pattern: surface.feather,
							cells: [6, 1],
							glow: 0.12,
							gloss: 0.6,
							sway: (u, w) => 0.03 * u * w,
							bone,
						},
					);
				for (let i = 0; i < 9; i++) {
					const u = 0.3 + 0.075 * i,
						front = 0.26 + 0.2 * sin(u * 2.2) - 0.95 * u ** 2.4;
					s.leaf(
						{
							base: v(
								front - 0.05,
								0.06 + 0.1 * sin(u * PI) - 0.004 * i,
								0.09 + 1.32 * u,
							),
							along: v(-1, -0.03, 0.42 + 0.07 * i),
							face: v(0, 1, 0),
							length: 0.46 + 0.035 * i,
							width: 0.05,
							curl: 0.12,
							fold: 0.15,
							rows: 7,
							columns: 2,
						},
						{
							color: (k) => vane(0.3 + 0.7 * k),
							pattern: surface.feather,
							glow: 0.1,
							gloss: 0.6,
							seed: i / 9,
							bone,
						},
					);
				}
			},
		);
		// The forked tail.
		for (let i = 0; i < 4; i++)
			s.leaf(
				{
					base: v(-0.5, 0.02 + 0.004 * i, 0.02 + 0.012 * i),
					along: v(-1, 0.02, 0.1 + 0.13 * i),
					face: v(0, 1, 0),
					length: 0.34 + 0.05 * i + (i === 3 ? 0.42 : 0),
					width: i === 3 ? 0.035 : 0.05,
					curl: i === 3 ? 0.14 : 0.03,
					fold: 0.15,
					rows: 9,
					columns: 2,
				},
				{
					color: (k) => vane(0.2 + 0.8 * k),
					pattern: surface.feather,
					glow: 0.12,
					gloss: 0.6,
					seed: i / 4,
					bone: trunk,
				},
			);
	});
	return s.build();
}

/** Wing beats of the small birds. Each pose is a flock of its own. */
const beats = [0.75, 0.1, -0.55];

/** The player bursts into a flock of swallows that shoots across the pitch behind one great bird of light. */
export const swallowFlight: MakeForm = (stage) => {
	const { clouds, streams, layer } = stage;
	const cover = { tint: look.tint, rim: look.rim };
	const flocks = beats.map((lift, i) =>
		swarm(
			layer,
			stage.sculpted(`swallow ${i}`, () => swallowShape(lift)),
			26,
			{ ...cover, relief: 0.4 },
		),
	);
	const great = figure(
		layer,
		stage.sculpted("great swallow", () => swallowShape()),
		3,
		cover,
	);
	const light = kickLight(stage, look);
	const root = new Matrix4(),
		part = new Matrix4(),
		hinge = new Matrix4(),
		turn = new Quaternion();
	const [x, y, z] = [new Vector3(), new Vector3(), new Vector3()];

	/** Axes of a bird that flies along `ahead` and leans by `bank`. */
	function axes(ahead: Vector3, bank: number) {
		x.copy(ahead).normalize();
		y.set(0, 1, 0).addScaledVector(x, -x.y);
		if (y.lengthSq() < 1e-5) y.set(1, 0, 0);
		y.normalize().applyQuaternion(turn.setFromAxisAngle(x, bank));
		z.crossVectors(x, y);
		return root.makeBasis(x, y, z);
	}
	function bird(
		i: number,
		at: Vector3,
		ahead: Vector3,
		bank: number,
		size: number,
		clock: number,
	) {
		if (size < 0.01) return;
		const beat = fract(clock * (4.6 + hash(i)) + hash(i + 3)),
			pose = Math.min(2, Math.floor(Math.abs(beat * 2 - 1) * 3));
		flocks[pose].add(
			axes(ahead, bank)
				.scale(new Vector3(size, size, size))
				.setPosition(at),
		);
	}
	function show(clock: number, opacity: number) {
		for (const flock of flocks)
			flock.show({ clock, form: 1, opacity, spirit: 0.06 });
	}
	/** The bird of light. Its wings turn about the shoulders. */
	function lead(
		at: Vector3,
		ahead: Vector3,
		bank: number,
		size: number,
		flap: number,
		form: number,
		opacity: number,
		clock: number,
	) {
		axes(ahead, bank)
			.scale(new Vector3(size, size, size))
			.setPosition(at);
		great.set(trunk, root);
		for (const [bone, side] of [
			[right, 1],
			[left, -1],
		] as const) {
			part.makeTranslation(0, 0.05, 0.09 * side);
			part
				.multiply(hinge.makeRotationX(-side * flap))
				.multiply(hinge.makeTranslation(0, -0.05, -0.09 * side));
			great.set(bone, part.premultiply(root));
		}
		great.show({ clock, form, opacity, spirit: 0.45, heat: 0.1 });
	}
	const feathers = (
		at: Vector3,
		count: number,
		reach: number,
		age: number,
		clock: number,
	) => {
		for (let i = 0; i < count; i++) {
			const a = i * 2.4,
				r = reach * (0.2 + 0.8 * hash(i)) * (1 - (1 - age) ** 2);
			clouds.add(
				v(
					at.x + r * cos(a),
					Math.max(
						0.06,
						at.y + 1.7 * hash(i + 2) * (1 - age) + 0.1 * sin(clock * 5 + i),
					),
					at.z + r * sin(a),
				),
				0.1 + 0.08 * hash(i + 4),
				i % 3 ? look.tint : 0xffffff,
				0.8 * (1 - age),
				{ fire: 0.2, seed: hash(i + 6), spin: a + clock * 3, stretch: 0.35 },
			);
		}
	};

	return (moment) => {
		const { act, t, clock, at, way, path } = moment;
		light.gather(moment);
		for (const flock of flocks) flock.begin();
		if (act === "gather") {
			// The flock winds up around the player, and the great swallow opens its wings behind them.
			const form = bell(t, 0.03, 0.22, 0.47, 0.6),
				power = bell(t, 0, 0.12, 0.9, 1);
			if (form > 0.01) {
				const up = way.clone().multiplyScalar(0.35).add(v(0, 1));
				lead(
					beside(
						at,
						way,
						-2.5,
						1 + 0.9 * step(t, 0, 0.3) + 0.1 * sin(clock * 3),
					),
					up,
					PI,
					1.75,
					0.35 + 0.3 * sin(clock * 8),
					form,
					1,
					clock,
				);
			}
			const inward = step(t, 0.5, 0.95);
			for (let i = 0; i < 24; i++) {
				const u = hash(i),
					a = i * 2.4 + clock * (3 + u),
					r = (1.3 + 1.1 * hash(i + 5)) * (1 - 0.6 * inward);
				const p = beside(
					at,
					way,
					r * cos(a),
					0.4 + 2.5 * u + 0.15 * sin(clock * 4 + i),
					r * sin(a),
				);
				bird(
					i,
					p,
					beside(v(0, 0), way, -sin(a), 0.15, cos(a)),
					-0.6,
					0.3 * power * step(t, 0.04 * u, 0.12 + 0.1 * u),
					clock,
				);
			}
			show(clock, 1);
			return;
		}
		if (act === "burst") {
			light.burst(at.clone().setY(Math.max(0.9, at.y)), t, 1.9, {
				fire: 0.5,
				count: 18,
			});
			const spread = 1 - (1 - t) ** 2;
			for (let i = 0; i < 24; i++) {
				const a = i * 2.4,
					out = beside(v(0, 0), way, cos(a), 0.5 + 0.7 * hash(i), sin(a));
				bird(
					i,
					at
						.clone()
						.add(v(0, 0.9))
						.addScaledVector(out, 4.6 * spread * (0.4 + 0.6 * hash(i + 3))),
					out,
					0.3 * sin(i),
					0.34 * (1 - step(t, 0.5, 1)),
					clock,
				);
			}
			show(clock, 1);
			feathers(at, 26, 2.6, t, clock);
			return;
		}
		if (!path) return;
		const p = path(t).add(v(0, 0.85)),
			ahead = heading(path, t),
			grown = step(t, 0, 0.16),
			gone = 1 - step(t, 0.9, 1);
		const bank = 0.5 * sin(t * 7);
		lead(
			p,
			ahead,
			bank,
			1.9 * (0.4 + 0.6 * grown),
			0.25 + 0.5 * sin(clock * 17),
			step(t, -0.05, 0.12),
			gone,
			clock,
		);
		const trail = follow(path, t, 14, 0.42),
			across = v(-ahead.z, 0, ahead.x).normalize();
		for (let i = 0; i < 26; i++) {
			// They stream behind the great bird and wind round its way.
			const lag = 0.6 + 4.2 * hash(i),
				a = i * 2.4 + clock * 7,
				r = (0.45 + 0.75 * hash(i + 7)) * grown,
				k = Math.min(12.99, lag / 0.42),
				q = trail[Math.floor(k)].clone().lerp(trail[Math.floor(k) + 1], k % 1);
			q.add(v(0, 0.85 + r * sin(a))).addScaledVector(across, r * cos(a));
			bird(i, q, ahead, 0.7 * sin(a), 0.36 * grown, clock);
		}
		show(clock, gone);
		for (let k = 0; k < 7; k++) {
			const wide = (k - 3) * 0.55 * grown;
			streams.add(
				trail.map((q, i) =>
					q
						.clone()
						.add(
							v(
								0,
								0.85 +
									0.1 * Math.abs(wide) +
									0.12 * sin(clock * 9 - i * 0.7 + k),
							),
						)
						.addScaledVector(across, wide * (1 - 0.03 * i)),
				),
				(u) => 0.12 * (1 - u) + 0.01,
				k % 2 ? look.hot : look.tint,
				0.8 * gone,
				k / 7,
			);
		}
		for (let i = 0; i < 16; i++) {
			const q = trail[Math.min(13, i)];
			clouds.add(
				q.clone().add(v(0, 0.8 + 0.6 * (hash(i) - 0.5))),
				0.5 - 0.02 * i,
				i % 3 ? look.tint : look.hot,
				0.32 * (1 - i / 16) * gone,
				{ fire: 0.9, seed: hash(i + 2), spin: i },
			);
		}
		feathers(path(0), 20, 1.8, Math.min(1, t * 1.6), clock);
	};
};
