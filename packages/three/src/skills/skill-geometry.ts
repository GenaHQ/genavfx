import { BufferAttribute, InstancedBufferGeometry } from "three";

/** One sheet of an effect. The shader decides from its four numbers what it becomes. */
export interface Part {
	/** Which branch of the shader draws it. */
	type: number;
	/** Number among its kind, and how many there are. */
	index: number;
	count: number;
	/** Pass over the same shapes: `outline` first, then bodies, then lights. A shape of one pass has 0. */
	layer: number;
	/** Cells along X and Y. A flat piece needs one. */
	columns: number;
	rows: number;
}
/** Detail levels, each with parts of its own. */
export type PartLevel = 0 | 1 | 2;

/** Layer of the outlines below other layers. They fade faster than the bodies over them, which stay clean that way. */
export const outline = -1;

/**
 * Ribbons with cells along X, for everything that bends. An outline gets one cell more than its body. Where the inner
 * edges of two opaque layers lie on each other, some graphics cards let the lower one shine through in single pixels.
 */
export function strips(
	type: number,
	count: number,
	columns: number,
	layers = 1,
	rows = 1,
): Part[] {
	const parts: Part[] = [];
	for (let layer = 0; layer < layers; layer++)
		for (let index = 0; index < count; index++)
			parts.push({
				type,
				index,
				count,
				layer: layers > 1 && !layer ? outline : layer,
				columns: layers > 1 && !layer && columns > 1 ? columns + 1 : columns,
				rows,
			});
	return parts;
}
/** Flat pieces. All pieces of a layer come before the next layer, so that their outlines grow together. */
export const pieces = (type: number, count: number, layers = 1): Part[] =>
	strips(type, count, 1, layers);

/** Where the triangles of a level lie in the index. */
export interface LevelRange {
	start: number;
	count: number;
}
/**
 * One geometry with the parts of every level behind each other, so that a change of quality only moves the draw range.
 * `corner` runs from -1 to 1 over a part, `part` holds its type, number, count and layer.
 */
export function levelGeometry(parts: (level: PartLevel) => readonly Part[]): {
	geometry: InstancedBufferGeometry;
	ranges: readonly LevelRange[];
} {
	const corners: number[] = [];
	const numbers: number[] = [];
	const triangles: number[] = [];
	const ranges: LevelRange[] = [];
	for (const level of [0, 1, 2] as const) {
		const start = triangles.length;
		for (const { type, index, count, layer, columns, rows } of parts(level)) {
			const first = corners.length / 2;
			for (let y = 0; y <= rows; y++)
				for (let x = 0; x <= columns; x++) {
					corners.push((x / columns) * 2 - 1, (y / rows) * 2 - 1);
					numbers.push(type, index, count, layer);
				}
			const row = columns + 1;
			for (let y = 0; y < rows; y++)
				for (let x = 0; x < columns; x++) {
					const a = first + y * row + x;
					// Neighbouring layers are cut along different diagonals for the same reason.
					if (layer === 1)
						triangles.push(a, a + 1, a + row + 1, a, a + row + 1, a + row);
					else triangles.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
				}
		}
		ranges.push({ start, count: triangles.length - start });
	}
	const geometry = new InstancedBufferGeometry();
	geometry.setAttribute(
		"corner",
		new BufferAttribute(new Float32Array(corners), 2),
	);
	geometry.setAttribute(
		"part",
		new BufferAttribute(new Float32Array(numbers), 4),
	);
	geometry.setIndex(triangles);
	geometry.instanceCount = 0;
	return { geometry, ranges };
}
