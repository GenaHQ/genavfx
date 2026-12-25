import { Matrix4, Vector3 } from "three";
import { cos, hash, PI, sin, step } from "../ultimate-palette";
import type { Figure } from "./figure";
import {
	bones,
	crown,
	leafJoints,
	leaves,
	stalkJoints,
	stalks,
} from "./nine-leaf-sword-body";
import type { LeafCurve } from "./nine-leaf-sword-light";
import type { Cast } from "./stage";

/** Points between two joints. The path is smoother than the bones that follow it. */
const between = 4;
const clamp = (u: number) => Math.max(0, Math.min(1, u));

/** When each leaf rings. The note runs from the outer leaves to the tallest one. */
const rings = leaves.map(
	({ side }) =>
		0.215 + 0.0145 * (2 * (4 - Math.abs(side)) + (side > 0 ? 1 : 0)),
);

/** Angle of the plant towards the enemy: it draws back, whips over and recovers. */
function bow(t: number, contested: boolean) {
	const back = step(t, 0.31, 0.4) * (1 - step(t, 0.405, 0.44));
	const whip = step(t, 0.405, 0.462);
	const rest = step(t, 0.52, 0.76);
	const second = contested ? 0 : 0.42 * step(t, 0.6, 0.672) * (1 - rest * 0.6);
	return -0.5 * back + 1.5 * whip * (1 - 0.72 * rest) + second;
}

/** Poses the plant from the phase alone and returns the line of every leaf. */
export function plantGrowth(body: Pick<Figure, "set">) {
	const matrix = new Matrix4(),
		rest = new Matrix4();
	const [tangent, normal, across, scale] = [
		new Vector3(),
		new Vector3(),
		new Vector3(),
		new Vector3(),
	];

	/** Follow a line of tangents and hang the joints of one leaf or stalk on it. */
	function chain(
		root: Vector3,
		{ x, length }: { x: number; length: number },
		joints: number,
		bone: (joint: number) => number,
		grown: number,
		direction: (u: number) => void,
		half: number,
	) {
		const parts = (joints - 1) * between;
		const p = root.clone();
		const points: Vector3[] = [],
			sides: Vector3[] = [];
		const thick = Math.min(1, grown * 1.6);
		for (let n = 0; n <= parts; n++) {
			const u = n / parts;
			direction(u);
			tangent.normalize();
			normal.addScaledVector(tangent, -normal.dot(tangent)).normalize();
			across.crossVectors(tangent, normal);
			points.push(p.clone());
			sides.push(
				across
					.clone()
					.multiplyScalar(half * thick * sin(PI * (0.12 + 0.86 * u))),
			);
			if (n % between === 0) {
				const joint = n / between;
				matrix
					.makeBasis(across, tangent, normal)
					.scale(scale.set(thick, Math.max(0.001, grown), thick))
					.setPosition(p)
					.multiply(
						rest.makeTranslation(-x, (-length * joint) / (joints - 1), 0),
					);
				body.set(bone(joint), matrix);
			}
			p.addScaledVector(tangent, (length * grown) / parts);
		}
		return { points, across: sides };
	}

	return ({ t, dir, contested }: Cast, root: Vector3): LeafCurve[] => {
		const lean = bow(t, contested);
		const open = step(t, 0.12, 0.33);
		const sprout = 0.25 + 0.75 * step(t, 0.01, 0.12);
		body.set(
			bones.base,
			matrix
				.makeScale(sprout, 0.5 + 0.5 * sprout, sprout)
				.setPosition(root)
				.multiply(rest.makeTranslation(-crown.x, -crown.y, -crown.z)),
		);
		for (const [i, stalk] of stalks.entries()) {
			const grown = step(t, 0.07 + 0.02 * i, 0.27 + 0.02 * i);
			const side = [-0.36, 0.52, 0.16][i];
			chain(
				root,
				stalk,
				stalkJoints,
				(k) => bones.stalk(i, k),
				grown,
				(u) => {
					const sway = 0.09 * sin(t * 19 + i * 2) * u;
					const a =
						side * (0.35 + 0.9 * u ** 2) * open +
						dir * 0.75 * lean * u ** 0.8 +
						sway;
					const d = [-0.3, -0.12, 0.34][i] * (0.3 + u);
					tangent.set(sin(a) * cos(d), cos(a) * cos(d), sin(d));
					normal.set(0, 0, 1);
				},
				0.02,
			);
		}
		return leaves.map((leaf, i) => {
			const { side } = leaf;
			const start = 0.028 + 0.013 * Math.abs(side) + 0.008 * (i % 2);
			const f = clamp((t - start) / 0.17);
			// A shoot overshoots a little, as a blade does that leaves its scabbard.
			const grown = f * (2 - f) + 0.09 * sin(PI * f) * f;
			const since = t - rings[i];
			const ring =
				since > 0 ? Math.exp(-since * 26) * step(since, 0, 0.006) : 0;
			const shake = 0.13 * ring * sin(since * 520);
			const even = i % 2 ? 1 : -1;
			const angle = PI * 2 * (i / 9);
			const foot = root
				.clone()
				.add(scale.set(0.055 * cos(angle), 0, 0.055 * sin(angle)));
			// Late in the whip the outer leaves still lag behind the inner ones.
			const lag =
				1 -
				0.07 * Math.abs(side) * step(t, 0.41, 0.44) * (1 - step(t, 0.47, 0.55));
			const curve = chain(
				foot,
				leaf,
				leafJoints,
				(k) => bones.leaf(i, k),
				grown,
				(u) => {
					const wind = 0.035 * sin(t * 21 + i * 1.7) * u;
					const a =
						open * side * (0.075 + 0.2 * u ** 1.5) +
						dir * lean * lag * u ** 0.75 +
						wind +
						shake * u;
					const d =
						open * even * (0.1 + 0.16 * u) - 0.07 + 0.5 * shake * (1 - u);
					tangent.set(sin(a) * cos(d), cos(a) * cos(d), sin(d));
					// The flat of the leaf faces the viewer, each at its own angle.
					const yaw =
						0.13 * side + even * (0.2 + 0.42 * u) * (0.4 + 0.6 * open);
					normal.set(sin(yaw), 0, cos(yaw));
				},
				leaf.half,
			);
			return { ...curve, ring: ring * (0.7 + 0.3 * hash(i)) };
		});
	};
}
