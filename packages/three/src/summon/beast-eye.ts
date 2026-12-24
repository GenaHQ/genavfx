import { type Color, Vector3 } from "three";
import type { Sculpt } from "./sculpt";
import { type Brush, surface } from "./sculpt-brush";

export interface EyeOptions {
	at: Vector3;
	/** Where the eye looks. */
	look: Vector3;
	/** Points from the pupil to the brow. */
	up: Vector3;
	radius: number;
	color: number;
	glow?: number;
	/** Skin of the lids. */
	lid: Omit<Brush, "color"> & { color: number | Color };
	/** How far the upper and the lower lid close, 0 to 1. */
	upper?: number;
	lower?: number;
	/** Lowers the upper lid towards the front, for a fierce stare. */
	slant?: number;
}

/** A ball with a slit pupil between two heavy lids. */
export function beastEye(
	s: Sculpt,
	{
		at,
		look,
		up,
		radius,
		color,
		glow = 1.2,
		lid,
		upper = 0.5,
		lower = 0.34,
		slant = 0.2,
	}: EyeOptions,
) {
	const out = look.clone().normalize();
	const top = up.clone().addScaledVector(out, -up.dot(out)).normalize();
	// Points forward on both sides of a head that looks along +X.
	const front = new Vector3().crossVectors(top, out);
	if (front.x < 0) front.negate();
	const mirrored = new Vector3().crossVectors(top, out).x < 0;
	s.patch(
		10,
		22,
		(u, w, p) => {
			const polar = u * 1.75;
			const a = (mirrored ? -w : w) * Math.PI * 2;
			p.copy(at)
				.addScaledVector(out, radius * Math.cos(polar))
				.addScaledVector(top, radius * Math.sin(polar) * Math.cos(a))
				.addScaledVector(front, radius * Math.sin(polar) * Math.sin(a));
		},
		{ color, pattern: surface.eye, glow, gloss: 1 },
		true,
	);
	// Each lid is part of a slightly larger ball that turns about the corners of the eye.
	for (const [side, close] of [
		[1, upper],
		[-1, lower],
	]) {
		s.patch(
			8,
			14,
			(u, w, p) => {
				const across = (2 * w - 1) * 1.45;
				const lean = side > 0 ? slant * Math.sin(across) : 0;
				const edge = (close + lean) * (Math.PI / 2) * Math.cos(across * 0.6);
				const turn = -0.5 + u * (0.5 + edge);
				// The rim is a soft roll.
				const thick = radius * (1.13 + 0.1 * Math.sin(Math.PI * u ** 3));
				p.copy(at)
					.addScaledVector(
						top,
						side * thick * Math.cos(across) * Math.cos(turn),
					)
					.addScaledVector(out, thick * Math.cos(across) * Math.sin(turn))
					.addScaledVector(front, thick * 1.06 * Math.sin(across));
			},
			lid,
		);
	}
}
