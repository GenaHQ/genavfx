import { Color, Euler, Matrix4, Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { figure, swarm } from "../summon/figure";
import { type Flank, type Muscle, muscleMesh } from "../summon/muscle-field";
import { type Hide, pair, Sculpt } from "../summon/sculpt";
import { ramp, type Ring, spike, surface } from "../summon/sculpt-brush";
import {
	gallop,
	type HoofedBones,
	hoofedLegs,
	hoofedRig,
	hooves,
	mix,
	spine,
} from "./hoofed";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, heading, kickLight, level, stand, v } from "./kick-kit";
import { scorch } from "./kick-marks";

const look: KickLook = {
	tint: 0xd99a4a,
	hot: 0xffe2a4,
	rim: 0xffe9c4,
	petals: 4,
};
const size = 1.35;
const horn = ramp(0x3a2c22, 0x7d6148, 0xc9a877, 0xf4e2bd);
const granite = new Color(0x8d7f70),
	dark = new Color(0x4d453f),
	moss = new Color(0x5f8a35),
	coat = new Color();

function flesh(b: HoofedBones): Muscle[] {
	const bone = spine(b),
		nape = ({ x }: Vector3) => mix(b.neck, b.head, (x - 1) / 0.24);
	const both = (build: (s: 1 | -1) => Muscle) => [build(1), build(-1)];
	return [
		{ bone, at: [0.3, 1.1, 0], radii: [0.62, 0.46, 0.4] },
		{ bone, from: [0.1, 1.06, 0, 0.42], to: [-0.6, 1.1, 0, 0.36], blend: 0.2 },
		{ bone, at: [-0.76, 1.12, 0], radii: [0.4, 0.37, 0.33], blend: 0.16 },
		{
			bone,
			from: [0.56, 1.3, 0, 0.36],
			to: [1.04, 1.46, 0, 0.25],
			wide: 0.9,
			blend: 0.18,
		},
		// A thick ruff before the chest.
		{ bone, at: [0.84, 1.02, 0], radii: [0.24, 0.34, 0.26], blend: 0.14 },
		{
			bone: nape,
			from: [1.02, 1.46, 0, 0.24],
			to: [1.2, 1.46, 0, 0.2],
			blend: 0.1,
		},
		// The skull with its bent nose.
		{
			bone: b.head,
			at: [1.26, 1.48, 0],
			radii: [0.2, 0.21, 0.19],
			blend: 0.08,
		},
		{
			bone: b.head,
			from: [1.34, 1.42, 0, 0.16],
			to: [1.58, 1.16, 0, 0.1],
			blend: 0.09,
		},
		{
			bone: b.head,
			at: [1.6, 1.13, 0],
			radii: [0.1, 0.09, 0.105],
			blend: 0.05,
		},
		...both((s) => ({
			bone: b.head,
			at: [1.36, 1.5, 0.13 * s],
			radii: [0.09, 0.045, 0.06],
			pitch: -0.5,
			blend: 0.04,
		})),
		...both((s) => ({
			bone: b.head,
			carve: true,
			at: [1.405, 1.44, 0.15 * s],
			radii: [0.05, 0.034, 0.045],
			blend: 0.02,
		})),
		...both((s) => ({
			bone: b.head,
			carve: true,
			at: [1.67, 1.15, 0.045 * s],
			radii: [0.035, 0.028, 0.024],
			blend: 0.015,
		})),
		...hoofedLegs(1, b, 1.05),
		...hoofedLegs(-1, b, 1.05),
		{
			bone: b.tail0,
			from: [-1.04, 1.24, 0, 0.09],
			to: [-1.18, 1.08, 0, 0.07],
			blend: 0.08,
		},
	];
}
/** Weathered rock, with moss where rain falls on it and warm light in the cracks. */
function hide({ position: p, normal: n, hollow }: Flank): Hide {
	const rough =
		0.5 + 0.5 * sin(p.x * 13 + 4 * sin(p.y * 9)) * cos(p.z * 11 + p.y * 7);
	coat.copy(dark).lerp(granite, 0.35 + 0.65 * rough);
	const wet =
		Math.max(0, n.y - 0.45) *
		(p.y > 1.1 ? 1 : 0) *
		(0.5 + 0.5 * sin(p.x * 7 + p.z * 9));
	coat.lerp(moss, Math.min(0.95, 2.6 * wet));
	return {
		color: coat,
		pattern: surface.vein,
		side: 0.5,
		glow: hollow ? 1.2 : 0.22,
		gloss: 0.15,
		fur: 0,
	};
}
/** Horns of two coils beside the head. */
function horns(s: Sculpt, b: HoofedBones) {
	const rings: Ring[] = Array.from({ length: 20 }, (_, i) => {
		const u = i / 19,
			a = 1.35 + u * 2 * PI * 1.35,
			// It starts inside the skull, swings out and winds up.
			r = (0.24 + 0.17 * step(u, 0, 0.22)) * (1 - 0.58 * u);
		return [
			1.08 + r * cos(a) * 1.05,
			1.4 + r * sin(a),
			0.07 + 0.4 * u ** 0.55,
			0.15 * (1 - u) ** 0.7 + 0.012,
			0.125 * (1 - u) ** 0.7 + 0.01,
		];
	});
	pair(s, () => {
		s.limb(
			rings,
			{
				color: (u) => horn(0.25 + 0.75 * u),
				pattern: surface.horn,
				glow: 0.12,
				gloss: 0.5,
				bone: b.head,
			},
			{
				rows: 90,
				sides: 16,
				caps: [0.01, 0.01],
				up: v(0, 0, 1),
				profile: (u) => 1 + 0.07 * sin(u * 120),
			},
		);
		s.leaf(
			{
				base: v(1.14, 1.42, 0.17),
				along: v(-0.3, -0.25, 1),
				face: v(0.6, 0.7, 0.1),
				length: 0.26,
				width: 0.07,
				bend: -0.2,
				fold: 0.6,
				rows: 7,
				columns: 4,
			},
			{ color: 0x6e6156, pattern: surface.fur, bone: b.head },
		);
		s.blob(
			v(1.412, 1.44, 0.143),
			v(0.03, 0.028, 0.026),
			{ color: 0xffd98a, glow: 2.8, gloss: 1, bone: b.head },
			8,
			10,
		);
	});
}
function ramShape() {
	const s = new Sculpt(),
		{ index } = hoofedRig();
	s.cover(muscleMesh(flesh(index), 0.038), hide);
	horns(s, index);
	for (const [bone, x, z] of hooves(index))
		for (const toe of [-1, 1])
			s.blob(
				v(x + 0.03, 0.075, z + 0.045 * toe),
				v(0.11, 0.085, 0.05),
				{ color: 0x2a231f, pattern: surface.horn, glow: 0.1, gloss: 0.4, bone },
				8,
				10,
				(d) => (d.y < 0 ? 0.94 : 1),
			);
	// Broken slabs along the back.
	for (let i = 0; i < 11; i++) {
		const x = 0.85 - 0.17 * i;
		s.blob(
			v(x, 1.5 + 0.1 * sin(i * 2.1) - (x < 0 ? 0.06 : 0), 0.06 * sin(i * 3.3)),
			v(
				0.11 + 0.04 * hash(i),
				0.12 + 0.07 * hash(i + 3),
				0.1 + 0.06 * hash(i + 5),
			),
			{
				color: i % 3 ? granite : moss,
				pattern: surface.vein,
				glow: 0.2,
				gloss: 0.15,
				bone: spine(index)(v(x, 1.4)),
			},
			7,
			9,
			(d) =>
				0.75 +
				0.35 * Math.max(Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)) +
				0.1 * sin(d.x * 9 + i),
		);
	}
	return s.build();
}
/** A shard of rock that breaks out of the pitch, one unit high. */
function shardShape() {
	const s = new Sculpt();
	s.limb(
		[
			[0, -0.2, 0, 0.3, 0.26],
			[0.03, 0.25, 0.02, 0.24, 0.2],
			[-0.02, 0.62, 0, 0.14, 0.12],
			[0.05, 1, 0.02, 0.01, 0.01],
		],
		{
			color: (u, w) =>
				coat.copy(dark).lerp(granite, 0.5 + 0.5 * sin(w * 17 + u * 6)),
			pattern: surface.vein,
			glow: 0.35,
			gloss: 0.15,
		},
		{
			rows: 9,
			sides: 7,
			caps: [0, 0],
			up: v(1, 0, 0),
			profile: (u, a) => 0.85 + 0.3 * Math.abs(sin(a * 2.5 + u * 3)),
		},
	);
	s.leaf(
		{
			base: v(0.1, 0.2, 0),
			along: v(0.4, 1, 0.3),
			face: v(1, 0, 0),
			length: 0.5,
			width: 0.12,
			outline: spike,
			rows: 4,
		},
		{ color: 0x6b5f55, pattern: surface.vein, glow: 0.3 },
	);
	return s.build();
}

