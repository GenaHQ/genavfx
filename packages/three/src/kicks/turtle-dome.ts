import { Color, Matrix4, type Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import {
	tortoiseLegs,
	tortoiseRig,
	tortoiseShape,
} from "../summon/black-tortoise-body";
import { figure, swarm } from "../summon/figure";
import { aim, Sculpt } from "../summon/sculpt";
import { surface } from "../summon/sculpt-brush";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, kickLight, stand, v } from "./kick-kit";
import { bubble, shock } from "./kick-marks";

const look: KickLook = {
	tint: 0x2fd68c,
	hot: 0xeaffe6,
	rim: 0xc8ffe2,
	petals: 6,
};
/** Metres from the middle on the ground to the shell. */
export const domeRadius = 1.95;
const jade = new Color(0x1f8a63),
	pale = new Color(0x7fe0b4),
	gold = new Color(0xe0a93c);

/** One plate of the shell: a hexagonal frame that faces +X and is open in the middle, one unit from corner to corner. */
function plateShape() {
	const s = new Sculpt();
	const corner = (k: number, r: number) => {
		const a = (k * PI) / 3;
		return [r * cos(a), r * sin(a)] as const;
	};
	const frame = (
		r: number,
		x: number,
		thick: number,
		color: Color,
		glow: number,
	) => {
		for (let k = 0; k < 6; k++) {
			const [y0, z0] = corner(k, r),
				[y1, z1] = corner(k + 1, r);
			s.limb(
				[
					[x, y0, z0, thick],
					[x + 0.006, (y0 + y1) / 2, (z0 + z1) / 2, thick * 0.92],
					[x, y1, z1, thick],
				],
				{ color, pattern: surface.metal, gloss: 0.85, glow },
				{ rows: 4, sides: 7, caps: [0, 0], up: v(1, 0, 0) },
			);
			s.blob(
				v(x, y0, z0),
				v(thick * 1.35, thick * 1.35, thick * 1.35),
				{ color, pattern: surface.metal, gloss: 0.9, glow },
				6,
				8,
			);
		}
	};
	frame(0.47, 0, 0.032, jade, 0.3);
	frame(0.4, 0.012, 0.011, gold, 0.45);
	// A growth ring, as on the back of an old turtle.
	frame(0.28, 0.01, 0.008, pale, 0.6);
	return s.build();
}

interface Plate {
	/** Unit vector from the middle of the dome. */
	out: Vector3;
	size: number;
	/** The order in which blows break them, from 0 to 1. */
	weak: number;
}
/** Plates in four rows from the crown to the ground. */
const plates: readonly Plate[] = [
	[0, 1],
	[0.42, 6],
	[0.83, 11],
	[1.24, 15],
].flatMap(([polar, count], row) =>
	Array.from({ length: count }, (_, k) => {
		const a = ((k + 0.5 * (row % 2)) / count) * 2 * PI;
		return {
			out: v(sin(polar) * cos(a), cos(polar), sin(polar) * sin(a)),
			size: 0.45 * domeRadius,
			weak: hash(row * 31 + k * 7),
		};
	}),
);

