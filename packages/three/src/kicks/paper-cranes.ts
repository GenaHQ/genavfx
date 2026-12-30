import { Color, Euler, Matrix4, Vector3 } from "three";
import { cos, fract, hash, sin, step } from "../ultimate-palette";
import { swarm } from "../summon/figure";
import { pair, Sculpt } from "../summon/sculpt";
import { surface } from "../summon/sculpt-brush";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, heading, kickLight, stand, v } from "./kick-kit";

const look: KickLook = {
	tint: 0xff8a5a,
	hot: 0xfff3dc,
	rim: 0xffe9cf,
	petals: 9,
};
const cream = new Color(0xfff4de),
	fold = new Color(0xe9d3ad),
	red = new Color(0xd22f24),
	leafGold = new Color(0xe7b04a);

/** A folded paper crane along +X, two units from wing tip to wing tip. */
function craneShape() {
	const s = new Sculpt();
	/** One flat sheet between four corners. Every sheet has edges of its own, as paper does. */
	const sheet = (
		corners: readonly [Vector3, Vector3, Vector3, Vector3],
		color: (u: number, w: number) => Color,
		sway = 0,
	) => {
		const [a, b, c, d] = corners;
		s.patch(
			6,
			6,
			(u, w, out) =>
				out
					.copy(a)
					.lerp(b, w)
					.multiplyScalar(1 - u)
					.add(new Vector3().copy(c).lerp(d, w).multiplyScalar(u)),
			{
				color,
				pattern: surface.cloth,
				gloss: 0.25,
				glow: 0.32,
				sway: (u) => sway * u * u,
			},
		);
	};
	const spine = v(0.02, 0.16),
		keel = v(0, -0.12),
		chest = v(0.32, 0.02),
		rump = v(-0.32, 0.02);
	pair(s, () => {
		// The boat of the body.
		sheet([spine, chest, v(0, 0.05, 0.1), v(0.02, -0.1, 0.03)], () => cream);
		sheet([spine, rump, v(0, 0.05, 0.1), v(-0.02, -0.1, 0.03)], () => fold);
		// A wing with a painted edge and a red wave pattern near the body.
		sheet(
			[
				v(0.24, 0.1, 0.03),
				v(-0.24, 0.1, 0.03),
				v(0.06, 0.42, 1),
				v(-0.12, 0.4, 0.96),
			],
			(u, w) =>
				u > 0.86
					? red
					: w < 0.1 || w > 0.9
						? leafGold
						: u < 0.5 && (u * 9 + Math.abs(((w * 4) % 1) - 0.5)) % 1.5 < 0.42
							? red
							: cream,
			0.16,
		);
		// Neck and tail are thin folds.
		sheet(
			[chest, v(0.22, 0.08, 0.05), v(0.66, 0.5, 0), v(0.6, 0.5, 0.012)],
			() => cream,
		);
		sheet(
			[rump, v(-0.22, 0.08, 0.05), v(-0.78, 0.46, 0), v(-0.7, 0.46, 0.012)],
			(u) => (u > 0.7 ? red : fold),
		);
		sheet(
			[
				v(0.66, 0.5, 0),
				v(0.58, 0.52, 0.02),
				v(0.86, 0.38, 0),
				v(0.85, 0.385, 0.004),
			],
			() => red,
		);
	});
	sheet([keel, keel, chest, rump], () => fold);
	return s.build();
}
/** A paper charm, one unit long, with a red seal and strokes of a brush. */
function charmShape() {
	const s = new Sculpt();
	for (const face of [0.004, -0.004])
		s.patch(
			14,
			8,
			(u, w, out) =>
				out.set(
					face + 0.06 * sin(u * 5),
					0.5 - u,
					(w - 0.5) * 0.34 * Math.sign(face),
				),
			{
				color: (u, w) => {
					const x = Math.abs(w - 0.5);
					if (u < 0.05 || u > 0.95 || x > 0.44) return red;
					if (Math.hypot((u - 0.2) * 3, x * 1.2) < 0.26) return red;
					// Strokes below the seal.
					if (u > 0.36 && u < 0.88) {
						if (x < 0.07) return red;
						if ((u * 11) % 1 < 0.3 && x < 0.32 - 0.2 * ((u * 5) % 1))
							return red;
					}
					return u < 0.34 && u > 0.32 ? leafGold : cream;
				},
				pattern: surface.cloth,
				gloss: 0.2,
				glow: 0.35,
				sway: (u) => 0.08 * u,
			},
		);
	return s.build();
}

