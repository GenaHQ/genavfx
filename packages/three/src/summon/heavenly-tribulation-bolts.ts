import { Vector3 } from "three";
import { cos, hash, PI, sin } from "../ultimate-palette";
import type { SummonStage } from "./stage";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);

/** Colours of the nine kinds of thunder. */
export const nine = [
	0xff4a4a, 0xff8f2e, 0xffdc3a, 0x74ff5e, 0x2ff0cc, 0x3fb2ff, 0x5d6cff,
	0xb55eff, 0xff5fd2,
] as const;
export const violet = 0x8f7bff,
	blue = 0x4f8cff,
	white = 0xeaf0ff;

export interface Bolt {
	width: number;
	color: number;
	strength: number;
	seed: number;
	/** How often the bolt halves its stretches: 4 gives 17 points. */
	detail?: number;
	/** Generations of side branches. */
	forks?: number;
	/** Largest step aside as a share of the length. */
	jag?: number;
	/** Keep the far end as bright as the middle, because it strikes something. */
	strikes?: boolean;
}

/** Lightning that forks from thick to thin. A bolt keeps its shape for a few frames, then jumps. */
export function lightning({ streams }: SummonStage) {
	const [along, across, over] = [v(0, 0), v(0, 0), v(0, 0)];
	/** Halve every stretch again and again, and push each middle aside by less and less. */
	function path(
		from: Vector3,
		to: Vector3,
		seed: number,
		detail: number,
		jag: number,
	) {
		along.subVectors(to, from);
		const long = along.length();
		across.set(along.y, along.z, -along.x).cross(along).normalize();
		over.crossVectors(along, across).normalize();
		const [side, up] = [across.clone(), over.clone()];
		let line = [from.clone(), to.clone()];
		for (let level = 0; level < detail; level++) {
			const push = long * jag * 0.52 ** level;
			const next = [line[0]];
			for (let i = 1; i < line.length; i++) {
				const n = seed * 7.13 + level * 31 + i * 3.7;
				next.push(
					line[i - 1]
						.clone()
						.lerp(line[i], 0.5 + 0.18 * (hash(n + 5) - 0.5))
						.addScaledVector(side, push * (2 * hash(n) - 1))
						.addScaledVector(up, push * (2 * hash(n + 2) - 1)),
					line[i],
				);
			}
			line = next;
		}
		return line;
	}
	function bolt(from: Vector3, to: Vector3, look: Bolt) {
		const { width, color, strength, seed } = look;
		const { detail = 4, forks = 2, jag = 0.13, strikes = false } = look;
		if (strength < 0.01) return;
		const line = path(from, to, seed, detail, jag);
		// Ribbons fade over their last quarter, so a striking end is held there.
		if (strikes)
			for (let i = Math.ceil(line.length * 0.4); i > 0; i--) line.push(to);
		streams.add(
			line,
			(u) => width * (1 - 0.45 * u),
			color,
			strength,
			hash(seed),
		);
		if (!forks) return;
		const long = from.distanceTo(to);
		const ahead = to.clone().sub(from).normalize();
		const count = forks > 1 ? 4 : 2;
		for (let k = 0; k < count; k++) {
			const n = seed * 3.1 + k * 17.3 + forks * 5;
			const at = Math.floor((0.12 + 0.62 * hash(n)) * 2 ** detail);
			const base = line[Math.min(2 ** detail - 1, at)];
			const reach = long * (0.17 + 0.25 * hash(n + 1)) * (forks > 1 ? 1 : 1.2);
			const end = base
				.clone()
				.addScaledVector(ahead, reach * (0.55 + 0.4 * hash(n + 2)))
				.add(
					v(
						reach * (1.5 * hash(n + 3) - 0.75),
						reach * (0.9 * hash(n + 4) - 0.55),
						reach * (1.5 * hash(n + 6) - 0.75),
					),
				);
			bolt(base, end, {
				width: width * 0.46,
				color,
				strength: strength * 0.8,
				seed: n,
				detail: Math.max(2, detail - 1),
				forks: forks - 1,
				jag: jag * 1.25,
			});
		}
	}
	/** Brightness of a bolt that flashes, dims and flashes again while it lasts. */
	const flicker = (t: number, seed: number, rate = 90) => {
		const beat = t * rate + hash(seed) * 9;
		const h = hash(Math.floor(beat) + seed * 3);
		return (h > 0.34 ? 0.45 + 0.55 * h : 0.08) * (1 - 0.4 * (beat % 1));
	};

	/** A bird of thunder. `to` is a unit vector ahead, `size` half its span. */
	function bird(
		at: Vector3,
		facing: number,
		size: number,
		look: Bolt,
		beat: number,
	) {
		const { color, strength, seed, width } = look;
		const place = (x: number, y: number, z: number) =>
			v(at.x + facing * x * size, at.y + y * size, at.z + z * size);
		const jolt = (n: number) => 0.035 * (hash(seed + n) - 0.5);
		const curve = (points: Vector3[], w: number, power = 1) =>
			streams.add(
				points,
				(u) => w * width * (1 - 0.7 * u),
				color,
				strength * power,
				hash(seed),
			);
		curve(
			Array.from({ length: 12 }, (_, i) => {
				const u = i / 11;
				return place(
					0.62 - 1.15 * u,
					0.2 * cos(u * 3.2) + 0.1 * u + jolt(i),
					jolt(i + 40),
				);
			}),
			1.5,
		);
		// Beak and crest.
		for (const [x, y] of [
			[0.86, 0.13],
			[0.4, 0.46],
			[0.3, 0.38],
		])
			curve(
				[
					place(0.52, 0.2, 0),
					place((x + 0.52) / 2, y + 0.05, 0),
					place(x, y, 0),
					place(x, y, 0),
				],
				0.8,
			);
		for (const side of [1, -1]) {
			const lift = 0.5 + 0.4 * sin(beat);
			const bone = (u: number) =>
				place(
					0.2 - 0.18 * u + 0.12 * sin(PI * u),
					0.16 + lift * sin(PI * 0.62 * u) * 0.95,
					side * (0.1 + 0.95 * u),
				);
			curve(
				Array.from({ length: 9 }, (_, i) => bone(i / 8)),
				1.2,
			);
			for (let k = 0; k < 8; k++) {
				const u = 0.18 + 0.115 * k;
				const root = bone(u);
				const long = (0.42 + 0.28 * u) * size;
				curve(
					Array.from({ length: 5 }, (_, i) => {
						const f = i / 4;
						return root
							.clone()
							.add(
								v(
									-facing * long * f * (0.75 + 0.2 * u),
									-long * f * (0.75 - 0.5 * u) + jolt(k * 9 + i) * size,
									side * long * 0.3 * f * f,
								),
							);
					}),
					0.75,
					0.8,
				);
			}
		}
		for (let k = 0; k < 5; k++)
			curve(
				Array.from({ length: 6 }, (_, i) => {
					const f = i / 5;
					return place(
						-0.5 - 0.62 * f,
						-0.1 + (k - 2) * 0.13 * f + 0.05 * sin(f * 7 + beat),
						(k - 2) * 0.12 * f,
					);
				}),
				0.8,
				0.8,
			);
	}
	/** A horned serpent that coils through the cloud. */
	function serpent(
		at: Vector3,
		facing: number,
		size: number,
		look: Bolt,
		beat: number,
	) {
		const { color, strength, seed, width } = look;
		const spine = (u: number) =>
			v(
				at.x + facing * size * (0.95 - 1.9 * u),
				at.y + size * (0.3 * sin(u * 9 - beat) + 0.16 * (1 - u)),
				at.z + size * 0.32 * cos(u * 9 - beat),
			);
		const curve = (points: Vector3[], w: number, power = 1) =>
			streams.add(
				points,
				(u) => w * width * (1 - 0.6 * u),
				color,
				strength * power,
				hash(seed),
			);
		curve(
			Array.from({ length: 34 }, (_, i) => spine(i / 33)),
			2.2,
		);
		for (let k = 0; k < 13; k++) {
			const p = spine(0.1 + k * 0.062);
			const h = size * (0.2 - 0.008 * k);
			curve(
				[
					p,
					offsetBy(p, -facing * h * 0.4, h * 0.6),
					offsetBy(p, -facing * h, h * 0.85),
					offsetBy(p, -facing * h, h * 0.85),
				],
				0.7,
				0.8,
			);
		}
		const head = spine(0);
		for (const [x, y, z] of [
			[0.34, 0.07, 0],
			[0.3, -0.14, 0],
			[-0.34, 0.36, 0.1],
			[-0.34, 0.36, -0.1],
			[0.1, -0.34, 0.2],
			[0.1, -0.34, -0.2],
		])
			curve(
				Array.from({ length: 5 }, (_, i) => {
					const u = i / 4;
					return v(
						head.x + facing * size * x * u,
						head.y +
							size *
								(y * u + 0.06 * sin(PI * u) + 0.02 * (hash(seed + i) - 0.5)),
						head.z + size * z * u,
					);
				}),
				1,
			);
	}
	const offsetBy = (p: Vector3, x: number, y: number) =>
		v(p.x + x, p.y + y, p.z);
	/** A halberd whose blade is drawn by lightning. It points down. */
	function halberd(at: Vector3, facing: number, size: number, look: Bolt) {
		const { color, strength, seed, width } = look;
		const curve = (points: number[][], w: number, power = 1) =>
			streams.add(
				points.map(([x, y], i) =>
					v(
						at.x + facing * size * (x + 0.02 * (hash(seed + i) - 0.5)),
						at.y + size * y,
						at.z + size * 0.03 * (hash(seed + i + 9) - 0.5),
					),
				),
				() => w * width,
				color,
				strength * power,
				hash(seed),
			);
		const shaft = Array.from({ length: 9 }, (_, i) => [0, 1 - i * 0.25]);
		curve(shaft, 1.6);
		// Spear point, crescent blade and hook.
		curve(
			[
				[0, -0.6],
				[0.09, -0.78],
				[0, -1.32],
				[-0.09, -0.78],
				[0, -0.6],
				[0, -0.6],
			],
			0.9,
		);
		curve(
			Array.from({ length: 12 }, (_, i) => {
				const a = -1.25 + (2.5 * i) / 11;
				return [0.12 + 0.38 * cos(a), -0.52 + 0.42 * sin(a)];
			}),
			1.2,
		);
		curve(
			Array.from({ length: 12 }, (_, i) => {
				const a = -1.05 + (2.1 * i) / 11;
				return [-0.02 + 0.34 * cos(a), -0.52 + 0.33 * sin(a)];
			}),
			0.8,
		);
		curve(
			[
				[0, -0.42],
				[-0.2, -0.4],
				[-0.32, -0.56],
				[-0.3, -0.72],
				[-0.3, -0.72],
			],
			0.9,
		);
	}
	return { bolt, flicker, bird, serpent, halberd };
}
export type Lightning = ReturnType<typeof lightning>;
