import { Color, Matrix4, Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { figure } from "../summon/figure";
import { pair, Sculpt } from "../summon/sculpt";
import { surface } from "../summon/sculpt-brush";
import { chain, follow } from "./chain";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, heading, kickLight, v } from "./kick-kit";

const look: KickLook = {
	tint: 0x35cfe0,
	hot: 0xfff3d0,
	rim: 0xd8fbff,
	petals: 5,
};
const body = 0,
	right = 1,
	leftWing = 2,
	neck = 3,
	tails = 3,
	joints = 9,
	tailLong = 4.2;
const tail = (k: number) => chain(joints, tailLong, 4 + k * joints);

const silk = {
	white: new Color(0xfffaf0),
	teal: new Color(0x18a9bd),
	navy: new Color(0x12325e),
	red: new Color(0xe8402a),
	gold: new Color(0xf6b83c),
};
const bamboo = { color: 0xd9a94f, pattern: surface.horn, gloss: 0.6 };

/** A crane of painted silk on a bamboo frame, with three long ribbons for a tail. */
function kiteShape() {
	const s = new Sculpt();
	pair(s, (side) => {
		const bone = side > 0 ? right : leftWing;
		const bind = (u: number) => [body, bone, Math.min(1, u * 5)] as const;
		// Front edge, back edge with scallops, and the billow of the silk between them.
		const front = (u: number) =>
				v(0.55 + 0.5 * sin(u * 2.4) - 1.15 * u ** 3, 0, 0.12 + 2.55 * u),
			rear = (u: number) =>
				v(
					-0.62 -
						0.55 * sin(u * PI) -
						0.2 * Math.abs(sin(u * PI * 5)) +
						0.18 * u,
					0,
					0.12 + 2.5 * u,
				);
		for (const flip of [0.012, -0.012])
			s.patch(
				40,
				14,
				(u, w, out) =>
					out
						.copy(front(u))
						.lerp(rear(u), w)
						.add(
							v(
								0,
								0.24 * sin(u * PI * 0.9) +
									0.13 * sin(w * PI) * (1 - 0.4 * u) +
									flip,
								0,
							),
						),
				{
					// Feathers painted in rows: white, then teal, then a dark edge.
					color: (u, w) => {
						const feather = Math.abs(sin(u * PI * 5)),
							row = w + 0.1 * feather;
						if (row > 0.93) return silk.navy;
						if (row > 0.7) return silk.teal;
						if (row > 0.64) return silk.gold;
						if (row > 0.4) return silk.white;
						if (row > 0.33) return silk.red;
						return silk.white;
					},
					pattern: surface.fur,
					cells: [6, 0.5],
					gloss: 0.4,
					glow: 0.16,
					sway: (u, w) => 0.05 * w * u,
					bone: bind,
				},
			);
		// Spars.
		s.limb(
			[0, 0.25, 0.5, 0.75, 1].map((u) => {
				const p = front(u);
				return [
					p.x,
					0.24 * sin(u * PI * 0.9) + 0.02,
					p.z,
					0.032 * (1.2 - 0.6 * u),
				] as const;
			}),
			{ ...bamboo, bone: bind },
			{ rows: 26, sides: 8 },
		);
		for (const u of [0.2, 0.4, 0.6, 0.8]) {
			const a = front(u),
				b = rear(u),
				h = 0.24 * sin(u * PI * 0.9);
			s.limb(
				[
					[a.x, h + 0.03, a.z, 0.02],
					[
						(a.x + b.x) / 2,
						h + 0.16 * (1 - 0.4 * u) + 0.025,
						(a.z + b.z) / 2,
						0.018,
					],
					[b.x, h + 0.02, b.z, 0.014],
				],
				{ ...bamboo, bone: bind(u) },
				{ rows: 10, sides: 6 },
			);
		}
		// A bow at the tip of the wing.
		s.blob(
			v(-0.15, 0.2, 2.68),
			v(0.09, 0.09, 0.09),
			{ color: 0xe8402a, gloss: 0.8, glow: 0.3, bone },
			8,
			10,
		);
	});
	// The body, a long lantern of silk with hoops.
	s.limb(
		[
			[0.95, 0.12, 0, 0.12, 0.1],
			[0.6, 0.06, 0, 0.24, 0.2],
			[0.1, 0, 0, 0.28, 0.24],
			[-0.5, 0, 0, 0.2, 0.17],
			[-1.05, 0.02, 0, 0.07, 0.06],
		],
		{
			color: (u) =>
				Math.abs(sin(u * 22)) > 0.93
					? silk.gold
					: u > 0.72
						? silk.navy
						: silk.white,
			pattern: surface.fur,
			glow: 0.25,
			gloss: 0.4,
			bone: body,
		},
		{ rows: 40, sides: 18 },
	);
	// Neck and head of a crane, with its red crown.
	s.limb(
		[
			[0.85, 0.12, 0, 0.12],
			[1.2, 0.26, 0, 0.09],
			[1.55, 0.44, 0, 0.085],
			[1.85, 0.52, 0, 0.12],
			[2.05, 0.5, 0, 0.07],
		],
		{
			color: (u) => (u > 0.32 && u < 0.62 ? silk.navy : silk.white),
			pattern: surface.fur,
			glow: 0.2,
			gloss: 0.4,
			bone: (u) => [body, neck, Math.min(1, u * 2.2)],
		},
		{ rows: 30, sides: 14 },
	);
	s.limb(
		[
			[1.98, 0.51, 0, 0.055],
			[2.3, 0.46, 0, 0.03],
			[2.62, 0.4, 0, 0.004],
		],
		{ color: 0xf0a22c, pattern: surface.horn, gloss: 0.8, bone: neck },
		{ rows: 10, sides: 10, caps: [0, 0.03] },
	);
	s.blob(
		v(1.86, 0.62, 0),
		v(0.1, 0.05, 0.075),
		{ color: 0xf0301c, glow: 0.6, gloss: 0.6, bone: neck },
		8,
		12,
	);
	pair(s, () =>
		s.blob(
			v(1.93, 0.55, 0.09),
			v(0.03, 0.03, 0.018),
			{ color: 0x120a10, gloss: 1, bone: neck },
			6,
			10,
		),
	);
	// Ribbons.
	for (let k = 0; k < tails; k++) {
		const { bind } = tail(k),
			wide = k === 1 ? 0.2 : 0.14;
		s.patch(
			60,
			4,
			(u, w, out) =>
				out.set(
					-tailLong * u,
					0,
					(w - 0.5) * 2 * wide * (1 - 0.35 * u) * (u > 0.96 ? 1.3 : 1),
				),
			{
				color: (u) =>
					Math.floor(u * 14) % 2
						? k === 1
							? silk.red
							: silk.teal
						: silk.white,
				pattern: surface.fur,
				cells: [8, 0.3],
				glow: 0.25,
				gloss: 0.5,
				bone: (u) => bind(-tailLong * u),
			},
		);
	}
	return s.build();
}

