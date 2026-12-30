import { Euler, Matrix4, Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { figure, rig, swarm } from "../summon/figure";
import { pair, Sculpt } from "../summon/sculpt";
import { ramp, spike, surface } from "../summon/sculpt-brush";
import { chain } from "./chain";
import { legJoints, type LegPlan, legShapes, scuttle } from "./eight-legs";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, heading, kickLight, level, stand, v } from "./kick-kit";
import { scorch } from "./kick-marks";

const look: KickLook = {
	tint: 0xff9a1e,
	hot: 0xfff0b8,
	rim: 0xffe09a,
	petals: 6,
};
const amber = ramp(0x8a2c04, 0xf07a10, 0xffb52e, 0xfff0b0);
const plan: LegPlan = {
	hip: (i) => [0.3 - 0.2 * i, 0.42, 0.2],
	knee: (i) => [0.62 - 0.44 * i, 0.82, 0.66],
	foot: (i) => [0.88 - 0.66 * i, 0.03, 1.12],
	thick: 0.05,
};
const skeleton = () =>
	rig({
		body: { at: [0, 0.48, 0] },
		rear: { parent: "body", at: [-0.25, 0.48, 0] },
		armR: { parent: "body", at: [0.42, 0.46, 0.2] },
		wristR: { parent: "armR", at: [0.86, 0.52, 0.66] },
		thumbR: { parent: "wristR", at: [1.22, 0.54, 0.56] },
		armL: { parent: "body", at: [0.42, 0.46, -0.2] },
		wristL: { parent: "armL", at: [0.86, 0.52, -0.66] },
		thumbL: { parent: "wristL", at: [1.22, 0.54, -0.56] },
		...legJoints(plan),
	});
const joints = 9,
	long = 2.9,
	count = skeleton().names.length;
const whip = () => chain(joints, long, count);

