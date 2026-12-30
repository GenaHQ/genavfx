import { Color, Matrix4, Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { swarm } from "../summon/figure";
import { Sculpt } from "../summon/sculpt";
import { surface } from "../summon/sculpt-brush";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, heading, kickLight, stand, v } from "./kick-kit";
import { halo, storm } from "./kick-marks";

const look: KickLook = {
	tint: 0x3f8dff,
	hot: 0xe4f3ff,
	rim: 0xbfe0ff,
	petals: 8,
};
/** Metres from the middle of the cage to its bars. */
export const cageRadius = 2.3;
const drums = 8,
	bars = 10;
const navy = new Color(0x1c2f66),
	skin = new Color(0xefe3c6),
	gold = new Color(0xd9a13a);

/** A small thunder drum that faces +X, one unit wide. */
function drumShape() {
	const s = new Sculpt();
	s.limb(
		[
			[-0.17, 0, 0, 0.43],
			[0, 0, 0, 0.5],
			[0.17, 0, 0, 0.43],
		],
		{ color: navy, pattern: surface.metal, gloss: 0.85, glow: 0.2 },
		{ rows: 8, sides: 28, caps: [0, 0] },
	);
	for (const end of [1, -1]) {
		s.patch(
			8,
			40,
			(u, w, out) => {
				const a = w * 2 * PI * end;
				out.set(
					end * (0.175 + 0.03 * (1 - u * u)),
					0.43 * u * cos(a),
					0.43 * u * sin(a),
				);
			},
			{
				// A bolt with two kinks in a ring.
				color: (u, w) => {
					const a = w * 2 * PI,
						y = u * cos(a),
						z = u * sin(a);
					if (u > 0.82 && u < 0.92) return navy;
					const middle =
						y > 0.2
							? 0.25 - y * 0.5
							: y > -0.15
								? 0.15 - y * 1.1
								: -y * 0.55 - 0.2;
					return Math.abs(z - middle) < 0.11 && Math.abs(y) < 0.66
						? navy
						: skin;
				},
				pattern: surface.cloth,
				glow: 0.4,
				gloss: 0.3,
			},
			true,
		);
		s.limb(
			Array.from({ length: 25 }, (_, i) => {
				const a = (i / 24) * 2 * PI;
				return [end * 0.165, 0.44 * cos(a), 0.44 * sin(a), 0.035] as const;
			}),
			{ color: gold, pattern: surface.metal, gloss: 1, glow: 0.25 },
			{ rows: 40, sides: 7, caps: [0, 0], up: v(1, 0, 0) },
		);
	}
	return s.build();
}
/** A thunder spike of bronze, one unit high, with a claw of four prongs. */
function spikeShape() {
	const s = new Sculpt();
	const bronze = {
		color: gold,
		pattern: surface.metal,
		gloss: 0.9,
		glow: 0.2,
	};
	s.limb(
		[
			[0, -0.1, 0, 0.05],
			[0, 0.12, 0, 0.09],
			[0, 0.3, 0, 0.05],
			[0, 0.45, 0, 0.1],
			[0, 0.56, 0, 0.05],
		],
		bronze,
		{ rows: 18, sides: 12, up: v(1, 0, 0) },
	);
	for (let k = 0; k < 4; k++) {
		const a = k * (PI / 2) + 0.4,
			at = (r: number, y: number, thick: number) =>
				[r * cos(a), y, r * sin(a), thick] as const;
		s.limb(
			[
				at(0.03, 0.5, 0.045),
				at(0.17, 0.62, 0.04),
				at(0.15, 0.82, 0.032),
				at(0.03, 1, 0.008),
			],
			bronze,
			{ rows: 12, sides: 8, up: v(1, 0, 0) },
		);
	}
	return s.build();
}