/** Folded cranes and paper charms fly with a ball. Several keys in one frame make several balls that look alike. */
export const paperCranes: MakeForm = (stage) => {
	const { clouds, streams, layer } = stage;
	const cover = { tint: look.tint, rim: look.rim, relief: 0.3 };
	const cranes = swarm(
			layer,
			stage.sculpted("paper crane", craneShape),
			22,
			cover,
		),
		charms = swarm(layer, stage.sculpted("paper charm", charmShape), 30, cover);
	const light = kickLight(stage, look);
	const root = new Matrix4(),
		angles = new Euler();

	/** Wings of paper do not beat. The bird rocks and glides instead. */
	function crane(
		at: Vector3,
		way: Vector3,
		size: number,
		clock: number,
		seed: number,
		climb = 0,
	) {
		if (size < 0.01) return;
		cranes.add(
			stand(
				root,
				at,
				way,
				size,
				climb + 0.16 * sin(clock * 7 + seed * 9),
				0.32 * sin(clock * 5 + seed * 17),
			),
		);
	}
	function charm(at: Vector3, size: number, clock: number, seed: number) {
		if (size < 0.01) return;
		charms.add(
			root
				.makeRotationFromEuler(
					angles.set(
						clock * (2 + seed * 3) + seed * 20,
						clock * 2.6 + seed * 11,
						0.5 * sin(clock * 4 + seed * 7),
					),
				)
				.scale(new Vector3(size, size, size))
				.setPosition(at),
		);
	}
	const show = (clock: number, opacity = 1) => {
		for (const flock of [cranes, charms])
			flock.show({ clock, form: 1, opacity, spirit: 0.03 });
	};

	return (moment) => {
		const { act, t, clock, at, way, path } = moment;
		light.gather(moment);
		cranes.begin();
		charms.begin();
		if (act === "gather") {
			const power = bell(t, 0.02, 0.16, 0.88, 1),
				inward = step(t, 0.5, 0.95),
				big = bell(t, 0.04, 0.2, 0.48, 0.6);
			// One great crane behind the player, and a wheel of small ones.
			crane(
				beside(at, way, -1.9, 0.9 + 1.1 * step(t, 0, 0.26)),
				way,
				1.95 * big,
				0.25 * clock,
				0.3,
				0.25,
			);
			for (let i = 0; i < 16; i++) {
				const a = i * 0.785 + clock * (i < 8 ? 1.7 : -1.4),
					r = (i < 8 ? 1.6 : 2.3) * (1 - 0.55 * inward),
					hand = i < 8 ? 1 : -1;
				crane(
					beside(
						at,
						way,
						r * cos(a),
						(i < 8 ? 0.8 : 1.9) + 0.25 * sin(clock * 2 + i),
						r * sin(a),
					),
					beside(v(0, 0), way, -sin(a) * hand, 0, cos(a) * hand),
					0.3 * power * step(t, 0.02 * hash(i), 0.12 + 0.1 * hash(i)),
					clock,
					hash(i),
				);
			}
			for (let i = 0; i < 24; i++) {
				const f = fract(hash(i) + clock * 0.32),
					a = i * 2.4 + 2.2 * clock,
					r = (0.9 + 1.2 * hash(i + 4)) * (1 - 0.6 * inward);
				charm(
					beside(at, way, r * cos(a), 0.1 + 2.7 * f, r * sin(a)),
					0.34 * power * Math.min(1, 5 * f * (1 - f)),
					clock,
					hash(i + 2),
				);
			}
			show(clock);
			return;
		}
		if (act === "burst") {
			// Only paper: it scatters and sinks to the ground.
			const out = 1 - (1 - t) ** 2.4,
				middle = at.clone().setY(Math.max(0.6, at.y));
			light.burst(middle, t, 1.1, { fire: 0.2, count: 12, ground: false });
			for (let i = 0; i < 26; i++) {
				const a = i * 2.4,
					r = 1.7 * (0.25 + 0.75 * hash(i)) * out;
				charm(
					v(
						middle.x + r * cos(a),
						Math.max(
							0.05,
							middle.y + 1.3 * (hash(i + 3) - 0.3) * out - 1.5 * t * t,
						),
						middle.z + r * sin(a),
					),
					0.32 * (1 - step(t, 0.6, 1)),
					clock,
					hash(i + 2),
				);
			}
			for (let i = 0; i < 5; i++) {
				const a = i * 1.257,
					flee = beside(v(0, 0), way, cos(a), 0.6, sin(a));
				crane(
					middle.clone().addScaledVector(flee, 2.6 * out),
					flee.clone().setY(0).normalize(),
					0.3 * (1 - step(t, 0.5, 1)),
					clock,
					hash(i),
					0.6,
				);
			}
			show(clock);
			return;
		}
		if (!path) return;
		const p = path(t),
			ahead = heading(path, t),
			flat = v(ahead.x, 0, ahead.z).normalize(),
			long = path(0).distanceTo(path(1)) || 1,
			grown = step(t, 0, 0.1);
		// A crane carries the ball below its body, and others follow.
		crane(
			beside(p, flat, 0, 0.3),
			flat,
			0.85 * (0.4 + 0.6 * grown),
			clock,
			0.4,
			Math.asin(Math.max(-0.7, Math.min(0.7, ahead.y))),
		);
		for (let i = 0; i < 4; i++) {
			const s = t - (0.55 + 0.42 * i) / long;
			if (s < 0) break;
			const a = clock * 4 + i * 1.7;
			crane(
				beside(path(s), flat, 0, 0.2 + 0.25 * sin(a), 0.45 * cos(a)),
				flat,
				0.34,
				clock,
				hash(i + 5),
			);
		}
		for (let i = 0; i < 12; i++) {
			const behind = (i + fract(clock * 7)) * 0.24,
				s = t - behind / long;
			if (s < 0) break;
			const age = behind / 2.9,
				a = i * 2.4;
			charm(
				beside(
					path(s),
					flat,
					0,
					0.3 * sin(a) * (0.5 + age) - 0.3 * age,
					0.5 * cos(a) * (0.4 + age),
				),
				0.24 * (1 - age),
				clock,
				hash(i),
			);
		}
		show(clock);
		for (let k = 0; k < 3; k++)
			streams.add(
				Array.from({ length: 12 }, (_, i) => {
					const s = Math.max(0, t - (i * 0.2) / long),
						a = k * 2.09 + i * 0.5 - clock * 8;
					return beside(path(s), flat, 0, 0.24 * sin(a), 0.24 * cos(a));
				}),
				(u) => 0.06 * (1 - u) + 0.008,
				k ? look.hot : look.tint,
				0.6,
				k / 3,
			);
		for (let i = 0; i < 5; i++)
			clouds.add(
				p.clone(),
				0.3 + 0.08 * i,
				i % 2 ? look.hot : look.tint,
				0.14,
				{ fire: 1, seed: hash(i), spin: clock * 2 + i },
			);
	};
};
