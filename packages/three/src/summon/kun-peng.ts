import { Matrix4, Vector3 } from "three";
import { offset, PI, sin, step } from "../ultimate-palette";
import { course } from "./course";
import { figure, sculpted } from "./figure";
import { birdRig, birdShape } from "./kun-peng-bird";
import { fishRig, fishShape, vertebrae } from "./kun-peng-fish";
import { type Flight, kunPengLight } from "./kun-peng-light";
import { span } from "./kun-peng-wing";
import type { Cast, Summon, SummonStage } from "./stage";

const fishSize = 1.12,
	birdSize = 1.04;
const clamp = (x: number) => Math.max(0, Math.min(1, x));

/** The fish leaps out of the sea behind the caster and tips over at the top. */
function leap({ caster, dir }: Cast) {
	const c = (x: number, y: number, z: number) => offset(caster, dir * x, y, z);
	return course([
		c(-3.3, -3.4, -1.6),
		c(-2.75, -1.5, -1.6),
		c(-2.15, 0.4, -1.55),
		c(-1.5, 2.0, -1.5),
		c(-0.65, 2.95, -1.4),
		c(0.45, 3.3, -1.25),
		c(1.6, 3.05, -1.1),
		c(2.6, 2.3, -1),
	]);
}
/** The bird rises from there, stoops with its talons first and climbs out again. */
function stoop({ caster, target: goal, dir, contested }: Cast) {
	const c = (x: number, y: number, z: number) => offset(caster, dir * x, y, z);
	const g = (x: number, y: number, z: number) => offset(goal, dir * x, y, z);
	const down = [
		c(-0.1, 3.22, -1.32),
		c(0.15, 3.5, -1.15),
		c(1.1, 3.65, -0.8),
		g(-1.75, 2.1, -0.2),
		g(-0.42, 0.55, 0),
	];
	const out = [g(1.1, 0.6, 0), g(2.4, 1.9, -0.5), g(3, 4.4, -1.3)];
	return course(contested ? down : [...down, ...out]);
}

