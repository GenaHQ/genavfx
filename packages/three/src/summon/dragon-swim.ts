import { Matrix4, Vector3 } from "three";
import { sin, step } from "../ultimate-palette";
import { type Course, frames } from "./course";
import type { Figure } from "./figure";
import {
	bones,
	legs,
	length,
	shin,
	spine,
	thigh,
} from "./imperial-dragon-body";

/** One frame of a dragon that follows its head along a path. */
export interface Swim {
	path: Course;
	/** Distance of the skull from the start of the path. */
	head: number;
	t: number;
	/** World size of one unit of the resting shape. The head is about that long. */
	size: number;
	/** How far the mouth opens, in radians. */
	gape: number;
	/** 1 while the front legs reach for the enemy. */
	strike: number;
	/** The body exists between these distances only, as if it left one gate and entered another. */
	from?: number;
	until?: number;
	/** Move a point of the back. `u` runs from the neck to the tail. */
	bend?: (u: number, p: Vector3) => void;
}
/** Size at which the waves of the body were tuned. */
const usual = 0.74;

/** Swims a figure made of `dragonShape`. */
export function dragonSwim(body: Pick<Figure, "set">) {
	const line = Array.from({ length: spine }, () => new Vector3());
	const nodes = line.map(() => new Matrix4());
	const skin = new Matrix4(),
		part = new Matrix4(),
		turn = new Matrix4(),
		skull = new Matrix4();
	const ahead = new Vector3();

	/** Turn the current skin about a joint of the resting shape. */
	function hinge(x: number, y: number, z: number, pitch: number, roll = 0) {
		skin
			.multiply(part.makeTranslation(x, y, z))
			.multiply(turn.makeRotationX(roll))
			.multiply(turn.makeRotationZ(pitch))
			.multiply(part.makeTranslation(-x, -y, -z));
	}
	function trunk(swim: Swim) {
		const { path, head, t, size, bend } = swim;
		const { from = 0, until = Number.POSITIVE_INFINITY } = swim;
		const k = size / usual;
		/** The body grows out of the first gate and shrinks into the second. */
		const present = (d: number) =>
			step(d - from, -1.4, 0.1) * (1 - step(d - until, -0.15, 0.55));
		for (const [i, p] of line.entries()) {
			const u = i / (spine - 1);
			const d = head - u * length * size;
			path.at(d, p);
			path
				.at(d + 0.2, ahead)
				.sub(p)
				.normalize();
			const loose = step(u, 0.04, 0.3) * step(d, 0, 1.5) * k;
			const wave = 0.2 * loose * sin((d * 1.75) / k - t * 21);
			p.x -= ahead.z * wave;
			p.z += ahead.x * wave;
			p.y += 0.12 * loose * sin((d * 1.2) / k - t * 17 + 1);
			bend?.(u, p);
		}
		frames(
			line,
			nodes,
			(i) => size * present(head - (i / (spine - 1)) * length * size),
		);
		for (const [i, node] of nodes.entries())
			body.set(
				i,
				skin.multiplyMatrices(
					node,
					part.makeTranslation((length * i) / (spine - 1), 0, 0),
				),
			);
		return size * present(head);
	}
	function face({ path, head, t, gape }: Swim, size: number) {
		// The head leads the first joint and looks where the path goes next.
		path.at(head + 0.7, ahead);
		frames([ahead, line[0], line[1]], [turn, skull], () => size);
		skull.setPosition(line[0]).multiply(turn.makeRotationZ(0.08 * sin(t * 26)));
		body.set(bones.head, skull);
		skin.copy(skull);
		hinge(-0.05, -0.08, 0, -gape);
		body.set(bones.jaw, skin);
	}
	function paddle({ t, strike }: Swim) {
		for (const [i, { at, side }] of legs.entries()) {
			const joint = Math.round(at * (spine - 1));
			const front = i < 2;
			const x = -length * at,
				z = side * 0.2;
			skin
				.copy(nodes[joint])
				.multiply(part.makeTranslation((length * joint) / (spine - 1), 0, 0));
			const swing =
				-0.75 + 0.42 * sin(t * 19 + i * 2.4) + (front ? 1.95 * strike : 0);
			hinge(x, -0.1, z, swing, -side * (0.42 - 0.2 * strike));
			body.set(bones.leg(i), skin);
			const knee = (front ? 0.95 : -0.6) + 0.35 * sin(t * 19 + i * 2.4 + 1.1);
			hinge(x, -0.1 - thigh, z, knee - 0.5 * strike);
			body.set(bones.leg(i) + 1, skin);
			hinge(x, -0.1 - thigh - shin, z, -0.75 + 1.15 * strike);
			body.set(bones.leg(i) + 2, skin);
		}
	}
	return {
		/** Joints along the back and their frames, after `pose`. */
		line,
		nodes,
		pose(swim: Swim) {
			face(swim, trunk(swim));
			paddle(swim);
		},
	};
}
export type DragonSwim = ReturnType<typeof dragonSwim>;
