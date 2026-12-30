import { Matrix4, Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import type { FormStage } from "../summon/stage";
import type { KickLook, KickMoment } from "./kick-form";
import { crest, shock } from "./kick-marks";

export const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
export const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** Rises from 0 to 1 between `a` and `b` and falls again between `c` and `d`. */
export const bell = (t: number, a: number, b: number, c: number, d: number) =>
	step(t, a, b) * (1 - step(t, c, d));

const side = new Vector3();
/** A point beside `at`: metres ahead, upwards and to the right of `way`. */
export function beside(
	at: Vector3,
	way: Vector3,
	ahead: number,
	up = 0,
	right = 0,
) {
	return new Vector3(
		at.x + way.x * ahead - way.z * right,
		at.y + up,
		at.z + way.z * ahead + way.x * right,
	);
}

const tilt = new Matrix4();
/** Place a figure that was built along +X. `pitch` raises its front and `roll` lowers its right side. */
export function stand(
	out: Matrix4,
	at: Vector3,
	way: Vector3,
	size: number,
	pitch = 0,
	roll = 0,
) {
	side.set(-way.z, 0, way.x);
	out
		.makeBasis(way, new Vector3(0, 1, 0), side)
		.scale(new Vector3(size, size, size))
		.setPosition(at);
	if (pitch) out.multiply(tilt.makeRotationZ(pitch));
	if (roll) out.multiply(tilt.makeRotationX(roll));
	return out;
}

/** Heading of a path at `s`. */
export function heading(path: (s: number) => Vector3, s: number) {
	const a = path(Math.max(0, s - 0.01)),
		b = path(Math.min(1, s + 0.01));
	const out = b.sub(a);
	return out.lengthSq() < 1e-9 ? out.set(1, 0, 0) : out.normalize();
}
/** The level part of a heading. */
export function level(out: Vector3, fallback: Vector3) {
	out.y = 0;
	return out.lengthSq() < 1e-6 ? out.copy(fallback) : out.normalize();
}

/** The light that every form shares: the seal it rises from, the strength drawn into the ball, and the last blow. */
export function kickLight(
	{ mark, clouds, streams }: FormStage,
	look: KickLook,
) {
	const seal = mark(crest),
		wave = mark(shock);
	const { tint, hot, petals } = look;

	/** A seal under the player, and light that winds up around them and into the ball at their feet. */
	function gather({ act, t, clock, at, way }: KickMoment, size = 2.3) {
		if (act !== "gather") return;
		const power = bell(t, 0, 0.14, 0.94, 1);
		seal({
			at: beside(at, way, 0, 0.03),
			size,
			strength: power,
			age: step(t, 0, 0.2),
			color: tint,
			spin: clock * 0.4,
			kind: petals,
		});
		// Around the player first. Then all of it runs into the ball.
		const inward = step(t, 0.45, 0.9);
		for (let k = 0; k < 5; k++) {
			const line = Array.from({ length: 22 }, (_, i) => {
				const u = i / 21,
					a = k * 1.257 + u * 3.4 + clock * 3.2;
				const r = (0.75 + 1.25 * (1 - u)) * (1 - 0.86 * inward * u);
				return beside(
					at,
					way,
					cos(a) * r + 0.5 * inward * u,
					0.08 + 2.1 * u * (1 - 0.9 * inward),
					sin(a) * r,
				);
			});
			streams.add(
				line,
				(u) => 0.1 * sin(PI * u) + 0.012,
				k % 2 ? hot : tint,
				0.75 * power,
				k / 5,
			);
		}
		for (let i = 0; i < 18; i++) {
			const f = fract(hash(i) + clock * 0.9),
				a = i * 2.4;
			clouds.add(
				beside(
					at,
					way,
					cos(a) * (1.1 + 0.7 * f),
					0.15 + 1.3 * f,
					sin(a) * (1.1 + 0.7 * f),
				),
				0.2 + 0.3 * f,
				tint,
				0.4 * sin(f * PI) * power,
				{ fire: 1, seed: hash(i + 3), spin: a },
			);
		}
	}

	/** A ball of light that flies apart, with a ring along the ground. `size` is its reach in metres. */
	function burst(
		at: Vector3,
		t: number,
		size: number,
		{ fire = 1, count = 34, ground = true } = {},
	) {
		const spread = 1 - (1 - t) ** 3;
		wave({
			at: v(at.x, ground ? 0.04 : at.y, at.z),
			size: size * 1.5,
			strength: 1 - step(t, 0.3, 1),
			age: t,
			color: tint,
		});
		for (let i = 0; i < count; i++) {
			const a = i * 2.4,
				lift = hash(i + 33) * 1.5 - 0.45,
				r = size * (0.3 + 0.7 * hash(i + 14)) * spread;
			clouds.add(
				v(
					at.x + r * cos(a),
					Math.max(0.1, at.y + r * lift + t * t * size * 0.4),
					at.z + r * sin(a),
				),
				size * (0.2 + 0.24 * hash(i + 2)) * (0.6 + spread),
				i % 3 ? tint : hot,
				0.6 * (1 - step(t, 0.12, 0.55 + 0.4 * hash(i))),
				{ fire, seed: hash(i + 71), spin: a },
			);
		}
		for (let k = 0; k < 14; k++) {
			const a = k * 2.4,
				rise = hash(k + 5) * 1.3,
				from = size * 0.25 * spread,
				to = size * (0.7 + 0.8 * hash(k + 9)) * spread;
			streams.add(
				[0, 0.33, 0.66, 1].map((u) => {
					const r = from + (to - from) * u;
					return v(
						at.x + r * cos(a),
						Math.max(0.05, at.y + r * rise - t * t * r * 0.8),
						at.z + r * sin(a),
					);
				}),
				(u) => 0.05 * (1 - u) + 0.008,
				k % 2 ? hot : tint,
				1 - step(t, 0.2, 0.8),
				k / 14,
			);
		}
	}
	return { gather, burst };
}