export function kunPeng(stage: SummonStage): Summon {
	const fish = fishRig(),
		bird = birdRig();
	const kun = figure(
			stage.layer,
			sculpted("kun", fishShape),
			fish.names.length,
			{ tint: 0x2a90ff, rim: 0x2f7fc4, relief: fishSize },
		),
		peng = figure(stage.layer, sculpted("peng", birdShape), bird.names.length, {
			tint: 0x4fa4e8,
			rim: 0x8f7a58,
			relief: birdSize,
		});
	const light = kunPengLight(stage);
	const root = new Matrix4(),
		turn = new Matrix4();
	const at = new Vector3(),
		ahead = new Vector3(),
		up = new Vector3(),
		side = new Vector3(),
		spot = new Vector3();
	const blank = () => course([new Vector3(), new Vector3(1, 0, 0)]);
	let rise = blank(),
		dive = blank();
	let top = 0,
		hover = 0,
		hit = 0;
	let key = "";

	/** Distance along the leap: fast out of the water, nearly still at the top. */
	const swum = (t: number) => {
		const u = clamp((t - 0.045) / 0.3);
		return top * (1 - (1 - u) ** 1.9) + 0.5 * clamp((t - 0.3) / 0.12);
	};
	const flown = (t: number) => {
		const u = clamp((t - 0.43) / 0.25);
		return (
			hover * step(t, 0.28, 0.43) +
			(hit - hover) * u * u * (1.8 - 0.8 * u) +
			5.6 * (1 - (1 - clamp((t - 0.68) / 0.32)) ** 1.5)
		);
	};

	/** Set `root` from a place, a way ahead and a pitch and roll of the body. */
	function face(size: number, pitch: number, roll: number) {
		up.set(0, 1, 0).addScaledVector(ahead, -ahead.y).normalize();
		side.crossVectors(ahead, up);
		root
			.makeBasis(ahead, up, side)
			.scale(spot.set(size, size, size))
			.setPosition(at)
			.multiply(turn.makeRotationZ(pitch));
		if (roll) root.multiply(turn.makeRotationX(roll));
	}
	/** Angle of the leap above the horizon, `back` behind the middle of the fish. */
	function slope(d: number, dir: number) {
		rise.at(d + 0.12, spot);
		const { x, y } = spot;
		rise.at(d - 0.12, spot);
		return Math.atan2(y - spot.y, (x - spot.x) * dir);
	}
	function swim(t: number, dir: number) {
		const d = swum(t);
		fish.reset();
		// Every joint of the back follows the arc that the head has already passed.
		let last = slope(d, dir);
		for (const [i, name] of (
			["spine1", "spine2", "spine3", "tail"] as const
		).entries()) {
			const here = slope(d + (vertebrae[i + 1] - vertebrae[0]) * fishSize, dir);
			fish.turn(
				name,
				0.8 * (last - here) + 0.09 * sin(t * 40 - i * 0.9),
				0.17 * sin(t * 34 - i * 0.95) * (0.5 + 0.3 * i),
			);
			last = here;
		}
		const gape = step(t, 0.08, 0.17) * (1 - 0.55 * step(t, 0.25, 0.33));
		fish.turn("head", 0.16 * gape, 0.06 * sin(t * 30));
		fish.turn("jaw", -0.52 * gape);
		// The long fins open like wings before they become wings.
		for (const [name, s] of [
			["finR", 1],
			["finL", -1],
		] as const)
			fish.turn(
				name,
				0.12 * sin(t * 38),
				s * -0.35 * step(t, 0.2, 0.32),
				-s * (0.5 * step(t, 0.16, 0.32) + 0.2 * sin(t * 38 + 0.8)),
			);
	}
	function fly(t: number, flare: number) {
		const unfurl = step(t, 0.3, 0.41);
		const glide = step(t, 0.46, 0.58) * (1 - step(t, 0.625, 0.665));
		const pace = (d: number) => sin((t - 0.375 - d) * PI * 2 * 6);
		const calm = (1 - 0.92 * glide) * (1 - 0.8 * flare);
		const lift =
			0.12 +
			0.52 * pace(0) * calm * unfurl +
			0.55 * (1 - unfurl) +
			1.1 * flare +
			0.38 * glide;
		bird.reset();
		for (const [name, s] of [
			["R", 1],
			["L", -1],
		] as const) {
			const fold = 1 - unfurl;
			bird.turn(
				`shoulder${name}`,
				0.1 * glide + 0.2 * flare,
				s * (0.42 * glide + 0.75 * fold - 0.12 * flare),
				-s * lift,
			);
			bird.turn(
				`elbow${name}`,
				0,
				s * (0.3 * glide - 1.35 * fold),
				-s * (0.24 * pace(0.02) * calm - 0.12 + 0.1 * flare),
			);
			bird.turn(
				`wrist${name}`,
				0,
				s * (0.62 * glide + 1.75 * fold),
				-s * (0.32 * pace(0.04) * calm - 0.08 + 0.16 * flare),
			);
			// The legs trail in the dive, then swing forward with open claws.
			bird.turn(
				`leg${name}`,
				-0.95 * (1 - flare) + 1.15 * flare,
				0,
				-s * 0.12 * flare,
			);
			bird.turn(`foot${name}`, -0.5 * (1 - flare) + 0.55 * flare);
		}
		const cry = step(t, 0.36, 0.39) * (1 - step(t, 0.43, 0.47)) + 0.8 * flare;
		bird.turn("neck", 0.3 * cry * (1 - flare) - 0.12 * glide - 0.4 * flare);
		bird.turn("head", -0.12 * glide - 0.5 * flare + 0.05 * sin(t * 27));
		bird.turn("beak", -0.5 * cry - 0.12 * glide);
		bird.turn(
			"tail",
			-0.1 * pace(0.03) * calm - 0.5 * flare,
			0.06 * sin(t * 21),
		);
		bird.scale("tail", 1, 1, 0.62 + 0.38 * Math.max(1 - glide, flare));
	}

	const flight: Flight = {
		at,
		ahead,
		fish: (t) => rise.at(swum(t), new Vector3()),
		bird: (t) => dive.at(flown(t), new Vector3()),
		tips: [new Vector3(), new Vector3()],
	};
	return (cast) => {
		const { t, caster, target: goal, dir, contested, clock, opacity } = cast;
		const next = [...caster, ...goal, dir, contested].join();
		if (next !== key) {
			key = next;
			rise = leap(cast);
			dive = stoop(cast);
			top = rise.nearest(offset(caster, dir * -0.1, 3.22, -1.32));
			hover = dive.nearest(offset(caster, dir * 0.15, 3.5, -1.15));
			hit = dive.nearest(offset(goal, dir * -0.42, 0.55, 0));
		}
		// One shape melts into the other at the top of the leap.
		const change = step(t, 0.285, 0.365);
		const leave = contested ? step(t, 0.68, 0.76) : step(t, 0.82, 0.965);
		if (change < 1) {
			rise.at(swum(t), at);
			rise
				.at(swum(t) + 0.4, ahead)
				.sub(at)
				.normalize();
			swim(t, dir);
			face(fishSize, 0, 0.3 * sin(t * 13));
			fish.apply(root, kun);
			kun.show({
				clock,
				form: step(t, 0.05, 0.11) * (1 - change),
				opacity,
				spirit: 0.08 + 0.5 * change,
				heat: 0,
				flash: 0.55 * step(t, 0.27, 0.35),
			});
		}
		if (change > 0) {
			const d = flown(t);
			const flare = step(t, 0.622, 0.67) * (1 - step(t, 0.7, 0.8));
			dive.at(d, at);
			dive
				.at(d + 0.45, ahead)
				.sub(at)
				.normalize();
			// It hangs level over the seal before it tips into the stoop.
			const tip = step(t, 0.42, 0.52);
			ahead.lerp(spot.set(dir * 0.94, 0.26, -0.12), 1 - tip).normalize();
			face(birdSize, 0.72 * flare, 0.5 * sin(tip * PI) * (1 - flare));
			fly(t, flare);
			bird.apply(root, peng);
			peng.show({
				clock,
				form: step(t, 0.29, 0.37) * (1 - leave),
				opacity,
				spirit:
					0.03 + 0.4 * (1 - step(t, 0.31, 0.38)) + 0.5 * step(t, 0.78, 0.92),
				heat: 0.3 * step(t, 0.5, 0.62) * (1 - step(t, 0.7, 0.8)),
				flash:
					0.8 * (1 - step(t, 0.32, 0.38)) +
					0.5 * step(t, 0.664, 0.68) * (1 - step(t, 0.685, 0.74)),
			});
			const [x, y, z] = span.tip;
			flight.tips[0].copy(bird.locate("wristR", x - 0.6, y, z + 1.3));
			flight.tips[1].copy(bird.locate("wristL", x - 0.6, y, -z - 1.3));
		}
		light(cast, flight);
	};
}
