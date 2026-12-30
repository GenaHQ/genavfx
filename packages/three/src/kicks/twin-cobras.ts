import { Color, type Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { figure } from "../summon/figure";
import { muscleMesh } from "../summon/muscle-field";
import { type Hide, pair, Sculpt } from "../summon/sculpt";
import { ramp, type Ring, sampleRings, surface } from "../summon/sculpt-brush";
import { fang } from "../summon/imperial-dragon-head";
import { chain, follow } from "./chain";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, kickLight, v } from "./kick-kit";
import { scorch } from "./kick-marks";

const look: KickLook = {
	tint: 0x6ee03a,
	hot: 0xeaffb0,
	rim: 0xd6ff9a,
	petals: 6,
};
const joints = 26,
	long = 7;
const spine = () => chain(joints, long);
const jade = ramp(0x124a22, 0x2c9a3c, 0xa8e85a, 0xf3f2b0);
const eyeGlow = 0xffd23a;

/** Half height and half width of the body behind the head. The hood is broad and flat. */
const trunk: readonly Ring[] = [
	[0.05, 0, 0, 0.1, 0.15],
	[-0.25, 0, 0, 0.1, 0.2],
	[-0.55, 0, 0, 0.09, 0.46],
	[-0.95, 0, 0, 0.09, 0.5],
	[-1.35, 0, 0, 0.11, 0.3],
	[-1.75, 0, 0, 0.14, 0.17],
	[-2.6, 0, 0, 0.17, 0.18],
	[-3.6, 0, 0, 0.17, 0.18],
	[-4.6, 0, 0, 0.14, 0.15],
	[-5.8, 0, 0, 0.09, 0.09],
	[-7, 0, 0, 0.012, 0.012],
];
function cobraShape() {
	const s = new Sculpt(),
		{ bind } = spine();
	const skull = bind(0);
	s.limb(
		trunk,
		{
			color: (u, w) => {
				const belly = 0.5 + 0.5 * cos(w * 2 * PI),
					along = 7 * u;
				// Two rings on the back of the hood, like spectacles.
				const across = (w - 0.5) * 2 * PI;
				const mark = Math.hypot((along - 0.95) * 2.4, Math.abs(across) - 0.55);
				if (belly < 0.5 && mark > 0.24 && mark < 0.42) return jade(1);
				if (belly > 0.7) return jade(0.86 + 0.14 * Math.abs(sin(u * 150)));
				return jade(0.18 + 0.32 * Math.abs(sin(u * 42)) + 0.3 * belly);
			},
			pattern: surface.scales,
			cells: [84, 18],
			gloss: 0.7,
			glow: (u, w) =>
				0.12 + 0.4 * Math.max(0, cos(w * 2 * PI)) * (u < 0.24 ? 1 : 0.3),
			bone: (u) => bind(sampleRings(trunk, u)[0]),
		},
		{ rows: 210, sides: 26, caps: [0.004, 0.004] },
	);
	const head = muscleMesh(
		[
			{
				bone: skull,
				from: [-0.12, 0.02, 0, 0.13],
				to: [0.2, 0.05, 0, 0.12],
				wide: 1.3,
			},
			{
				bone: skull,
				from: [0.2, 0.04, 0, 0.12],
				to: [0.5, 0.0, 0, 0.075],
				wide: 1.25,
				blend: 0.1,
			},
			{
				bone: skull,
				at: [0.12, 0.03, 0.12],
				radii: [0.17, 0.09, 0.07],
				blend: 0.06,
			},
			{
				bone: skull,
				at: [0.12, 0.03, -0.12],
				radii: [0.17, 0.09, 0.07],
				blend: 0.06,
			},
			{
				bone: skull,
				at: [0.26, 0.13, 0.09],
				radii: [0.12, 0.035, 0.05],
				pitch: -0.25,
				blend: 0.03,
			},
			{
				bone: skull,
				at: [0.26, 0.13, -0.09],
				radii: [0.12, 0.035, 0.05],
				pitch: -0.25,
				blend: 0.03,
			},
			// The lower jaw hangs open.
			{
				bone: skull,
				from: [0.02, -0.1, 0, 0.07],
				to: [0.38, -0.25, 0, 0.045],
				wide: 1.6,
				blend: 0.04,
			},
		],
		0.026,
	);
	const paint = new Color();
	s.cover(head, ({ position: p, normal: n }): Hide => {
		paint.copy(jade(n.y > 0.1 ? 0.3 + 0.2 * sin(p.x * 26) : 0.8));
		return {
			color: paint.clone(),
			pattern: surface.scute,
			side: 0.5,
			glow: 0.14,
			gloss: 0.7,
			fur: 0,
		};
	});
	pair(s, () => {
		s.blob(
			v(0.31, 0.095, 0.137),
			v(0.045, 0.045, 0.03),
			{ color: eyeGlow, glow: 2.4, gloss: 1, bone: skull },
			10,
			14,
		);
		s.blob(
			v(0.325, 0.095, 0.162),
			v(0.013, 0.036, 0.01),
			{ color: 0x0a0a06, gloss: 1, bone: skull },
			8,
			8,
		);
		s.bound(skull, () =>
			fang(s, v(0.43, -0.05, 0.07), v(0.36, -0.23, 0.07), 0.02),
		);
		// Each half of the forked tongue.
		s.limb(
			[
				[0.2, -0.15, 0, 0.018],
				[0.55, -0.16, 0.005, 0.014],
				[0.7, -0.13, 0.03, 0.01],
				[0.84, -0.15, 0.07, 0.002],
			],
			{
				color: 0xe32a4a,
				gloss: 0.8,
				glow: 0.4,
				sway: (u) => 0.05 * u,
				bone: skull,
			},
			{ rows: 12, sides: 6 },
		);
	});
	return s.build();
}

