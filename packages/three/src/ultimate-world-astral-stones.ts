import * as T from "three";
import type { Masonry } from "./duel-set-geometry";

const { sin, cos, PI, abs, min, max, sqrt } = Math;

/** Smooth noise from a few waves, from about -1 to 1. */
const waves = (x: number, y: number, z: number) =>
	(sin(x * 1.7 + 2.1 * sin(y * 1.3)) * cos(z * 1.9 + 1.4 * sin(x * 0.9)) +
		0.5 * sin(y * 3.1 + 1.7 * cos(z * 2.7)) * cos(x * 3.7) +
		0.25 * sin(x * 7.3 + y * 5.1) * cos(z * 6.7 - y * 2.3)) *
	0.7;

/** Colour each vertex: dark in the hollows, moss where water stays. */
function aged(
	shape: T.BufferGeometry,
	tone: (x: number, y: number, z: number) => [number, number],
) {
	const p = shape.getAttribute("position");
	const tones = new Float32Array(p.count * 3);
	const c = new T.Color(),
		moss = new T.Color(0.42, 0.98, 0.72);
	for (let i = 0; i < p.count; i++) {
		const [light, green] = tone(p.getX(i), p.getY(i), p.getZ(i));
		c.setScalar(max(0.2, light)).lerp(moss, min(0.75, max(0, green)));
		c.toArray(tones, 3 * i);
	}
	shape.setAttribute("color", new T.BufferAttribute(tones, 3));
	return shape;
}

/**
 * A block with chipped edges and an uneven face.
 * @param ruin How far the top has crumbled, from 0 to 1.
 * @param narrow Width of the top as a part of the foot.
 */
