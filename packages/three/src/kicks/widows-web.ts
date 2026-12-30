import { Matrix4, type Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { figure, rig, swarm } from "../summon/figure";
import { fang } from "../summon/imperial-dragon-head";
import { pair, Sculpt } from "../summon/sculpt";
import { ramp, surface } from "../summon/sculpt-brush";
import { legJoints, type LegPlan, legShapes, scuttle } from "./eight-legs";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, kickLight, stand, v } from "./kick-kit";
import { web } from "./kick-marks";

const look: KickLook = {
	tint: 0xb79bff,
	hot: 0xdccbff,
	rim: 0xeee4ff,
	petals: 8,
};
const glassy = ramp(0x35206b, 0x7a52d8, 0xc7b0ff, 0xffffff);
const radius = 6.5;
const plan: LegPlan = {
	hip: (i) => [0.24 - 0.15 * i, 0.5, 0.17],
	knee: (i) => [0.68 - 0.44 * i, 1.12, 0.72],
	foot: (i) => [1.12 - 0.76 * i, 0.02, 1.32],
	thick: 0.042,
};
const skeleton = () =>
	rig({
		body: { at: [0, 0.5, 0] },
		rear: { parent: "body", at: [-0.24, 0.52, 0] },
		...legJoints(plan),
	});

/** A spider cut out of crystal, with an hourglass on its back. */
function spiderShape() {
	const s = new Sculpt(),
		{ index } = skeleton();
	const facet = (d: Vector3) =>
		0.93 + 0.07 * Math.abs(sin(d.x * 7) * cos(d.y * 6 + d.z * 5));
	s.blob(
		v(0.06, 0.52, 0),
		v(0.34, 0.2, 0.25),
		{
			color: (u) => glassy(0.75 - 0.6 * u),
			gloss: 1,
			glow: 0.22,
			bone: index.body,
		},
		16,
		22,
		facet,
	);
	s.blob(
		v(-0.68, 0.72, 0),
		v(0.52, 0.42, 0.44),
		{
			color: (u) => glassy(0.8 - 0.65 * u),
			gloss: 1,
			glow: 0.26,
			bone: index.rear,
		},
		22,
		30,
		facet,
	);
	// The hourglass.
	for (const way of [1, -1])
		s.leaf(
			{
				base: v(-0.68, 1.145, 0),
				along: v(way, -0.12, 0),
				face: v(0, 1, 0),
				length: 0.3,
				width: 0.16,
				bend: -0.12,
				outline: (u) => u ** 0.8,
				fold: 0.05,
				rows: 8,
				columns: 4,
			},
			{ color: 0xff3a6e, gloss: 1, glow: 1.6, bone: index.rear },
		);
	legShapes(s, plan, index, {
		gloss: 1,
		glow: (u) => 0.18 + 0.5 * u ** 4,
		color: (u) => glassy(0.2 + 0.7 * Math.abs(sin(u * PI))),
	});
	pair(s, () => {
		// Four eyes on each side, the front ones the largest.
		for (const [x, y, z, r] of [
			[0.36, 0.58, 0.065, 0.052],
			[0.3, 0.655, 0.09, 0.034],
			[0.3, 0.57, 0.16, 0.034],
			[0.22, 0.655, 0.15, 0.026],
		] as const)
			s.blob(
				v(x, y, z),
				v(r, r, r),
				{ color: 0xff5a86, glow: 1.8, gloss: 1, bone: index.body },
				8,
				10,
			);
		s.limb(
			[
				[0.32, 0.47, 0.07, 0.05],
				[0.46, 0.44, 0.09, 0.045],
				[0.5, 0.34, 0.085, 0.03],
			],
			{ color: glassy(0.35).clone(), gloss: 1, glow: 0.2, bone: index.body },
			{ rows: 8, sides: 10 },
		);
		s.bound(index.body, () =>
			fang(s, v(0.5, 0.35, 0.085), v(0.45, 0.17, 0.06), 0.022),
		);
	});
	return s.build();
}
/** A bead of dew. */
function dewShape() {
	const s = new Sculpt();
	s.blob(
		v(0, 0.07, 0),
		v(0.07, 0.08, 0.07),
		{ color: 0xf4ecff, pattern: surface.smooth, gloss: 1, glow: 0.7 },
		8,
		12,
	);
	return s.build();
}
const arms = 16,
	rounds = 7;

