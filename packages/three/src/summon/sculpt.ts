import {
	BufferAttribute,
	BufferGeometry,
	Color,
	Matrix4,
	Vector3,
} from "three";
import { cavities } from "./cavity-bake";
import type { Flank, MuscleMesh } from "./muscle-field";
import {
	type Binding,
	type Brush,
	lock,
	type Ring,
	read,
	sampleRings,
} from "./sculpt-brush";

/** Look of one vertex of a body of muscles. */
export interface Hide {
	color: Color;
	pattern: number;
	/** 0 along the back, 1 along the belly. */
	side: number;
	glow?: number;
	gloss?: number;
	/** Length of the fur. */
	fur: number;
}

export interface LimbOptions {
	/** Rings along the limb and sides around it. */
	rows?: number;
	sides?: number;
	/** Fraction of the length that rounds off at each end. 0 leaves an end open. */
	caps?: readonly [number, number];
	/** Direction that counts as up in every cross-section. */
	up?: Vector3;
	/** Scale of the radius by position and angle. The angle starts at the bottom. */
	profile?: (u: number, angle: number) => number;
	/** Shift of the surface along the cross-section's up axis, in model units. */
	lift?: (u: number, angle: number) => number;
	/** Part of the way round to cover, in turns from the bottom. The whole tube by default. */
	arc?: readonly [number, number];
}

export interface LeafOptions {
	base: Vector3;
	/** Points from the root to the tip. */
	along: Vector3;
	/** Faces away from the flat side. */
	face: Vector3;
	length: number;
	width: number;
	/** Curve towards the face and sideways at the tip, as fractions of the length. */
	bend?: number;
	curl?: number;
	/** Depth of the fold along the midrib, as a fraction of the width. */
	fold?: number;
	/** Half-width along the leaf, 0 to 1. */
	outline?: (u: number) => number;
	rows?: number;
	columns?: number;
}

/** A vertex attribute that grows with the sculpture. */
class Field {
	array: Float32Array;
	length = 0;
	constructor(readonly size: number) {
		this.array = new Float32Array(size * 16384);
	}
	/** Make room for more vertices and return the first free place. */
	reserve(vertices: number) {
		const start = this.length;
		this.length += vertices * this.size;
		if (this.length > this.array.length) {
			const wider = new Float32Array(
				Math.max(this.length, this.array.length * 2),
			);
			wider.set(this.array);
			this.array = wider;
		}
		return start;
	}
}

/** Collects every part of a figure in one indexed geometry. */
export class Sculpt {
	private readonly fields = {
		position: new Field(3),
		normal: new Field(3),
		paint: new Field(3),
		uv: new Field(2),
		surface: new Field(4),
		bone: new Field(4),
	};
	private readonly pelts: number[] = [];
	private readonly index: number[] = [];
	private place: (p: Vector3) => void = () => {};
	private mirrored = false;
	private bone: Binding = 0;

	/** Run `build` with every point moved by `matrix`. Placements nest. */
	placed(matrix: Matrix4, build: () => void): this {
		const before = this.place,
			mirrored = this.mirrored;
		this.place = (p) => before(p.applyMatrix4(matrix));
		if (matrix.determinant() < 0) this.mirrored = !mirrored;
		build();
		this.place = before;
		this.mirrored = mirrored;
		return this;
	}

	/** Run `build` with every point bent by `bend`, inside the current placement. */
	warped(bend: (p: Vector3) => void, build: () => void): this {
		const before = this.place;
		this.place = (p) => {
			bend(p);
			before(p);
		};
		build();
		this.place = before;
		return this;
	}

	/** Run `build` with a default bone for patches that do not name one. */
	bound(bone: Binding, build: () => void): this {
		const before = this.bone;
		this.bone = bone;
		build();
		this.bone = before;
		return this;
	}