/** A great kite takes the ball up into the sky, turns over and falls on the goal like a hawk. */
export const kiteStoop: MakeForm = (stage) => {
	const { clouds, streams } = stage;
	const kite = figure(
		stage.layer,
		stage.sculpted("kite stoop", kiteShape),
		4 + tails * joints,
		{ tint: look.tint, rim: look.rim },
	);
	const light = kickLight(stage, look);
	const ribbons = Array.from({ length: tails }, (_, k) => tail(k));
	const root = new Matrix4(),
		part = new Matrix4(),
		hinge = new Matrix4();

	/** Put the kite at a place with its beak along `ahead` and its back towards `sky`. `fold` draws the wings in. */
	function hang(
		at: Vector3,
		ahead: Vector3,
		sky: Vector3,
		size: number,
		clock: number,
		fold: number,
		line: (k: number) => Vector3[],
	) {
		const x = ahead.clone().normalize(),
			z = new Vector3().crossVectors(x, sky).normalize(),
			y = new Vector3().crossVectors(z, x);
		root
			.makeBasis(x, y, z)
			.scale(new Vector3(size, size, size))
			.setPosition(at);
		kite.set(body, root);
		for (const [bone, side] of [
			[right, 1],
			[leftWing, -1],
		] as const) {
			// Wings turn about the hinge along the body, and sweep back in the fall.
			part.makeTranslation(0.2, 0, 0.12 * side);
			part.multiply(
				hinge.makeRotationX(
					-side * (0.16 + 0.13 * sin(clock * 6) - 0.5 * fold),
				),
			);
			part.multiply(hinge.makeRotationY(side * 0.85 * fold));
			part.multiply(hinge.makeTranslation(-0.2, 0, -0.12 * side));
			kite.set(bone, part.premultiply(root));
		}
		part
			.makeTranslation(1, 0.16, 0)
			.multiply(hinge.makeRotationZ(0.1 * sin(clock * 4) - 0.25 * fold))
			.multiply(hinge.makeTranslation(-1, -0.16, 0));
		kite.set(neck, part.premultiply(root));
		for (const [k, ribbon] of ribbons.entries())
			ribbon.lay(kite, line(k), () => size * 1.1);
	}
	/** Ribbons that stream behind a point and wave. */
	const stream =
		(
			from: Vector3,
			back: Vector3,
			across: Vector3,
			size: number,
			clock: number,
		) =>
		(k: number) =>
			Array.from({ length: joints }, (_, i) => {
				const u = i / (joints - 1);
				return from
					.clone()
					.addScaledVector(back, (tailLong * size * i) / (joints - 1))
					.addScaledVector(
						across,
						(k - 1) * (0.14 + 0.45 * u) * size +
							0.3 * u * sin(clock * 6 - i * 0.8 + k),
					)
					.add(v(0, 0.3 * u * sin(clock * 5 - i * 0.9 + k * 2)));
			});

	return (moment) => {
		const { act, t, clock, at, way, path } = moment;
		light.gather(moment);
		if (act === "burst") {
			light.burst(at, t, 3, { fire: 0.7 });
			// Scraps of silk.
			for (let i = 0; i < 22; i++) {
				const a = i * 2.4,
					r = 3.4 * (1 - (1 - t) ** 2) * (0.3 + 0.7 * hash(i));
				clouds.add(
					v(
						at.x + r * cos(a),
						Math.max(0.1, at.y + 2.6 * hash(i + 4) * t * (1.6 - t) + 0.2),
						at.z + r * sin(a),
					),
					0.14 + 0.1 * hash(i + 2),
					[0xffffff, 0x20b4c8, 0xe8402a][i % 3],
					1 - t,
					{ seed: hash(i), spin: a + clock * 4, stretch: 0.5 },
				);
			}
			return;
		}
		if (act === "gather") {
			const form = bell(t, 0.03, 0.22, 0.47, 0.58);
			if (form < 0.01) return;
			// It rises behind the player with spread wings and looks over their head.
			const lift = step(t, 0, 0.3),
				from = beside(at, way, -2.9, 0.7 + 1.3 * lift + 0.12 * sin(clock * 3)),
				ahead = way.clone().multiplyScalar(0.72).add(v(0, 0.7)),
				back = way.clone().multiplyScalar(-0.45).add(v(0, -0.9)).normalize(),
				across = v(-way.z, 0, way.x);
			hang(
				from,
				ahead,
				way.clone().multiplyScalar(-1).add(v(0, 0.6)),
				1.05,
				clock,
				-0.25 * (1 - lift),
				stream(
					from.clone().addScaledVector(back, 1),
					back.clone().add(v(0, 0.35)).normalize(),
					across,
					0.75,
					clock,
				),
			);
			kite.show({
				clock,
				form,
				opacity: 1,
				spirit: 0.4 * (1 - form),
				heat: 0.1,
			});
			wind(at, 1.8, form, clock);
			return;
		}
		if (!path) return;
		const ahead = heading(path, t),
			fall = step(t, 0.5, 0.62),
			size = (1.05 + 0.5 * fall) * (0.5 + 0.5 * step(t, 0, 0.12));
		const flat = ahead.clone().setY(0);
		if (flat.lengthSq() < 1e-4) flat.copy(way);
		flat.normalize();
		const across = v(-flat.z, 0, flat.x);
		// The back of the kite stays on the outside of the turn.
		const sky = new Vector3().crossVectors(across, ahead).normalize();
		const spin = 2 * PI * step(t, 0.42, 0.62);
		sky.applyAxisAngle(ahead, spin);
		const p = path(t),
			middle = p
				.clone()
				.addScaledVector(ahead, -1.5 * size)
				.addScaledVector(sky, 0.35);
		const behind = follow(path, t, joints, (tailLong * size) / (joints - 1));
		hang(
			middle,
			ahead,
			sky,
			size,
			clock,
			0.72 * fall * (1 - step(t, 0.95, 1)),
			(k) =>
				behind.map((q, i) => {
					const u = i / (joints - 1);
					return q
						.clone()
						.addScaledVector(ahead, -2.4 * size * (1 - u))
						.addScaledVector(
							across,
							(k - 1) * (0.16 + 0.4 * u) + 0.32 * u * sin(clock * 9 - i + k),
						)
						.add(v(0, 0.3 * u * sin(clock * 8 - i * 0.9 + 2 * k)));
				}),
		);
		kite.show({
			clock,
			form: step(t, -0.03, 0.07),
			opacity: 1 - step(t, 0.975, 1),
			spirit: 0.35 * (1 - step(t, 0, 0.1)) + 0.2 * fall,
			heat: 0.45 * fall,
		});
		// Air tears at the wings, most of all in the fall.
		for (let k = 0; k < 6; k++) {
			const hand = k % 2 ? 1 : -1,
				wide = (0.5 + 0.85 * Math.floor(k / 2)) * size * (1 - 0.45 * fall);
			const trail = follow(path, t, 16, 0.3 + 0.18 * fall);
			streams.add(
				trail.map((q, i) =>
					q
						.clone()
						.addScaledVector(across, hand * wide * (1 - 0.02 * i))
						.add(v(0, 0.12 * sin(clock * 7 + i * 0.6 + k))),
				),
				(u) => (0.09 + 0.07 * fall) * (1 - u),
				k < 2 ? look.hot : look.tint,
				0.4 + 0.5 * fall,
				k / 6,
			);
		}
		if (fall > 0.2)
			for (let i = 0; i < 16; i++) {
				const f = fract(hash(i) + clock * 2.4),
					a = i * 2.4;
				clouds.add(
					p
						.clone()
						.addScaledVector(ahead, 0.4 - 3 * f)
						.addScaledVector(across, (0.35 + 0.7 * f) * cos(a))
						.addScaledVector(sky, (0.35 + 0.7 * f) * sin(a)),
					0.25 + 0.35 * f,
					0xbff4ff,
					0.4 * (1 - f) * fall,
					{ fire: 0.7, seed: hash(i + 3) },
				);
			}
		wind(path(0).setY(0), 2.2, 1 - step(t, 0.05, 0.3), clock);
	};

	/** Wind that lifts dust and grass round a place. */
	function wind(at: Vector3, size: number, power: number, clock: number) {
		if (power < 0.01) return;
		for (let k = 0; k < 4; k++)
			streams.add(
				Array.from({ length: 18 }, (_, i) => {
					const u = i / 17,
						a = k * 1.57 + u * 4.2 + clock * 5;
					return v(
						at.x + cos(a) * size * (0.4 + 0.6 * u),
						at.y + 0.15 + 2 * u * u,
						at.z + sin(a) * size * (0.4 + 0.6 * u),
					);
				}),
				(u) => 0.09 * sin(PI * u),
				0xcff8ff,
				0.5 * power,
				k / 4,
			);
	}
};