/** A crystal spider spins a web over the pitch. The ball sticks in it and is drawn to its owner. */
export const widowsWeb: MakeForm = (stage) => {
	const { clouds, streams, mark, layer } = stage;
	const body = skeleton(),
		cover = { tint: look.tint, rim: look.rim };
	const spider = figure(
			layer,
			stage.sculpted("web spider", spiderShape),
			body.names.length,
			cover,
		),
		dew = swarm(
			layer,
			stage.sculpted("web dew", dewShape),
			arms * rounds,
			cover,
		);
	const light = kickLight(stage, look),
		net = mark(web),
		upright = mark(web, { flat: false });
	const root = new Matrix4(),
		bead = new Matrix4();

	function place(
		at: Vector3,
		way: Vector3,
		size: number,
		pitch: number,
		form: number,
		beat: number,
		reach: number,
		clock: number,
		opacity = 1,
	) {
		scuttle(body, beat, reach);
		body.turn("rear", 0.1 * sin(clock * 4));
		body.apply(stand(root, at, way, size, pitch), spider);
		spider.show({
			clock,
			form,
			opacity,
			spirit: 0.08 + 0.35 * (1 - form),
			heat: 0.08,
		});
	}

	return (moment) => {
		const { act, t, clock, at, way, breadth = 1 } = moment,
			wide = radius * breadth;
		light.gather(moment);
		body.reset();
		dew.begin();
		if (act === "gather") {
			// A web hangs in the air behind the player, and the spider lets itself down on a thread.
			const form = bell(t, 0.02, 0.18, 0.47, 0.6);
			if (form < 0.01) return;
			const middle = beside(at, way, -2.9, 1.75);
			upright({
				at: middle,
				size: 2.9,
				strength: 0.95 * form,
				age: step(t, 0, 0.26),
				color: look.tint,
				spin: 0.2,
			});
			const down = step(t, 0.06, 0.32),
				hang = beside(at, way, -2.2, 3.4 - 2.5 * down);
			for (const i of [0, 1, 2, 3] as const)
				for (const [n, side] of [
					["R", 1],
					["L", -1],
				] as const)
					body.turn(
						`hip${n}${i}`,
						0,
						0,
						side * 0.3 * sin(clock * 5 + i + side),
					);
			place(
				hang,
				way,
				1.45,
				-0.5 + 0.2 * sin(clock * 3),
				form,
				clock * 0.9,
				0.35,
				clock,
			);
			streams.add(
				[
					v(hang.x, hang.y + 1, hang.z),
					v(hang.x, hang.y + 3, hang.z),
					v(hang.x, hang.y + 6, hang.z),
				],
				() => 0.025,
				look.hot,
				0.9 * form,
				0.5,
			);
			return;
		}
		if (act === "burst") {
			light.burst(at.clone().setY(0.6), t, 2.2, { fire: 0.4, count: 18 });
			net({
				at: v(at.x, 0.045, at.z),
				size: wide * (1 - 0.75 * step(t, 0, 0.7)),
				strength: 1 - step(t, 0.3, 0.8),
				age: 1,
				color: look.tint,
				spin: 0.3 + 1.6 * t * t,
			});
			return;
		}
		const open = step(t, 0, 0.12),
			gone = 1 - step(t, 0.93, 1);
		const beat = 0.75 + 0.25 * sin(clock * 5);
		net({
			at: v(at.x, 0.045, at.z),
			size: wide,
			strength: gone * beat,
			age: open,
			color: look.tint,
			spin: 0.3,
		});
		for (let i = 0; i < arms * rounds; i++) {
			// Dew where the threads cross.
			const k = i % arms,
				ring = Math.floor(i / arms) + 1,
				u = ring / rounds;
			if (hash(i) > 0.6 || u > open) continue;
			const a = -0.3 + (k * 2 * PI) / arms,
				r = wide * 0.93 * u,
				s =
					(0.7 + 0.8 * hash(i + 3)) * gone * (0.85 + 0.15 * sin(clock * 7 + i));
			dew.add(
				bead
					.makeScale(s, s, s)
					.setPosition(v(at.x + r * cos(a), 0.03, at.z + r * sin(a))),
			);
		}
		dew.show({ clock, form: 1, opacity: 1 });
		// The spider spins from the middle outwards. Then it walks round its web.
		const walk = step(t, 0.1, 0.2),
			round = clock * 0.55,
			r = 4.9 * breadth * walk;
		const spot = v(at.x + r * cos(round), 0.05, at.z + r * sin(round)),
			ahead = walk > 0.02 ? v(-sin(round), 0, cos(round)) : way;
		place(
			spot,
			ahead,
			0.9,
			0,
			bell(t, 0, 0.06, 0.92, 0.99),
			clock * (3 - 1.2 * walk),
			1,
			clock,
		);
		streams.add(
			[
				beside(spot, ahead, -0.95, 0.65),
				beside(spot, ahead, -1.8, 0.15),
				v(
					at.x + (r - 1.4 * breadth) * cos(round - 0.45),
					0.06,
					at.z + (r - 1.4 * breadth) * sin(round - 0.45),
				),
			],
			() => 0.03,
			look.hot,
			0.9 * gone,
			0.2,
		);
		// Threads that anchor the web and shine now and then.
		for (let k = 0; k < arms; k += 2) {
			const a = -0.3 + (k * 2 * PI) / arms,
				glint = fract(clock * 0.7 + k * 0.23);
			streams.add(
				[0, 0.33, 0.66, 1].map((u) =>
					v(
						at.x + (wide * 0.93 * open + 0.5 * u) * cos(a),
						0.05 + 0.75 * u,
						at.z + (wide * 0.93 * open + 0.5 * u) * sin(a),
					),
				),
				(u) => 0.03 * (1 - 0.6 * u),
				look.hot,
				0.75 * gone * open,
				k / arms,
			);
			clouds.add(
				v(at.x + wide * glint * cos(a), 0.12, at.z + wide * glint * sin(a)),
				0.22,
				look.hot,
				0.8 * sin(glint * PI) * gone * open,
				{ fire: 1, seed: k / arms },
			);
		}
		for (let i = 0; i < 20; i++) {
			const a = i * 2.4 + clock * 0.2,
				q = wide * Math.sqrt(hash(i + 4)) * open;
			clouds.add(
				v(at.x + q * cos(a), 0.18 + 0.15 * sin(clock + i), at.z + q * sin(a)),
				0.9 + 0.6 * hash(i),
				look.tint,
				0.1 * gone,
				{ fire: 0.5, seed: hash(i + 1), spin: a },
			);
		}
	};
};
