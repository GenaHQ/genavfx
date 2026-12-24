import { BufferAttribute, BufferGeometry } from "three";

/**
 * Join the shapes of rigid parts to one geometry. Every vertex keeps the number of its part. The shapes themselves
 * are only read.
 */
export function joinParts(parts: readonly BufferGeometry[]): BufferGeometry {
	const positions: number[] = [];
	const normals: number[] = [];
	const numbers: number[] = [];
	const index: number[] = [];
	for (const [part, source] of parts.entries()) {
		const position = source.getAttribute("position");
		if (!position) throw RangeError(`Part ${part} has no positions`);
		let shape = source;
		if (!source.getAttribute("normal")) {
			shape = source.clone();
			shape.computeVertexNormals();
		}
		const normal = shape.getAttribute("normal");
		const first = numbers.length;
		for (let i = 0; i < position.count; i++) {
			positions.push(position.getX(i), position.getY(i), position.getZ(i));
			normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
			numbers.push(part);
		}
		const count = source.index?.count ?? position.count;
		for (let i = 0; i < count; i++)
			index.push(first + (source.index?.getX(i) ?? i));
	}
	const joined = new BufferGeometry();
	joined.setAttribute(
		"position",
		new BufferAttribute(new Float32Array(positions), 3),
	);
	joined.setAttribute(
		"normal",
		new BufferAttribute(new Float32Array(normals), 3),
	);
	joined.setAttribute(
		"part",
		new BufferAttribute(new Float32Array(numbers), 1),
	);
	joined.setIndex(index);
	return joined;
}