	/** Add a grid of points. A closed grid joins its first and last columns smoothly. */
	patch(
		rows: number,
		columns: number,
		point: (u: number, v: number, out: Vector3) => void,
		brush: Brush,
		closed = false,
	): this {
		const first = this.size;
		const wide = columns + 1;
		const count = (rows + 1) * wide;
		const { position, normal, paint, uv, surface, bone } = this.fields;
		let p3 = position.reserve(count);
		normal.reserve(count);
		paint.reserve(count);
		let p2 = uv.reserve(count),
			p4 = surface.reserve(count);
		bone.reserve(count);
		const p = new Vector3();
		const color = new Color();
		// Converting a colour is slow, so a plain one is converted once.
		const plain = typeof brush.color !== "function";
		if (typeof brush.color !== "function") color.set(brush.color);
		const [across, around] = brush.cells ?? [1, 1];
		const { pattern = 0, gloss = 0.35, seed = 0, glow = 0, sway = 0 } = brush;
		for (let i = 0; i <= rows; i++)
			for (let j = 0; j <= columns; j++, p3 += 3, p2 += 2, p4 += 4) {
				const u = i / rows,
					v = j / columns;
				point(u, v, p);
				this.place(p);
				position.array[p3] = p.x;
				position.array[p3 + 1] = p.y;
				position.array[p3 + 2] = p.z;
				if (!plain) color.set(read(brush.color, u, v));
				paint.array[p3] = color.r;
				paint.array[p3 + 1] = color.g;
				paint.array[p3 + 2] = color.b;
				uv.array[p2] = u * across;
				uv.array[p2 + 1] = v * around;
				surface.array[p4] = pattern;
				surface.array[p4 + 1] = read(glow, u, v);
				surface.array[p4 + 2] = gloss;
				surface.array[p4 + 3] = read(sway, u, v);
				const joint: Binding = read(brush.bone ?? this.bone, u, v);
				const single = typeof joint === "number";
				bone.array[p4] = single ? joint : joint[0];
				bone.array[p4 + 1] = single ? joint : joint[1];
				bone.array[p4 + 2] = single ? 0 : joint[2];
				bone.array[p4 + 3] = seed;
			}
		const { mirrored } = this;
		const at = position.array,
			normals = normal.array;
		const add = (a: number, b: number, c: number) => {
			const [i, j, k] = [3 * a, 3 * b, 3 * c];
			const ax = at[j] - at[i],
				ay = at[j + 1] - at[i + 1],
				az = at[j + 2] - at[i + 2],
				bx = at[k] - at[i],
				by = at[k + 1] - at[i + 1],
				bz = at[k + 2] - at[i + 2];
			const x = ay * bz - az * by,
				y = az * bx - ax * bz,
				z = ax * by - ay * bx;
			// Collapsed rows at a tip have no area and no direction.
			if (x * x + y * y + z * z < 1e-16) return;
			this.index.push(a, b, c);
			for (let n = i, turn = 0; turn < 3; n = turn === 0 ? j : k, turn++) {
				normals[n] += x;
				normals[n + 1] += y;
				normals[n + 2] += z;
			}
		};
		for (let i = 0; i < rows; i++)
			for (let j = 0; j < columns; j++) {
				const a = first + i * wide + j;
				const [b, c, d] = [a + 1, a + wide, a + wide + 1];
				if (mirrored) {
					add(a, b, c);
					add(b, d, c);
				} else {
					add(a, c, b);
					add(b, c, d);
				}
			}
		for (let i = 0; i <= rows; i++) {
			const start = 3 * (first + i * wide),
				end = start + 3 * columns;
			if (closed)
				for (let k = 0; k < 3; k++)
					normals[start + k] = normals[end + k] =
						normals[start + k] + normals[end + k];
			for (let k = start; k <= end; k += 3) {
				const long = Math.hypot(normals[k], normals[k + 1], normals[k + 2]);
				if (long < 1e-10) normals[k + 1] = 1;
				else for (let n = 0; n < 3; n++) normals[k + n] /= long;
			}
		}
		return this;
	}

	/** Skin a tube over cross-sections. `v` starts at the bottom of each section. */
	limb(rings: readonly Ring[], brush: Brush, options: LimbOptions = {}): this {
		const {
			rows = 16,
			sides = 12,
			caps = [0.08, 0.08],
			up = new Vector3(0, 1, 0),
			profile,
			lift,
			arc = [0, 1],
		} = options;
		const at = new Vector3(),
			tangent = new Vector3(),
			top = new Vector3(),
			side = new Vector3();
		let current = -1;
		let radii = [0, 0];
		const [head, tail] = caps;
		// Crowd rings towards rounded ends.
		const warp = (u: number) =>
			head || tail ? 0.45 * u + 0.55 * (0.5 - 0.5 * Math.cos(Math.PI * u)) : u;
		const round = (u: number) => {
			const a = head ? Math.min(1, u / head) : 1;
			const b = tail ? Math.min(1, (1 - u) / tail) : 1;
			return Math.sqrt(1 - (1 - a) ** 2) * Math.sqrt(1 - (1 - b) ** 2);
		};
		return this.patch(
			rows,
			sides,
			(row, v, out) => {
				const u = warp(row);
				if (u !== current) {
					current = u;
					const [x, y, z, height, width] = sampleRings(rings, u);
					const a = sampleRings(rings, Math.max(0, u - 0.004));
					const b = sampleRings(rings, Math.min(1, u + 0.004));
					at.set(x, y, z);
					tangent.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
					top.copy(up).addScaledVector(tangent, -up.dot(tangent));
					if (top.lengthSq() < 1e-4)
						top.set(1, 0, 0).addScaledVector(tangent, -tangent.x);
					top.normalize();
					side.crossVectors(tangent, top);
					radii = [height * round(u), width * round(u)];
				}
				const angle = (arc[0] + (arc[1] - arc[0]) * v) * Math.PI * 2;
				const swell = profile?.(u, angle) ?? 1;
				out
					.copy(at)
					.addScaledVector(
						top,
						-Math.cos(angle) * radii[0] * swell + (lift?.(u, angle) ?? 0),
					)
					.addScaledVector(side, Math.sin(angle) * radii[1] * swell);
			},
			brush,
			arc[1] - arc[0] === 1,
		);
	}