/** A ball of lightning flies. Where it lands, thunder drums and bolts close a cage. */
export const thunderCage: MakeForm = (stage) => {
	const { clouds, streams, mark, layer } = stage;
	const cover = { tint: look.tint, rim: look.rim, relief: 0.4 };
	const ring = swarm(
			layer,
			stage.sculpted("thunder drum", drumShape),
			drums,
			cover,
		),
		spikes = swarm(
			layer,
			stage.sculpted("thunder spike", spikeShape),
			bars,
			cover,
		);
	const light = kickLight(stage, look),
		floor = mark(storm),
		glow = mark(halo, { flat: false });
	const root = new Matrix4(),
		up = v(0, 1);

	/** A crooked line that jumps to another way eleven times a second. */
	function bolt(
		from: Vector3,
		to: Vector3,
		seed: number,
		clock: number,
		power: number,
		wild = 0.16,
		wide = 0.06,
	) {
		if (power < 0.02) return;
		const jump = Math.floor(clock * 11 + seed * 7.3) + seed * 31,
			long = from.distanceTo(to),
			count = Math.max(5, Math.min(12, Math.round(long * 3.5)));
		const along = to.clone().sub(from).normalize(),
			side = new Vector3().crossVectors(along, up);
		if (side.lengthSq() < 0.02) side.set(1, 0, 0);
		side.normalize();
		const other = new Vector3().crossVectors(along, side);
		streams.add(
			Array.from({ length: count }, (_, i) => {
				const u = i / (count - 1),
					room = Math.min(1, 6 * u * (1 - u)) * wild * Math.min(1.4, long);
				return from
					.clone()
					.lerp(to, u)
					.addScaledVector(side, (hash(jump + i * 1.7) - 0.5) * 2 * room)
					.addScaledVector(other, (hash(jump + i * 2.9 + 5) - 0.5) * 2 * room);
			}),
			(u) => wide * (1 - 0.45 * u) + 0.012,
			fract(seed * 3.7) > 0.45 ? look.hot : look.tint,
			power * (0.75 + 0.5 * hash(jump)),
			fract(seed),
		);
	}
	/** A ball of lightning with bolts all round. */
	function orb(at: Vector3, r: number, clock: number, power: number) {
		glow({ at, size: r * 3.4, strength: 0.8 * power, color: look.tint });
		for (let k = 0; k < 9; k++) {
			const jump = Math.floor(clock * 9 + k * 0.4) + k * 13,
				a = hash(jump) * 2 * PI,
				b = Math.acos(2 * hash(jump + 3) - 1);
			const out = v(sin(b) * cos(a), cos(b), sin(b) * sin(a));
			bolt(
				at.clone().addScaledVector(out, r * 0.35),
				at.clone().addScaledVector(out, r * (1.5 + 0.8 * hash(jump + 6))),
				k / 9,
				clock,
				power,
				0.2,
				0.05,
			);
		}
		for (let i = 0; i < 7; i++)
			clouds.add(
				at
					.clone()
					.add(
						v(
							0.35 * r * sin(clock * 9 + i * 2),
							0.35 * r * cos(clock * 8 + i),
							0.3 * r * sin(i * 3 + clock * 7),
						),
					),
				r * (0.65 + 0.3 * hash(i)),
				i % 2 ? look.hot : look.tint,
				0.6 * power,
				{ fire: 1, seed: hash(i + 2), spin: clock * 3 + i },
			);
	}

	return (moment) => {
		const { act, t, clock, at, way, path } = moment;
		light.gather(moment);
		ring.begin();
		spikes.begin();
		if (act === "gather") {
			// The ring of drums on the back of a thunder god, with bolts from one to the next.
			const form = bell(t, 0.02, 0.18, 0.5, 0.62);
			if (form < 0.01) return;
			const middle = beside(at, way, -1.7, 1.75),
				r = 1.75 * (0.6 + 0.4 * form);
			const places = Array.from({ length: drums }, (_, i) => {
				const a = (i / drums) * 2 * PI + 0.35 * clock;
				return beside(middle, way, 0, r * sin(a), r * cos(a));
			});
			for (const [i, place] of places.entries()) {
				const beat = Math.exp(-fract(clock * 1.6 + i / drums) * 7);
				ring.add(stand(root, place, way, 0.62 * (1 + 0.2 * beat), 0));
				bolt(place, places[(i + 1) % drums], i / drums, clock, form, 0.12);
			}
			ring.show({
				clock,
				form,
				opacity: 1,
				spirit: 0.3 * (1 - form) + 0.04,
				flash: 0.25 * form * hash(Math.floor(clock * 14)),
			});
			for (let k = 0; k < 4; k++) {
				const a = k * 1.57 + clock;
				bolt(
					beside(at, way, 1.5 * cos(a), 3.2, 1.5 * sin(a)),
					beside(at, way, 0.9 * cos(a + 0.4), 0.05, 0.9 * sin(a + 0.4)),
					k + 0.3,
					clock,
					form * step(hash(Math.floor(clock * 7) + k), 0.35, 0.6),
				);
			}
			return;
		}
		if (act === "burst") {
			light.burst(at.clone().setY(Math.max(0.8, at.y)), t, 2.2, {
				fire: 0.8,
				count: 20,
			});
			for (let k = 0; k < 9; k++) {
				const a = k * 0.7,
					r = 2.6 * step(t, 0, 0.5);
				bolt(
					v(at.x, 0.7, at.z),
					v(at.x + r * cos(a), 0.05 + 1.3 * hash(k), at.z + r * sin(a)),
					k / 9,
					clock,
					1 - step(t, 0.3, 0.8),
					0.22,
				);
			}
			floor({
				at: v(at.x, 0.04, at.z),
				size: cageRadius * (1 + 0.5 * t),
				strength: 1 - step(t, 0.1, 0.8),
				age: 1,
				color: look.tint,
			});
			return;
		}
		const long = path ? path(0).distanceTo(path(1)) : 0;
		if (path && long > 0.5) {
			// On its way to the place where the cage will stand.
			const p = path(t),
				ahead = heading(path, t),
				grown = 0.4 + 0.6 * step(t, 0, 0.12);
			orb(p, 0.42 * grown, clock, 1);
			for (let k = 0; k < 4; k++)
				bolt(
					p,
					beside(
						path(Math.max(0, t - (0.9 + 0.5 * k) / long)),
						v(ahead.x, 0, ahead.z),
						0,
						0.5 * (hash(k + Math.floor(clock * 8)) - 0.5),
						0.8 * (hash(k + 4 + Math.floor(clock * 8)) - 0.5),
					),
					k + 0.2,
					clock,
					0.8,
					0.14,
				);
			// It licks at the ground.
			if (p.y < 2.4)
				bolt(p, v(p.x - 0.5 * ahead.x, 0.03, p.z), 0.77, clock, 0.75, 0.2);
			return;
		}
		const open = step(t, 0, 0.07),
			gone = 1 - step(t, 0.93, 1),
			power = open * gone;
		floor({
			at: v(at.x, 0.04, at.z),
			size: cageRadius * 1.06 * open,
			strength: 0.9 * gone,
			age: 1,
			color: look.tint,
		});
		const crown = 2.45,
			narrow = 1.35;
		const places = Array.from({ length: drums }, (_, i) => {
			const a = (i / drums) * 2 * PI + 0.7 * clock;
			return v(
				at.x + narrow * cos(a),
				crown + 0.08 * sin(clock * 3 + i * 1.6) + 2.5 * (1 - open) ** 2,
				at.z + narrow * sin(a),
			);
		});
		for (const [i, place] of places.entries()) {
			const out = v(place.x - at.x, 0, place.z - at.z).normalize(),
				beat = Math.exp(-fract(clock * 1.5 + i * 0.37) * 6);
			ring.add(stand(root, place, out, 0.52 * open * (1 + 0.18 * beat), -0.35));
			bolt(place, places[(i + 1) % drums], i / drums, clock, 0.75 * power, 0.1);
		}
		for (let i = 0; i < bars; i++) {
			const a = (i / bars) * 2 * PI,
				foot = v(
					at.x + cageRadius * cos(a),
					0.02 - 0.9 * (1 - open),
					at.z + cageRadius * sin(a),
				);
			spikes.add(
				root
					.makeRotationY(-a)
					.scale(new Vector3(0.62, 0.62, 0.62))
					.setPosition(foot),
			);
			const tip = v(foot.x, 0.6, foot.z),
				nearest = places.reduce((a, b) =>
					a.distanceTo(tip) < b.distanceTo(tip) ? a : b,
				);
			// Bars flicker, but never all at once.
			const on =
				hash(Math.floor(clock * 6 + i * 0.3) + i * 5) > 0.22 ? 1 : 0.25;
			bolt(tip, nearest, i / bars, clock, 0.95 * power * on, 0.1, 0.075);
			bolt(
				tip,
				v(
					at.x + cageRadius * cos(a + (2 * PI) / bars),
					0.6,
					at.z + cageRadius * sin(a + (2 * PI) / bars),
				),
				i + 0.4,
				clock,
				0.6 * power * step(hash(Math.floor(clock * 5) + i * 3), 0.4, 0.6),
				0.13,
				0.045,
			);
		}
		for (const flock of [ring, spikes])
			flock.show({
				clock,
				form: 1,
				opacity: gone,
				spirit: 0.04 + 0.4 * (1 - open),
				flash: 0.12 * hash(Math.floor(clock * 13)),
			});
		for (let i = 0; i < 18; i++) {
			const f = fract(hash(i) + clock * 0.8),
				a = i * 2.4,
				r = cageRadius * Math.sqrt(hash(i + 3));
			clouds.add(
				v(at.x + r * cos(a), 0.1 + 1.5 * f, at.z + r * sin(a)),
				0.07 + 0.08 * hash(i + 6),
				i % 2 ? look.hot : look.tint,
				0.8 * sin(f * PI) * power,
				{ fire: 1, seed: hash(i + 8) },
			);
		}
	};
};