/** A turtle's shell of light over a small group. `wear` cracks it and breaks plates out of it. */
export const turtleDome: MakeForm = (stage) => {
	const { clouds, streams, mark, layer } = stage;
	const cover = { tint: look.tint, rim: look.rim };
	const turtle = tortoiseRig(),
		beast = figure(
			layer,
			stage.sculpted("black tortoise", tortoiseShape),
			turtle.names.length,
			{ ...cover, relief: 1.2 },
		),
		shell = swarm(
			layer,
			stage.sculpted("turtle plate", plateShape),
			plates.length,
			{ ...cover, relief: 0.4 },
		);
	const light = kickLight(stage, look),
		glass = mark(bubble, { flat: false }),
		wave = mark(shock);
	const root = new Matrix4(),
		up = v(0, 1),
		side = v(1, 0);

	/** Zigzags over the dome that start at one plate. */
	function cracks(at: Vector3, r: number, wear: number, clock: number) {
		const count = Math.round(wear * 14);
		for (let k = 0; k < count; k++) {
			const start = plates[(k * 5 + 3) % plates.length].out;
			let a = Math.atan2(start.z, start.x),
				b = Math.acos(Math.min(1, start.y));
			const turn = hash(k + 3) * 2 * PI;
			streams.add(
				Array.from({ length: 9 }, (_, i) => {
					if (i) {
						a += (0.13 * cos(turn) + 0.16 * (hash(k * 9 + i) - 0.5)) / sin(b);
						b += 0.11 * sin(turn) + 0.16 * (hash(k * 7 + i + 4) - 0.5);
						b = Math.max(0.12, Math.min(1.5, b));
					}
					const q = r * 1.01;
					return v(
						at.x + q * sin(b) * cos(a),
						at.y + q * cos(b),
						at.z + q * sin(b) * sin(a),
					);
				}),
				(u) => 0.045 * (1 - 0.7 * u) + 0.008,
				k % 3 ? 0xfff2b8 : 0xff9d4a,
				1.1 * (0.8 + 0.2 * sin(clock * 11 + k)),
				k / 14,
			);
		}
	}

	return (moment) => {
		const { act, t, clock, at, way, wear = 0 } = moment;
		light.gather(moment);
		shell.begin();
		if (act === "gather") {
			const form = bell(t, 0.02, 0.2, 0.48, 0.62);
			if (form < 0.01) return;
			turtle.reset();
			// The serpent on its back keeps its head out of this.
			turtle.scale("coil", 0.001);
			const breath = sin(clock * 3),
				rise = bell(t, 0.12, 0.26, 0.36, 0.48);
			turtle.turn("shell", 0.12 * rise);
			turtle.turn("neck", 0.2 * rise + 0.04 * breath);
			turtle.turn("nape", 0.15 * rise);
			turtle.turn("head", -0.1 * rise, 0.1 * sin(clock * 1.7));
			turtle.turn("jaw", -0.1 - 0.4 * rise);
			for (const { front, upper, foot } of tortoiseLegs)
				if (front) {
					turtle.turn(upper, -0.12 * rise);
					turtle.turn(foot, 0.1 * rise);
				}
			turtle.apply(
				stand(
					root,
					beside(at, way, -2.9, -1.1 * (1 - step(t, 0, 0.22))),
					way,
					1.45,
				),
				beast,
			);
			beast.show({ clock, form, opacity: 1, spirit: 0.3 * (1 - form) + 0.04 });
			return;
		}
		const middle = v(at.x, 0.02, at.z);
		if (act === "burst") {
			light.burst(at.clone().setY(1), t, 2.4, { fire: 0.6, count: 24 });
			const out = 1 - (1 - t) ** 2;
			for (const [i, { out: way, size, weak }] of plates.entries()) {
				if (weak < wear * 0.75) continue;
				const place = middle
					.clone()
					.addScaledVector(way, domeRadius * (1 + 0.9 * out));
				place.y = Math.max(0.1, place.y - 2.4 * t * t);
				const s = size * (1 - step(t, 0.35, 0.95));
				if (s < 0.01) continue;
				root.copy(
					aim(
						place,
						way
							.clone()
							.applyAxisAngle(side, 2.4 * t * (hash(i) - 0.5))
							.applyAxisAngle(up, 3 * t * (hash(i + 4) - 0.5)),
						up,
						s,
					),
				);
				shell.add(root);
			}
			shell.show({ clock, form: 1, opacity: 1, spirit: 0.4 });
			cracks(middle, domeRadius * (1 + 0.35 * out), 1 - t, clock);
			return;
		}
		const gone = 1 - step(t, 0.94, 1),
			breath = 1 + 0.01 * sin(clock * 4);
		for (const [i, { out, size, weak }] of plates.entries()) {
			// They fly in one after the other from the ground to the crown.
			const start = 0.02 * (1 - out.y) + 0.012 * hash(i),
				near = step(t, start, start + 0.045);
			if (near < 0.01) continue;
			// Broken plates are gone, and those that are next hang loose.
			if (weak < wear * 0.75) continue;
			const loose = step(weak, wear * 0.75 + 0.25, wear * 0.75) * wear;
			const lean = out.clone();
			if (loose > 0)
				lean
					.applyAxisAngle(up, 0.3 * loose * sin(i * 5 + clock * 9))
					.applyAxisAngle(side, 0.3 * loose * cos(i * 3 + clock * 8));
			// Seen from straight above, the axis of the crown needs another side.
			root.copy(
				aim(
					middle
						.clone()
						.addScaledVector(out, domeRadius * breath * (1 + 1.1 * (1 - near))),
					lean,
					Math.abs(out.y) > 0.95 ? side : up,
					size * near,
				),
			);
			shell.add(root);
		}
		shell.show({
			clock,
			form: 1,
			opacity: gone,
			spirit: 0.12,
			heat: 0.35 * wear,
			flash: 0.35 * bell(t, 0, 0.03, 0.05, 0.12),
		});
		const closed = step(t, 0.03, 0.08) * gone;
		glass({
			at: middle,
			size: domeRadius * 1.06,
			strength: 0.7 * closed * (1 - 0.45 * wear),
			age: wear,
			color: look.tint,
		});
		cracks(middle, domeRadius, wear * closed, clock);
		if (t < 0.12)
			wave({
				at: v(at.x, 0.04, at.z),
				size: 3.4,
				strength: 1 - t / 0.12,
				age: t / 0.12,
				color: look.tint,
			});
		streams.add(
			Array.from({ length: 41 }, (_, i) => {
				const a = (i / 40) * 2 * PI + 0.4 * clock;
				return v(
					at.x + domeRadius * cos(a),
					0.06 + 0.02 * sin(i + clock * 6),
					at.z + domeRadius * sin(a),
				);
			}),
			() => 0.08,
			look.hot,
			0.6 * closed,
			0.3,
		);
		for (let i = 0; i < 16; i++) {
			const f = fract(hash(i) + clock * 0.4),
				a = i * 2.4 + 0.3 * clock,
				b = 1.45 * (1 - f);
			clouds.add(
				v(
					at.x + domeRadius * 1.03 * sin(b) * cos(a),
					domeRadius * 1.03 * cos(b) + 0.05,
					at.z + domeRadius * 1.03 * sin(b) * sin(a),
				),
				0.08 + 0.06 * hash(i + 3),
				i % 2 ? look.hot : look.tint,
				0.65 * sin(f * PI) * closed,
				{ fire: 1, seed: hash(i + 6) },
			);
		}
	};
};