/** A scorpion of amber glass. Its tail is a chain of its own that can reach anywhere. */
function scorpionShape() {
	const s = new Sculpt(),
		{ index } = skeleton(),
		{ bind } = whip();
	const glass = { gloss: 1, glow: 0.24 };
	// Shield of the head and the plates behind it.
	s.limb(
		[
			[0.62, 0.45, 0, 0.05, 0.12],
			[0.5, 0.47, 0, 0.15, 0.27],
			[0.2, 0.49, 0, 0.2, 0.32],
			[-0.12, 0.49, 0, 0.21, 0.32],
			[-0.2, 0.48, 0, 0.17, 0.28],
		],
		{
			...glass,
			color: (u, w) =>
				amber(0.45 + 0.35 * cos(w * 2 * PI + PI) + 0.1 * sin(u * 9)),
			bone: index.body,
		},
		{ rows: 22, sides: 24, caps: [0.1, 0.05] },
	);
	s.limb(
		[
			[-0.1, 0.49, 0, 0.2, 0.31],
			[-0.45, 0.5, 0, 0.23, 0.36],
			[-0.8, 0.5, 0, 0.21, 0.31],
			[-1.12, 0.52, 0, 0.15, 0.19],
		],
		{
			...glass,
			color: (u, w) =>
				amber(0.35 + 0.35 * cos(w * 2 * PI + PI) + 0.3 * fract(u * 6)),
			pattern: surface.plates,
			cells: [6, 1],
			bone: index.rear,
		},
		{
			rows: 48,
			sides: 24,
			caps: [0.02, 0.08],
			profile: (u) => 0.93 + 0.1 * fract(u * 6),
		},
	);
	// Tail: five beads, a bulb of venom and the sting.
	s.limb(
		[
			[0.05, 0, 0, 0.15, 0.17],
			[-0.8, 0, 0, 0.13, 0.145],
			[-1.6, 0, 0, 0.115, 0.125],
			[-2.15, 0, 0, 0.09, 0.09],
		],
		{
			...glass,
			color: (u, w) =>
				amber(0.4 + 0.3 * cos(w * 2 * PI + PI) + 0.25 * sin(u * 5 * PI) ** 2),
			bone: (u) => bind(-2.2 * u),
		},
		{
			rows: 70,
			sides: 18,
			caps: [0.03, 0.04],
			profile: (u) => 0.72 + 0.4 * Math.abs(sin(u * 5 * PI)) ** 0.7,
		},
	);
	s.blob(
		v(-2.3, -0.02, 0),
		v(0.22, 0.17, 0.165),
		{ ...glass, color: 0xffc648, glow: 0.7, bone: bind(-2.3) },
		14,
		18,
	);
	s.limb(
		[
			[-2.42, 0, 0, 0.085],
			[-2.62, 0.02, 0, 0.055],
			[-2.8, -0.06, 0, 0.03],
			[-2.9, -0.2, 0, 0.003],
		],
		{
			color: (u) => amber(0.3 - 0.3 * u),
			gloss: 1,
			glow: (u) => 1.6 * u,
			bone: (u) => bind(-2.42 - 0.48 * u),
		},
		{ rows: 18, sides: 10, caps: [0, 0.02] },
	);
	legShapes(s, plan, index, { ...glass, color: (u) => amber(0.7 - 0.6 * u) });
	pair(s, (side) => {
		const n = side > 0 ? "R" : "L";
		const [arm, wrist, thumb] = [
			index[`arm${n}`],
			index[`wrist${n}`],
			index[`thumb${n}`],
		];
		s.limb(
			[
				[0.42, 0.46, 0.2, 0.07],
				[0.56, 0.52, 0.5, 0.085],
				[0.7, 0.54, 0.68, 0.08],
				[0.88, 0.53, 0.68, 0.065],
			],
			{ ...glass, color: (u) => amber(0.4 + 0.3 * u), bone: arm },
			{ rows: 18, sides: 12 },
		);
		s.limb(
			[
				[0.84, 0.53, 0.68, 0.06, 0.06],
				[1.02, 0.54, 0.68, 0.14, 0.17],
				[1.24, 0.54, 0.66, 0.13, 0.16],
				[1.5, 0.55, 0.72, 0.06, 0.07],
				[1.78, 0.55, 0.62, 0.008, 0.008],
			],
			{ ...glass, color: (u) => amber(0.45 + 0.4 * sin(u * PI)), bone: wrist },
			{ rows: 26, sides: 16, caps: [0.05, 0.02] },
		);
		s.limb(
			[
				[1.16, 0.54, 0.56, 0.07],
				[1.4, 0.54, 0.47, 0.055],
				[1.62, 0.55, 0.52, 0.004],
			],
			{ ...glass, color: 0xffb030, bone: thumb },
			{ rows: 14, sides: 10, caps: [0.08, 0.02] },
		);
		s.blob(
			v(0.5, 0.63, 0.06),
			v(0.04, 0.035, 0.035),
			{ color: 0x200804, gloss: 1, glow: 0, bone: index.body },
			8,
			10,
		);
		s.limb(
			[
				[0.58, 0.44, 0.05, 0.045],
				[0.7, 0.42, 0.07, 0.035],
				[0.78, 0.37, 0.04, 0.004],
			],
			{ ...glass, color: 0xffd070, bone: index.body },
			{ rows: 8, sides: 8 },
		);
	});
	return s.build();
}

/** A splinter of amber. */
function splinterShape() {
	const s = new Sculpt();
	for (const face of [v(0, 0, 1), v(0, 1, 0)])
		s.leaf(
			{
				base: v(-0.2, 0, 0),
				along: v(1, 0, 0),
				face,
				length: 0.42,
				width: 0.06,
				outline: (u) => spike(u) * Math.min(1, u * 8),
				fold: 0.6,
				rows: 5,
				columns: 4,
			},
			{ color: (u) => amber(0.4 + 0.6 * u), gloss: 1, glow: 0.7 },
		);
	return s.build();
}

