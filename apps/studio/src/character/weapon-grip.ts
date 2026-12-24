// Where a hand holds a prop and where the prop ends. No engine imports: boxes and
// points are plain triples, so the same rules can place a weapon in any renderer.

export type Triple = [number, number, number];

/** How far along its longest side a weapon is held at first: near the low end. */
export const restFraction = -0.8;

/**
 * Starting grip for a box with the given half extents, as a fraction of each half
 * extent. Most weapon models stand with the handle at the low end of their
 * longest side. The first axis wins when sides are equal.
 */
export function restGrip(half: Triple): Triple {
	const grip: Triple = [0, 0, 0];
	grip[half.indexOf(Math.max(...half))] = restFraction;
	return grip;
}

/**
 * Where a box centred on the origin, with the given half extents, ends for a hand
 * at `point`: the centre of the face opposite the hand, on the axis along which
 * the hand lies farthest from the middle. Held at the hilt, that is the end of the
 * blade. Held at the exact middle, it is the positive end of the longest side.
 */
export function farEnd(half: Triple, point: Triple): Triple {
	let axis = half.indexOf(Math.max(...half));
	let offset = 0;
	point.forEach((value, index) => {
		if (Math.abs(value) > Math.abs(offset)) {
			axis = index;
			offset = value;
		}
	});
	const end: Triple = [0, 0, 0];
	end[axis] = offset > 0 ? -half[axis] : half[axis];
	return end;
}