export function hewn(
	w: number,
	h: number,
	d: number,
	seed: number,
	ruin = 0.12,
	narrow = 1,
) {
	const cells = (n: number) => max(2, min(22, Math.round(n / 0.3)));
	const block = new T.BoxGeometry(w, h, d, cells(w), cells(h), cells(d));
	const p = block.getAttribute("position");
	for (let i = 0; i < p.count; i++) {
		let [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
		const [u, v, q] = [(2 * x) / w, (2 * y) / h, (2 * z) / d].map(abs);
		// Edges and corners lose the most.
		const [low, mid] = [u, v, q].sort((a, b) => a - b);
		const chip = waves(x * 2.3 + seed, y * 2.3 - seed, z * 2.3 + seed * 2);
		const loss =
			0.05 * max(0, mid - 0.82) * 5.5 * (1 + 1.6 * max(0, chip)) +
			0.05 * max(0, low - 0.8) * 5;
		const scale = 1 - loss / max(0.4, min(w, h, d));
		const lean = 1 + (narrow - 1) * (y / h + 0.5);
		x *= scale * lean;
		z *= scale * lean;
		y *= scale;
		const top = max(0, y / h);
		y -=
			ruin *
			top *
			min(h, 2.6) *
			(0.55 + 0.75 * waves(x * 1.4 + seed * 3, seed, z * 1.4));
		x += 0.028 * waves(y * 3 + seed, z * 3, x * 2);
		z += 0.028 * waves(x * 3, y * 3 - seed, z * 2);
		p.setXYZ(i, x, y, z);
	}
	return aged(block, (x, y, z) => {
		const n = waves(x * 1.9 + seed, y * 1.4, z * 1.9);
		return [
			0.86 + 0.3 * n,
			0.8 * max(0, waves(x * 2.7, y * 0.9 + seed, z * 2.7)) +
				0.4 * max(0, -y / h),
		];
	});
}

/** A small broken stone. */
export function crumbled(size: number, seed: number) {
	const rock = new T.IcosahedronGeometry(size, 1);
	const p = rock.getAttribute("position");
	for (let i = 0; i < p.count; i++) {
		const [x, y, z] = [p.getX(i) / size, p.getY(i) / size, p.getZ(i) / size];
		const k = size * (1 + 0.42 * waves(x * 1.3 + seed, y * 1.3, z * 1.3));
		p.setXYZ(i, x * k, y * k * 0.72, z * k);
	}
	return aged(rock, (x, y) => [0.85 + (0.3 * y) / size, 0.1 * sin(x + seed)]);
}

/** Hooked bronze lip of a lamp. */
export function bracket(size: number) {
	return new T.TubeGeometry(
		new T.CatmullRomCurve3(
			[
				[0, 0],
				[0.35, 0.3],
				[0.3, 0.85],
				[0.62, 1.05],
				[0.75, 0.8],
			].map(([x, y]) => new T.Vector3(x * size, y * size, 0)),
		),
		12,
		size * 0.1,
		5,
	);
}

/** Add a piece on a circle round the middle, with its front turned inward. */
export function facing(
	to: Masonry,
	shape: T.BufferGeometry,
	tint: number,
	angle: number,
	radius: number,
	y: number,
	brightness = 1,
) {
	const [c, s] = [cos(angle), sin(angle)];
	to.add(
		shape.rotateY(Math.atan2(-c, -s)),
		tint,
		radius * c,
		y,
		radius * s,
		brightness,
	);
}

/** A column of signs made of short strokes, cut into the face of a stone. */
export function runes(count: number, seed: number) {
	const strokes: T.BufferGeometry[] = [];
	const chance = (n: number) => {
		const v = sin(n * 12.9898 + seed * 78.233) * 43758.5453;
		return v - Math.floor(v);
	};
	const line = (x: number, y: number, w: number, h: number, turn = 0) => {
		strokes.push(
			new T.BoxGeometry(w, h, 0.05).rotateZ(turn).translate(x, y, 0),
		);
	};
	for (let k = 0; k < count; k++) {
		const y = (k - (count - 1) / 2) * 0.98;
		const pick = (n: number) => chance(k * 17 + n);
		// A stem, two or three bars, and a slanted stroke or a small ring.
		line((pick(1) - 0.5) * 0.36, y, 0.055, 0.62);
		for (let j = -1; j <= 1; j++)
			if (pick(3 + j) > 0.28)
				line(
					(pick(9 + j) - 0.5) * 0.16,
					y + j * 0.23,
					0.3 + 0.2 * pick(6),
					0.05,
				);
		if (pick(12) > 0.5)
			line(0.17, y - 0.08, 0.05, 0.42, 0.7 * Math.sign(pick(13) - 0.5));
		else
			strokes.push(
				new T.TorusGeometry(0.1, 0.024, 4, 14).translate(-0.17, y + 0.1, 0),
			);
	}
	// Join them by hand: the pieces share one layout.
	const merged = new T.BufferGeometry();
	const positions: number[] = [],
		index: number[] = [];
	for (const s of strokes) {
		const base = positions.length / 3;
		positions.push(...s.getAttribute("position").array);
		for (const i of s.index?.array ?? []) index.push(base + i);
		s.dispose();
	}
	merged.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
	merged.setIndex(index);
	return merged;
}

/** An island with a flat top, broken columns, a bent tree and crystals below. */
export function floatingRuin(
	stone: Masonry,
	glow: Masonry,
	x: number,
	y: number,
	z: number,
	size: number,
	seed: number,
) {
	const rock = new T.CylinderGeometry(1, 0.04, 1, 24, 16);
	const p = rock.getAttribute("position");
	for (let i = 0; i < p.count; i++) {
		const [X, Y, Z] = [p.getX(i), p.getY(i) - 0.5, p.getZ(i)];
		const a = Math.atan2(Z, X),
			flat = sqrt(X * X + Z * Z);
		const rough = waves(cos(a) * 2 + seed, Y * 4, sin(a) * 2 - seed);
		// Hanging spurs of rock taper to several points.
		const wide = flat * (1 + 0.3 * rough + 0.13 * sin(a * 7 + seed));
		const drop = Y * (1.5 + 0.55 * sin(a * 3 + seed) + 0.3 * rough);
		p.setXYZ(
			i,
			size * wide * cos(a),
			size * (drop + (Y > -0.02 ? 0.05 * rough * flat : 0)),
			size * wide * sin(a),
		);
	}
	stone.add(
		aged(rock, (X, Y, Z) => [
			0.75 + 0.45 * waves(X * 2, (Y / size) * 5, Z * 2) + (0.2 * Y) / size,
			1.1 + (5 * Y) / size,
		]),
		0x77748c,
		x,
		y,
		z,
	);
	const count = 2 + (seed % 3);
	for (let i = 0; i < count; i++) {
		const a = i * 2.4 + seed,
			r = 0.52 * size,
			h = size * (0.35 + 0.75 * abs(sin(seed * 3 + i * 5)));
		const [X, Z] = [x + r * cos(a), z + r * sin(a)];
		stone.add(
			hewn(0.36 * size, 0.12 * size, 0.36 * size, i + seed),
			0xb9b2b4,
			X,
			y + 0.05 * size,
			Z,
		);
		stone.column(0xb9b2b4, X, y + h / 2, Z, 0.12 * size, h, 0.1 * size);
		if (i % 2 === 0)
			stone.add(
				hewn(0.33 * size, 0.1 * size, 0.33 * size, i + seed),
				0xb9b2b4,
				X,
				y + h,
				Z,
			);
	}
	// A bent tree with flat crowns.
	const side = seed % 2 ? 1 : -1;
	const trunk = [
		[0, 0],
		[0.12, 0.35],
		[0.02, 0.62],
		[0.24, 0.95],
	].map(([u, v]) => new T.Vector3(side * u * size, v * size, 0));
	stone.add(
		new T.TubeGeometry(new T.CatmullRomCurve3(trunk), 10, 0.045 * size, 6),
		0x4a3a4e,
		x,
		y,
		z,
	);
	for (let k = 0; k < 6; k++)
		stone.add(
			new T.IcosahedronGeometry(size * (0.27 - 0.022 * k), 1).scale(
				1.3,
				0.42,
				1.1,
			),
			k % 2 ? 0x2f7f86 : 0x3d9a92,
			x + size * (side * 0.2 + 0.24 * cos(k * 2.4)),
			y + size * (0.82 + 0.07 * k),
			z + 0.22 * size * sin(k * 2.4),
			0.75 + 0.08 * k,
		);
	for (let k = 0; k < 5; k++) {
		const a = k * 1.9 + seed;
		glow.add(
			new T.OctahedronGeometry(0.09 * size)
				.scale(0.7, 2.1, 0.7)
				.rotateZ(0.5 * cos(a)),
			k % 2 ? 0x6fd0ff : 0xa58bff,
			x + 0.55 * size * cos(a),
			y - size * (0.45 + 0.16 * k),
			z + 0.55 * size * sin(a),
			0.75,
		);
	}
	// Moonlit rim round the top.
	stone.add(
		new T.TorusGeometry(size * 0.93, 0.05 * size, 5, 26)
			.rotateX(PI / 2)
			.scale(1, 0.6, 1),
		0x5f9a90,
		x,
		y - 0.01 * size,
		z,
	);
}
