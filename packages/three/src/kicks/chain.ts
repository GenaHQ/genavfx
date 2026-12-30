import { Matrix4, Vector3 } from "three";
import { course } from "../summon/course";
import type { Figure } from "../summon/figure";
import type { Binding } from "../summon/sculpt-brush";

const x = new Vector3(),
	y = new Vector3(),
	z = new Vector3(),
	up = new Vector3();
const frame = new Matrix4(),
	back = new Matrix4();

/**
 * A long body on `count` bones. It is sculpted straight, with its head at x = 0 and its tail at x = -`length`,
 * and laid along any line afterwards. `first` is its first bone when several chains share a figure.
 */
export function chain(count: number, length: number, first = 0) {
	const gap = length / (count - 1);
	return {
		count,
		gap,
		length,
		/** Bones of a point of the resting shape. */
		bind(along: number): Binding {
			const u = Math.max(0, Math.min(count - 1.0001, -along / gap)),
				i = Math.floor(u);
			return [first + i, first + i + 1, u - i];
		},
		/** Lay it along `line`, one point for each bone from the head on. The back turns towards `sky`. */
		lay(
			target: Pick<Figure, "set">,
			line: readonly Vector3[],
			thick: (i: number) => number,
			sky?: (i: number) => Vector3,
		) {
			up.set(0, 1, 0);
			for (let i = 0; i < count; i++) {
				x.subVectors(
					line[Math.max(0, i - 1)],
					line[Math.min(count - 1, i + 1)],
				).normalize();
				if (sky) up.copy(sky(i));
				else {
					// Each frame starts from the one before it and settles towards the sky, so nothing flips.
					y.set(0, 1, 0).addScaledVector(x, -x.y);
					up.addScaledVector(y, 0.4 * y.length());
				}
				up.addScaledVector(x, -up.dot(x));
				if (up.lengthSq() < 1e-6)
					up.set(0.01, 1, 0.01).addScaledVector(x, -x.y);
				up.normalize();
				z.crossVectors(x, up);
				const s = thick(i);
				frame
					.makeBasis(x, up, z)
					.scale(new Vector3(s, s, s))
					.setPosition(line[i]);
				target.set(
					first + i,
					frame.multiply(back.makeTranslation(i * gap, 0, 0)),
				);
			}
		},
	};
}
export type Chain = ReturnType<typeof chain>;

/** Points behind the head of a body that follows `path` and has come to `s`. They lie `gap` metres apart. */
export function follow(
	path: (s: number) => Vector3,
	s: number,
	count: number,
	gap: number,
) {
	const samples = 26,
		way = course(
			Array.from({ length: samples }, (_, i) => path(i / (samples - 1))),
			130,
		);
	const head = way.nearest(path(s));
	return Array.from({ length: count }, (_, i) => way.at(head - i * gap));
}