/** A ram of mossy rock runs down the pitch with its horns low and throws everybody aside. */
export const stoneRam: MakeForm = (stage) => {
	const { clouds, streams, mark, layer } = stage;
	const body = hoofedRig(),
		cover = { tint: look.tint, rim: look.rim },
		ram = figure(
			layer,
			stage.sculpted("stone ram", ramShape),
			body.names.length,
			{
				...cover,
				relief: size,
			},
		),
		shards = swarm(
			layer,
			stage.sculpted("stone ram shard", shardShape),
			72,
			cover,
		);
	const light = kickLight(stage, look),
		cracks = [0, 1, 2, 3].map(() => mark(scorch));
	const root = new Matrix4(),
		place = new Matrix4(),
		angles = new Euler();

	function shard(
		i: number,
		at: Vector3,
		high: number,
		wide: number,
		lean: number,
	) {
		if (high < 0.02) return;
		place.makeRotationFromEuler(
			angles.set(lean * sin(i * 2.4), i * 1.9, lean * cos(i * 2.4)),
		);
		shards.add(place.scale(new Vector3(wide, high, wide)).setPosition(at));
	}
	function dust(at: Vector3, i: number, big: number, power: number) {
		clouds.add(at, big, i % 3 ? 0xcdb394 : 0x9a8468, 0.42 * power, {
			seed: hash(i),
			spin: i,
		});
	}
	/** Stones that fly up from a blow. */
	function rubble(
		at: Vector3,
		age: number,
		reach: number,
		seed: number,
		clock: number,
	) {
		for (let i = 0; i < 22; i++) {
			const a = i * 2.4 + seed,
				r = reach * (0.25 + 0.75 * hash(i + seed)) * age,
				h = (1 + 2.4 * hash(i + 6 + seed)) * age * (1.5 - 1.7 * age);
			const s = 0.24 * (0.5 + hash(i + 2)) * (1 - step(age, 0.75, 1));
			if (s < 0.01) continue;
			place.makeRotationFromEuler(angles.set(clock * 6 + i, i, clock * 5));
			shards.add(
				place
					.scale(new Vector3(s, s, s))
					.setPosition(
						v(at.x + r * cos(a), Math.max(0.06, at.y + h), at.z + r * sin(a)),
					),
			);
		}
	}

	return (moment) => {
		const { act, t, clock, at, way, path } = moment;
		light.gather(moment);
		shards.begin();
		body.reset();
		if (act === "gather") {
			const form = bell(t, 0.03, 0.24, 0.47, 0.6),
				rear = bell(t, 0.1, 0.26, 0.31, 0.4),
				stamp = bell(t, 0.38, 0.41, 0.44, 0.7);
			if (form > 0.01) {
				body.turn("chest", 0.2 * rear);
				body.turn(
					"neck",
					0.25 * rear - 0.32 * (1 - rear),
					0.1 * sin(clock * 3),
				);
				body.turn("head", 0.1 * rear - 0.3 * (1 - rear));
				for (const [n, k] of [
					["R", 1],
					["L", 0.8],
				] as const) {
					body.turn(`shoulder${n}`, 0.8 * k * rear);
					body.turn(`elbow${n}`, -1.2 * rear);
					body.turn(`knee${n}`, -0.9 * k * rear);
				}
				body.apply(
					stand(
						root,
						beside(at, way, -2.7, -0.9 * (1 - step(t, 0, 0.24)) - 0.15 * rear),
						way,
						size * 1.12,
						0.12 * rear,
					),
					ram,
				);
				ram.show({ clock, form, opacity: 1, spirit: 0.3 * (1 - form) + 0.02 });
			}
			for (let i = 0; i < 16; i++) {
				const a = i * 0.393 + 0.2;
				shard(
					i,
					beside(at, way, 2.2 * cos(a) - 0.4, -0.05, 2.2 * sin(a)),
					0.9 *
						(0.6 + 0.6 * hash(i)) *
						bell(t, 0.05 + 0.1 * hash(i + 2), 0.2, 0.8, 0.98),
					0.75,
					0.3,
				);
				dust(
					beside(at, way, 2.4 * cos(a), 0.2, 2.4 * sin(a)),
					i,
					0.5 + 0.4 * step(t, 0, 0.4),
					bell(t, 0, 0.1, 0.4, 0.8),
				);
			}
			if (stamp > 0)
				cracks[0]({
					at: beside(at, way, -1.4, 0.03),
					size: 3,
					strength: stamp,
					age: 0.1,
					color: look.tint,
				});
			shards.show({ clock, form: 1, opacity: 1 });
			return;
		}
		if (act === "burst") {
			light.burst(at.clone().setY(Math.max(0.7, at.y)), t, 2.4, {
				fire: 0.35,
				count: 22,
			});
			cracks[0]({
				at: beside(at, way, 0, 0.03),
				size: 3,
				strength: 1,
				age: t,
				color: look.tint,
			});
			rubble(at, t, 4, 3, clock);
			for (let i = 0; i < 12; i++) {
				const a = i * 0.52;
				shard(
					i,
					beside(at, way, 1.5 * cos(a), -0.05, 1.5 * sin(a)),
					1.1 * bell(t, 0, 0.12, 0.55, 1),
					0.8,
					0.45,
				);
			}
			shards.show({ clock, form: 1, opacity: 1 });
			return;
		}
		if (!path) return;
		const flat = level(heading(path, t), way),
			p = path(t).setY(0),
			far = path(0).distanceTo(path(1)) || 1,
			grown = 0.6 + 0.4 * step(t, 0, 0.1);
		const lift = gallop(body, clock * 2.5, 1);
		body.turn("neck", -0.42);
		body.turn("head", -0.34);
		body.apply(
			stand(
				root,
				beside(p, flat, -0.9 * size, lift * size),
				flat,
				size * grown,
			),
			ram,
		);
		ram.show({
			clock,
			form: step(t, -0.04, 0.07),
			opacity: 1 - step(t, 0.96, 1),
			spirit: 0.25 * (1 - step(t, 0, 0.1)) + 0.02,
			heat: 0.12,
		});
		// Rocks break out on both sides of its way and sink again.
		for (let i = 0; i < 52; i++) {
			const s = (i + 0.5) / 52;
			if (s > t) break;
			const age = (t - s) * far * 0.16,
				hand = i % 2 ? 1 : -1;
			const up = step(age, 0, 0.12) * (1 - step(age, 0.75, 1.5));
			shard(
				i,
				beside(
					path(s).setY(-0.08),
					flat,
					0.2 * (hash(i) - 0.5),
					0,
					hand * (0.95 + 0.55 * hash(i + 4)),
				),
				(0.6 + 0.8 * hash(i + 1)) * up,
				0.6 + 0.4 * hash(i + 2),
				0.35 * hand,
			);
		}
		for (const [k, crack] of cracks.entries()) {
			const s = t - (k * 2.2 + 0.4) / far;
			if (s > 0)
				crack({
					at: path(s).setY(0.03),
					size: 1.9,
					strength: 0.9 - 0.2 * k,
					age: 0.12 * k,
					color: look.tint,
					spin: k * 2,
				});
		}
		rubble(
			beside(p, flat, -0.6, 0.1),
			fract(clock * 2.6),
			1.8,
			Math.floor(clock * 2.6),
			clock,
		);
		shards.show({ clock, form: 1, opacity: 1 });
		for (let i = 0; i < 34; i++) {
			const behind = (i + fract(clock * 8)) * 0.22,
				s = t - behind / far;
			if (s < 0) break;
			const age = behind / 7.5;
			dust(
				beside(
					path(s).setY(0),
					flat,
					0,
					0.25 + 0.8 * age,
					1.5 * (hash(i + 3) - 0.5) * (1 + age),
				),
				i,
				0.45 + 0.75 * age,
				1 - age,
			);
		}
		for (let k = 0; k < 4; k++) {
			const hand = k % 2 ? 1 : -1;
			streams.add(
				Array.from({ length: 12 }, (_, i) =>
					beside(
						p,
						flat,
						0.9 - i * 0.36,
						0.35 + 0.35 * Math.floor(k / 2) + 0.05 * i,
						hand * (0.55 + 0.06 * i + 0.3 * Math.floor(k / 2)),
					),
				),
				(u) => 0.1 * (1 - u) + 0.01,
				k % 2 ? look.hot : look.tint,
				0.6,
				k / 4,
			);
		}
	};
};