/** A scorpion of amber glass that strikes faster than anybody can look. The ball flies at the tip of its sting. */
export const scorpionSting: MakeForm = (stage) => {
	const { clouds, streams, mark, layer } = stage;
	const cover = { tint: look.tint, rim: look.rim };
	const body = skeleton(),
		tail = whip(),
		scorpion = figure(
			layer,
			stage.sculpted("scorpion", scorpionShape),
			count + joints,
			cover,
		),
		splinters = swarm(
			layer,
			stage.sculpted("scorpion splinter", splinterShape),
			60,
			cover,
		);
	const light = kickLight(stage, look),
		track = mark(scorch);
	const root = new Matrix4(),
		piece = new Matrix4(),
		angles = new Euler();

	/** Lay the tail from the end of the body through the given points, as seen from the scorpion. */
	function lash(
		size: number,
		bends: readonly (readonly [number, number, number])[],
	) {
		const line: Vector3[] = [],
			points = [[-1.08, 0.52, 0] as const, ...bends].map(([x, y, z]) =>
				v(x, y, z).applyMatrix4(root),
			);
		const middle = v(-0.3, 0.7, 0).applyMatrix4(root);
		for (let i = 0; i < joints; i++) {
			// A Bezier through a few control points is smooth enough for a tail.
			let row = points.map((p) => p.clone());
			while (row.length > 1)
				row = row
					.slice(1)
					.map((p, k) => row[k].clone().lerp(p, i / (joints - 1)));
			line.push(row[0]);
		}
		tail.lay(
			scorpion,
			line,
			() => size,
			(i) => line[i].clone().sub(middle),
		);
		return line[joints - 1];
	}
	function scatter(i: number, at: Vector3, size: number, spin: number) {
		root.makeRotationFromEuler(angles.set(spin + i, i * 2.1, spin * 1.3));
		splinters.add(
			piece
				.copy(root)
				.scale(new Vector3(size, size, size))
				.setPosition(at),
		);
	}

	return (moment) => {
		const { act, t, clock, at, way, path } = moment;
		light.gather(moment);
		splinters.begin();
		body.reset();
		if (act === "gather") {
			const form = bell(t, 0.03, 0.22, 0.47, 0.58),
				strike = bell(t, 0.36, 0.44, 0.47, 0.6);
			if (form > 0.01) {
				const size = 1.75;
				scuttle(body, clock * 1.4, 0.25);
				for (const [n, side] of [
					["R", 1],
					["L", -1],
				] as const) {
					body.turn(
						`arm${n}`,
						0.55 + 0.15 * sin(clock * 5 + side),
						-side * 0.35,
					);
					body.turn(
						`thumb${n}`,
						0,
						side * (0.35 + 0.35 * sin(clock * 9 + side)),
					);
				}
				stand(
					root,
					beside(at, way, -2.5, -0.8 * (1 - step(t, 0, 0.24))),
					way,
					size,
					0.22,
				);
				body.apply(root, scorpion);
				const sway = 0.35 * sin(clock * 3.4);
				lash(size, [
					[-1.9, 0.7, sway * 0.3],
					[-1.9, 2.5, sway],
					[-0.4, 2.7, sway],
					[0.3 + 0.7 * strike, 2.1 - 0.4 * strike, sway * (1 - strike)],
				]);
				scorpion.show({
					clock,
					form,
					opacity: 1,
					spirit: 0.08 + 0.4 * (1 - form),
					heat: 0.1 + 0.4 * strike,
				});
			}
			for (let i = 0; i < 20; i++) {
				const f = fract(hash(i) + clock * 0.5),
					a = i * 2.4 + clock;
				scatter(
					i,
					beside(at, way, 1.5 * cos(a), 0.2 + 2.4 * f, 1.5 * sin(a)),
					0.55 * sin(f * PI) * bell(t, 0, 0.2, 0.7, 0.95),
					clock * 3,
				);
			}
			splinters.show({ clock, form: 1, opacity: 1 });
			return;
		}
		if (act === "burst") {
			light.burst(at, t, 2.8, { fire: 0.6, count: 26 });
			track({
				at: beside(at, way, -0.4, 0.03),
				size: 2,
				strength: 1,
				age: t,
				color: look.tint,
			});
			for (let i = 0; i < 44; i++) {
				const a = i * 2.4,
					r = 4.6 * (1 - (1 - t) ** 3) * (0.2 + 0.8 * hash(i));
				scatter(
					i,
					v(
						at.x + r * cos(a),
						Math.max(0.08, at.y + 3.2 * hash(i + 4) * t - 3.6 * t * t + 0.2),
						at.z + r * sin(a),
					),
					1.1 * (1 - 0.6 * t),
					clock * 9,
				);
			}
			splinters.show({ clock, form: 1, opacity: 1 - step(t, 0.6, 1) });
			return;
		}
		if (!path) return;
		const p = path(t),
			flat = level(heading(path, t), way),
			size = 1.3 * (0.6 + 0.4 * step(t, 0, 0.12));
		scuttle(body, clock * 7, 1.2);
		for (const [n, side] of [
			["R", 1],
			["L", -1],
		] as const) {
			body.turn(`arm${n}`, 0.1, -side * 0.55);
			body.turn(`thumb${n}`, 0, side * 0.5);
		}
		// It stretches out low, and the sting comes down before its claws.
		stand(
			root,
			beside(p.clone().setY(0.04), flat, -2.35 * size),
			flat,
			size,
			0.03,
		);
		body.apply(root, scorpion);
		const tip = p.clone().applyMatrix4(piece.copy(root).invert());
		lash(size, [
			[-1.7, 1.0, 0],
			[-0.9, 2.5, 0],
			[1.3, 2.3, 0],
			[tip.x - 0.18, tip.y + 0.22, 0],
		]);
		scorpion.show({
			clock,
			form: step(t, -0.03, 0.08),
			opacity: 1 - step(t, 0.96, 1),
			spirit: 0.1 + 0.4 * (1 - step(t, 0, 0.12)),
			heat: 0.3,
		});
		// Lines of speed and splinters that stay behind.
		const far = path(0).distanceTo(path(1));
		for (let k = 0; k < 9; k++) {
			const a = k * 0.698,
				r = 0.35 + 0.35 * hash(k + 2);
			const from = Math.max(0, t - (4 + 5 * hash(k)) / far);
			streams.add(
				Array.from({ length: 8 }, (_, i) =>
					beside(
						path(t + ((from - t) * i) / 7),
						flat,
						0,
						r * sin(a) + 0.35,
						r * cos(a) * 1.8,
					),
				),
				(u) => 0.11 * (1 - u) + 0.01,
				k % 3 ? look.tint : look.hot,
				0.9,
				k / 9,
			);
		}
		for (let i = 0; i < 26; i++) {
			const back = (i + fract(clock * 14)) * 0.4,
				s = t - back / far;
			if (s < 0) break;
			const age = back / 10.4;
			scatter(
				i,
				beside(
					path(s),
					flat,
					0,
					0.2 + 1.4 * age * (1 - age) * hash(i + 1),
					1.6 * (hash(i) - 0.5) * (0.4 + age),
				),
				0.8 * (1 - age),
				clock * 8,
			);
			if (i % 2)
				clouds.add(
					beside(
						path(s).setY(0),
						flat,
						0,
						0.25 + 0.4 * age,
						(hash(i + 3) - 0.5) * 1.6,
					),
					0.3 + 0.6 * age,
					0xffc87a,
					0.4 * (1 - age),
					{ fire: 0.5, seed: hash(i) },
				);
		}
		splinters.show({ clock, form: 1, opacity: 1 });
		for (let i = 0; i < 6; i++)
			clouds.add(p, 0.35 + 0.1 * i, i % 2 ? look.tint : look.hot, 0.5, {
				fire: 1,
				seed: i / 6,
				spin: clock * 4 + i,
			});
	};
};
