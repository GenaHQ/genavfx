import { CatmullRomCurve3, type Matrix4, Vector3 } from "three";

/** A smooth path measured by distance, so that a long body follows its head without stretching. */
export function course(points: readonly Vector3[], samples = 180) {
	const curve = new CatmullRomCurve3([...points], false, "centripetal");
	const line = Array.from({ length: samples + 1 }, (_, i) =>
		curve.getPoint(i / samples),
	);
	const reach = [0];
	for (let i = 1; i <= samples; i++)
		reach.push(reach[i - 1] + line[i].distanceTo(line[i - 1]));
	const length = reach[samples];
	/** Point at a distance from the start. Beyond either end it goes straight on. */
	function at(distance: number, out = new Vector3()) {
		if (distance <= 0)
			return out
				.subVectors(line[0], line[1])
				.normalize()
				.multiplyScalar(-distance)
				.add(line[0]);
		if (distance >= length)
			return out
				.subVectors(line[samples], line[samples - 1])
				.normalize()
				.multiplyScalar(distance - length)
				.add(line[samples]);
		let low = 0,
			high = samples;
		while (high - low > 1) {
			const mid = (low + high) >> 1;
			if (reach[mid] <= distance) low = mid;
			else high = mid;
		}
		return out.lerpVectors(
			line[low],
			line[high],
			(distance - reach[low]) / (reach[high] - reach[low] || 1),
		);
	}
	/** Distance at which the path passes closest to a point. */
	function nearest(point: Vector3) {
		let best = 0;
		for (let i = 1; i <= samples; i++)
			if (
				line[i].distanceToSquared(point) < line[best].distanceToSquared(point)
			)
				best = i;
		return reach[best];
	}
	/** Distance at which the path passes the given point of `points`. */
	const passes = (i: number) =>
		reach[Math.round((i / (points.length - 1)) * samples)];
	return { length, at, nearest, passes };
}
export type Course = ReturnType<typeof course>;

const [x, y, z] = [new Vector3(), new Vector3(), new Vector3()];
/**
 * Orient a chain of points. Each frame starts from the one before it and settles towards the sky, which
 * keeps the belly down without a flip where the chain runs straight up or down.
 */
export function frames(
	line: readonly Vector3[],
	out: readonly Matrix4[],
	scale: (i: number) => number,
) {
	const up = new Vector3(0, 1, 0);
	for (const [i, matrix] of out.entries()) {
		x.subVectors(
			line[Math.max(0, i - 1)],
			line[Math.min(line.length - 1, i + 1)],
		).normalize();
		up.addScaledVector(x, -up.dot(x));
		// How far the sky leans off the chain here.
		y.set(0, 1, 0).addScaledVector(x, -x.y);
		up.addScaledVector(y, 0.35 * y.length()).normalize();
		z.crossVectors(x, up);
		const s = scale(i);
		matrix
			.makeBasis(x, up, z)
			.scale(new Vector3(s, s, s))
			.setPosition(line[i]);
	}
}