	/** Add an ellipsoid. `shape` scales the radius by a unit direction. */
	blob(
		center: Vector3,
		radii: Vector3,
		brush: Brush,
		rows = 10,
		sides = 14,
		shape?: (direction: Vector3) => number,
	): this {
		const d = new Vector3();
		return this.patch(
			rows,
			sides,
			(u, v, out) => {
				const polar = u * Math.PI,
					angle = v * Math.PI * 2;
				d.set(
					-Math.sin(polar) * Math.cos(angle),
					Math.cos(polar),
					Math.sin(polar) * Math.sin(angle),
				);
				out
					.copy(d)
					.multiplyScalar(shape?.(d) ?? 1)
					.multiply(radii)
					.add(center);
			},
			brush,
			true,
		);
	}

	/** Add a curved blade: a lock of mane, a fin, a petal or a feather. */
	leaf(options: LeafOptions, brush: Brush): this {
		const {
			base,
			length,
			width,
			bend = 0,
			curl = 0,
			fold = 0.25,
			outline = lock,
			rows = 7,
			columns = 2,
		} = options;
		const along = options.along.clone().normalize();
		const side = new Vector3().crossVectors(options.face, along).normalize();
		const face = new Vector3().crossVectors(along, side);
		return this.patch(
			rows,
			columns,
			(u, v, out) => {
				const across = 2 * v - 1;
				const half = width * outline(u);
				out
					.copy(base)
					.addScaledVector(along, length * u)
					.addScaledVector(face, length * bend * u * u)
					.addScaledVector(side, length * curl * u * u + half * across)
					.addScaledVector(face, -half * fold * Math.abs(across));
			},
			brush,
		);
	}

	/** Add a body of blended muscles. `look` paints one vertex of it. */
	cover({ flanks, faces }: MuscleMesh, look: (flank: Flank) => Hide): this {
		const first = this.size;
		const { position, normal, paint, uv, surface, bone } = this.fields;
		const from = (field: Field) => field.reserve(flanks.length);
		const [p, n, c] = [from(position), from(normal), from(paint)];
		const [g, s, b] = [from(uv), from(surface), from(bone)];
		// Parts without fur came before.
		while (this.pelts.length < 3 * first) this.pelts.push(0);
		for (const [i, flank] of flanks.entries()) {
			const { color, pattern, side, glow = 0, gloss = 0.2, fur } = look(flank);
			flank.position.toArray(position.array, p + 3 * i);
			flank.normal.toArray(normal.array, n + 3 * i);
			color.toArray(paint.array, c + 3 * i);
			uv.array.set([flank.lane, side], g + 2 * i);
			surface.array.set([pattern, glow, gloss, 0], s + 4 * i);
			const joint = flank.bone;
			bone.array.set(
				typeof joint === "number" ? [joint, joint, 0, 0.5] : [...joint, 0.5],
				b + 4 * i,
			);
			const { x, y, z } = flank.comb;
			this.pelts.push(x * fur, y * fur, z * fur);
		}
		for (const i of faces) this.index.push(first + i);
		return this;
	}

	/** Number of vertices so far. */
	get size(): number {
		return this.fields.position.length / 3;
	}

	build(): BufferGeometry {
		const geometry = new BufferGeometry();
		for (const [name, { array, length, size }] of Object.entries(this.fields))
			geometry.setAttribute(
				name,
				new BufferAttribute(array.slice(0, length), size),
			);
		geometry.setIndex(this.index);
		const { position, normal } = geometry.attributes;
		geometry.setAttribute(
			"cavity",
			new BufferAttribute(
				cavities(
					position.array as Float32Array,
					normal.array as Float32Array,
					this.index,
				),
				2,
			),
		);
		if (this.pelts.length) {
			const pelt = new Float32Array(3 * this.size);
			pelt.set(this.pelts);
			geometry.setAttribute("pelt", new BufferAttribute(pelt, 3));
		}
		return geometry;
	}
}

/** Matrix of a part at `position`, turned so that +X follows `forward`. */
export function aim(
	position: Vector3,
	forward: Vector3,
	up: Vector3,
	scale = 1,
): Matrix4 {
	const x = forward.clone().normalize();
	const z = new Vector3().crossVectors(x, up).normalize();
	const y = new Vector3().crossVectors(z, x);
	return new Matrix4()
		.makeBasis(x, y, z)
		.scale(new Vector3(scale, scale, scale))
		.setPosition(position);
}

/** Mirror of a part across the middle plane of a figure. */
export const mirror = new Matrix4().makeScale(1, 1, -1);

/** Build both halves of a symmetric part. `side` is 1 at +Z and -1 at -Z. */
export function pair(sculpt: Sculpt, build: (side: 1 | -1) => void) {
	build(1);
	sculpt.placed(mirror, () => build(-1));
}
