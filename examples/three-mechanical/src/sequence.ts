// A short scripted run of a contraption. The script stands for the event stream of a game: every event has a key,
// a time and world data. The timeline plays it, and seeks rebuild the picture around the new time.
import {
	impactResponse,
	type ParticleStage,
	PresentationTimeline,
} from "@genavfx/core";
import type { MechanicalEffects } from "@genavfx/three/mechanical";
import { CylinderGeometry, Group, MathUtils, Vector3 } from "three";
import { trace } from "./effects-field";
import {
	ball,
	bell,
	cable,
	coil,
	fan,
	freeProps,
	horseshoe,
	mirror,
	part,
	plate,
	type Triple,
	tank,
} from "./props";

export const sequenceLength = 9;

type Event =
	| {
			kind: "impact";
			material: "wood" | "metal" | "rubber";
			at: Triple;
			normal: Triple;
			impulse: number;
	  }
	| { kind: "release"; travel: number }
	| { kind: "bell"; at: Triple; intensity: number }
	| { kind: "signal"; path: number }
	| { kind: "splash"; at: Triple; speed: number }
	| { kind: "goal"; at: Triple };

const spring: Triple = [-2.4, 0, 0];
const chime: Triple = [-0.35, 2.55, 0];
const water: Triple = [2.6, 0.55, 0];
const cup: Triple = [3.7, 0.3, 0];
/** Where the ball is: seconds, position and the height of the hop to the next place. */
const route: [time: number, at: Triple, hop: number][] = [
	[0, [-3.4, 3, 0], 0],
	[0.6, [-3.4, 1.28, 0], 0.35],
	[1.4, [-2.4, 0.98, 0], 0],
	[2, [-2.4, 0.6, 0], 0],
	[2.12, [-2.4, 0.98, 0], 0.9],
	[2.9, [-0.55, 2.35, 0], 0.15],
	[3.6, [0.3, 1.38, 0], 0.5],
	[4.4, [1.3, 1.08, 0], 0.7],
	[5.4, [2.6, 0.55, 0], 0],
	[5.9, [2.6, 0.2, 0], 0],
	[6.5, [2.75, 0.55, 0], 1],
	[7.4, [3.7, 0.5, 0], 0],
	[sequenceLength, [3.7, 0.5, 0], 0],
];
const signals: Triple[][] = [
	[
		[-0.35, 2.2, -0.6],
		[-0.35, 1.9, -0.6],
		[0.9, 1.9, -0.6],
	],
	[
		[0.9, 1.9, -0.6],
		[0.9, 2.6, -0.6],
		[1.5, 2.6, -0.6],
	],
	[
		[0.9, 1.9, -0.6],
		[0.9, 0.4, -0.6],
		[-1.5, 0.4, -0.6],
	],
];
const script: { time: number; event: Event }[] = [
	{
		time: 0.6,
		event: {
			kind: "impact",
			material: "wood",
			at: [-3.4, 1.12, 0],
			normal: [0.2, 1, 0],
			impulse: 6,
		},
	},
	{ time: 2.05, event: { kind: "release", travel: 0.38 } },
	{ time: 2.9, event: { kind: "bell", at: chime, intensity: 0.8 } },
	{ time: 2.95, event: { kind: "signal", path: 0 } },
	{
		time: 3.6,
		event: {
			kind: "impact",
			material: "metal",
			at: [0.3, 1.22, 0],
			normal: [0, 1, 0],
			impulse: 5,
		},
	},
	{ time: 3.65, event: { kind: "signal", path: 1 } },
	{ time: 3.65, event: { kind: "signal", path: 2 } },
	{
		time: 4.4,
		event: {
			kind: "impact",
			material: "rubber",
			at: [1.3, 0.92, 0],
			normal: [0, 1, 0],
			impulse: 7,
		},
	},
	{ time: 5.4, event: { kind: "splash", at: water, speed: 5.5 } },
	{ time: 7.45, event: { kind: "goal", at: [3.7, 0.8, 0] } },
];

function place(time: number): Triple {
	const t = Math.min(sequenceLength, Math.max(0, time));
	let i = 0;
	while (i < route.length - 2 && route[i + 1][0] <= t) i++;
	const [from, a, hop] = route[i];
	const [to, b] = route[i + 1];
	const share = (t - from) / (to - from);
	// The first piece is a fall from rest.
	const along = i ? share : share * share;
	return [
		a[0] + (b[0] - a[0]) * along,
		a[1] + (b[1] - a[1]) * along + 4 * hop * share * (1 - share),
		0,
	];
}