/** Two hooded cobras wind around the runner. They keep everybody away, and strike at those who come near. */
export const twinCobras: MakeForm = (stage) => {
	const { clouds, streams, mark, layer } = stage;
	const body = spine(),
		pairOf = [0, 1].map(() =>
			figure(layer, stage.sculpted("cobra", cobraShape), joints, {
				tint: look.tint,
				rim: look.rim,
				relief: 0.7,
			}),
		);
	const light = kickLight(stage, look),
		venom = mark(scorch);

	/**
	 * Lay cobra `k` around a place: two turns on the ground, then the neck rises and looks ahead.
	 * `strike` throws the head forward.
	 */
	function coil(
		k: number,
		at: Vector3,
		way: Vector3,
		size: number,
		turn: number,
		high: number,
		strike: number,
		clock: number,
	) {
		const hand = k ? -1 : 1;
		const sway = 0.24 * sin(clock * 3.6 + k * 2.2);
		const line = Array.from({ length: joints }, (_, i) => {
			const d = i * body.gap;
			// Head and neck: an S that leans back before it strikes.
			if (d < 2.1) {
				const u = d / 2.1,
					up = high * (1 - u ** 1.7) + 0.16;
				return beside(
					at,
					way,
					(0.55 -
						0.75 * sin(u * PI) * (1 - strike) +
						(0.35 + 1.5 * strike) * (1 - u) ** 2) *
						size,
					(up - 0.65 * strike * (1 - u) ** 2) * size,
					hand * (0.95 + sway * (1 - u) + 0.12 * sin(u * 5)) * size,
				);
			}
			const a = ((d - 2.1) / 4.9) * PI * 2.6,
				r = 1.02 + 0.32 * ((d - 2.1) / 4.9);
			// The coils join the neck at the side of the runner.
			const b = PI / 2 + a + turn * step(d, 2.1, 3.4);
			return beside(
				at,
				way,
				r * cos(b) * size,
				(0.16 + 0.05 * sin(a * 2 + clock * 6)) * size,
				hand * r * sin(b) * size,
			);
		});
		body.lay(
			pairOf[k],
			line,
			() => size,
			// The back of the hood faces away from what it looks at.
			(i) => {
				const u = Math.min(1, (i * body.gap) / 2.1);
				return v(-way.x * (1 - u), 0.25 + u, -way.z * (1 - u));
			},
		);
		return line[0];
	}
	/** Cobra `k` winds over the ground behind its raised head, which carries the ball. */
	function chase(
		k: number,
		path: (s: number) => Vector3,
		t: number,
		way: Vector3,
		size: number,
		clock: number,
	) {
		const line = follow(path, t, joints, body.gap * size).map((p, i) => {
			const d = i * body.gap,
				neck = Math.max(0, 1 - d / 1.5);
			// The neck leans back from the ball in its mouth, and the rest of it winds from side to side.
			const swing =
				0.42 *
				Math.min(1, d / 2.4) *
				sin(d * 1.75 - clock * 11 + k * PI) *
				size;
			return beside(
				p.setY(0),
				way,
				0.12 * size,
				(0.16 + 0.62 * neck ** 1.5) * size,
				swing,
			);
		});
		body.lay(
			pairOf[k],
			line,
			() => size,
			(i) => {
				const u = Math.min(1, (i * body.gap) / 1.5);
				return v(-way.x * (1 - u), 0.35 + u, -way.z * (1 - u));
			},
		);
		return line;
	}
	function mist(at: Vector3, power: number, reach: number, clock: number) {
		for (let i = 0; i < 22; i++) {
			const f = fract(hash(i) + clock * 0.55),
				a = i * 2.4 + clock * 1.2;
			clouds.add(
				v(
					at.x + reach * (0.6 + 0.6 * hash(i + 2)) * cos(a),
					0.15 + 0.7 * f,
					at.z + reach * (0.6 + 0.6 * hash(i + 2)) * sin(a),
				),
				0.35 + 0.45 * f,
				i % 4 ? 0x5fc92f : look.hot,
				0.42 * sin(f * PI) * power,
				{ fire: 0.55, seed: hash(i + 5), spin: a },
			);
		}
	}

	return (moment) => {
		const { act, t, clock, at, way } = moment;
		light.gather(moment);
		if (act === "gather") {
			const form = bell(t, 0.03, 0.24, 0.47, 0.6);
			if (form < 0.01) return;
			const rise = step(t, 0.02, 0.3),
				strike = bell(t, 0.3, 0.36, 0.4, 0.47);
			for (const k of [0, 1]) {
				coil(
					k,
					beside(at, way, -1.4),
					way,
					1.12,
					clock * 0.8,
					0.5 + 1.4 * rise,
					0.35 * strike,
					clock,
				);
				pairOf[k].show({
					clock,
					form,
					opacity: 1,
					spirit: 0.4 * (1 - form) + 0.04,
					heat: 0.12,
				});
			}
			mist(at, form, 2, clock);
			return;
		}
		if (act === "burst") {
			light.burst(at.clone().setY(Math.max(0.8, at.y)), t, 2.2, {
				fire: 0.6,
				count: 24,
			});
			mist(at, 1 - t, 1.4 + 1.4 * t, clock);
			return;
		}
		const form = bell(t, 0, 0.05, 0.93, 1);
		if (moment.part !== undefined && moment.path) {
			const k = moment.part ? 1 : 0,
				line = chase(k, moment.path, t, way, 0.95, clock);
			pairOf[k].show({
				clock,
				form: step(t, -0.03, 0.08),
				opacity: 1 - step(t, 0.96, 1),
				spirit: 0.35 * (1 - step(t, 0, 0.1)) + 0.05,
				heat: 0.3,
			});
			// Venom drips from its mouth and stays over its track.
			for (let i = 0; i < 16; i++) {
				const f = fract(hash(i + 9 * k) + clock * 1.3),
					p = line[Math.floor(f * 14)];
				clouds.add(
					v(
						p.x + 0.3 * (hash(i + 2) - 0.5),
						p.y + 0.1 + 0.35 * f,
						p.z + 0.3 * (hash(i + 4) - 0.5),
					),
					0.16 + 0.3 * f,
					i % 3 ? look.tint : look.hot,
					0.5 * (1 - f) * form,
					{ fire: 0.7, seed: hash(i + 5), spin: i },
				);
			}
			for (const hand of [-1, 1])
				streams.add(
					line.slice(2, 22).map((p) => beside(p, way, 0, 0.06, 0.16 * hand)),
					(u) => 0.06 * (1 - u) + 0.006,
					hand > 0 ? look.hot : look.tint,
					0.6 * form,
					0.3 + 0.2 * hand,
				);
			venom({
				at: v(at.x, 0.03, at.z),
				size: 0.95,
				strength: 0.6 * form,
				age: 0.2,
				color: look.tint,
				spin: clock * 0.6,
			});
			return;
		}
		for (const k of [0, 1]) {
			// They strike in turn.
			const beat = fract(clock * 0.75 + k * 0.5),
				strike = bell(beat, 0.5, 0.6, 0.66, 0.85);
			const nose = coil(
				k,
				at,
				way,
				1.1,
				clock * 2.4,
				1.75 + 0.12 * sin(clock * 4 + k),
				strike,
				clock,
			);
			pairOf[k].show({
				clock,
				form,
				opacity: 1,
				spirit: 0.35 * (1 - form) + 0.03,
				heat: 0.1 + 0.3 * strike,
			});
			if (strike > 0.05)
				for (let i = 0; i < 7; i++)
					clouds.add(
						beside(
							nose,
							way,
							0.2 + 0.7 * hash(i) * strike,
							-0.1 + 0.25 * (hash(i + 2) - 0.5),
							0.4 * (hash(i + 4) - 0.5),
						),
						0.12 + 0.16 * hash(i + 6),
						look.hot,
						0.6 * strike,
						{ fire: 0.8, seed: hash(i) },
					);
		}
		mist(at, form, 1.3, clock);
		venom({
			at: v(at.x, 0.03, at.z),
			size: 2.1,
			strength: 0.75 * form,
			age: 0.2,
			color: look.tint,
			spin: clock * 0.6,
		});
		for (let k = 0; k < 4; k++)
			streams.add(
				Array.from({ length: 22 }, (_, i) => {
					const u = i / 21,
						a = k * 1.57 + u * 4.5 + clock * 4.4;
					return v(at.x + 1.35 * cos(a), 0.15 + 0.9 * u, at.z + 1.35 * sin(a));
				}),
				(u) => 0.07 * sin(u * PI) + 0.008,
				k % 2 ? look.hot : look.tint,
				0.55 * form,
				k / 4,
			);
	};
};