export function createSequence(
	stage: ParticleStage,
	effects: MechanicalEffects,
	seed: () => number,
) {
	const group = new Group();
	const wood = plate("#c68d55", 0.9);
	wood.position.set(-3.4, 1.05, 0);
	wood.rotation.z = -0.2;
	const steel = plate("#aab8c8", 0.7);
	steel.position.set(0.3, 1.15, 0);
	const rubber = plate("#e26d5a", 0.7);
	rubber.position.set(1.3, 0.85, 0);
	const spiral = coil(0.24, 5);
	spiral.position.set(...spring);
	const lid = part(new CylinderGeometry(0.3, 0.3, 0.07, 28), "#e07a4f");
	const chimes = bell();
	chimes.position.set(...chime);
	chimes.scale.setScalar(0.7);
	const pool = tank(1.3, 0.55);
	pool.position.set(...water);
	const goal = part(
		new CylinderGeometry(0.32, 0.22, 0.5, 28, 1, true),
		"#d8483f",
		[cup[0], cup[1], 0],
	);
	const { group: machine, blades } = fan(0.3);
	machine.position.set(1.7, 2.6, 0);
	const magnet = horseshoe();
	magnet.scale.setScalar(0.7);
	magnet.position.set(-1.85, 0.4, 0);
	const glass = mirror();
	glass.position.set(-1.6, 1.5, -0.3);
	const body = ball(0.16, "#ff9f6b");
	group.add(
		wood,
		steel,
		rubber,
		spiral,
		lid,
		chimes,
		pool,
		goal,
		machine,
		magnet,
		glass,
		body,
		...signals.map((path) => cable(path)),
	);

	const coilHandle = effects.spring({
		parent: lid,
		position: [0, 0.05, 0],
		radius: 0.4,
		stroke: 0.4,
	});
	const trail = effects.trail({
		minSpeed: 2,
		color: "#fff1b8",
		endColor: "#ff9f6b",
		width: 0.24,
	});
	const air = effects.airflow({
		parent: machine,
		length: 1.9,
		width: 0.5,
		angle: 0.12,
		ribbons: 9,
	});
	const field = effects.magnet({ from: magnet, to: null, arcs: 3 });
	const beam = effects.beam({ width: 0.035 });
	const wake = effects.wake({ scale: 0.8, seed: 3 });
	const compression = (t: number) =>
		t < 1.4 ? 0 : t < 2 ? ((t - 1.4) / 0.6) * 0.38 : 0;

	/** Handles read the state of the "game" at a time. */
	function follow(t: number, seconds: number) {
		const at = place(t);
		body.position.set(...at);
		trail.moveTo(at);
		const press = compression(t);
		spiral.scale.y = 0.78 - press;
		lid.position.set(spring[0], 0.8 - press, 0);
		coilHandle.setTravel(press);
		blades.rotation.x += seconds * 14;
		if (t > 4 && t < 6.6) air.start();
		else air.stop();
		field.setEndpoints(magnet, t > 0.7 && t < 2 ? at : null);
		const angle = MathUtils.degToRad(-6 + Math.sin(t * 0.8) * 8);
		glass.rotation.z = angle;
		beam.setPoints(
			trace(new Vector3(-2.9, 2.5, -0.3), glass.position.clone(), angle),
		);
		const wet = t > 5.4 && t < 6.5;
		wake.set(wet ? [at[0], water[1], 0] : null, 0.5, 2);
		chimes.rotation.z =
			t > 2.9 ? Math.exp(-(t - 2.9) * 2) * Math.sin((t - 2.9) * 17) * 0.25 : 0;
	}
	function play(event: Event, moment: { seed: number }) {
		const mixed = (moment.seed + seed()) >>> 0;
		switch (event.kind) {
			case "impact":
				effects.impact({
					point: event.at,
					normal: event.normal,
					response: impactResponse(event.material, event.impulse),
					seed: mixed,
				});
				break;
			case "release":
				coilHandle.release(event.travel, mixed);
				break;
			case "bell":
				effects.bell({
					point: event.at,
					axis: [0, 0.75, 0.65],
					intensity: event.intensity,
					scale: 0.6,
					seed: mixed,
				});
				break;
			case "signal":
				effects.pulse({
					points: signals[event.path].map(([x, y, z]) => [x, y, z + 0.07]),
					duration: 0.65,
					color: "#8ff0c8",
				});
				break;
			case "splash":
				effects.splash({
					point: event.at,
					speed: event.speed,
					scale: 0.8,
					seed: mixed,
				});
				break;
			case "goal":
				effects.goal({ point: event.at, scale: 0.55, seed: mixed });
		}
	}
	const timeline = new PresentationTimeline<Event>(
		{
			clear() {
				stage.clear();
				effects.clear();
			},
			advance(seconds) {
				follow(timeline.time + seconds, seconds);
				effects.update(seconds);
				stage.update(seconds);
			},
		},
		play,
	);
	let runs = 0;
	function restart() {
		const run = `run-${++runs}`;
		timeline.begin(run);
		// A game would submit its events while it simulates. Sending one twice changes nothing.
		for (let pass = 0; pass < 2; pass++)
			for (const [i, { time, event }] of script.entries())
				timeline.submit(`${run}:${i}`, event, { time });
	}
	restart();
	return {
		group,
		timeline,
		restart,
		dispose() {
			for (const handle of [coilHandle, trail, air, field, beam, wake])
				handle.dispose();
			freeProps(group);
		},
	};
}
