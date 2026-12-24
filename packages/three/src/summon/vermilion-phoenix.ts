import { Matrix4, Vector3 } from "three";
import { cos, offset, PI, sin, step } from "../ultimate-palette";
import { course } from "./course";
import { figure, sculpted } from "./figure";
import type { Cast, Summon, SummonStage } from "./stage";
import { phoenixRig, phoenixShape } from "./vermilion-phoenix-body";
import { phoenixLight } from "./vermilion-phoenix-light";

const size = 0.92;

/** Up out of the fire behind the caster, a swoop through the enemy, and a climb. */
function route({ caster, target: goal, dir, contested }: Cast) {
	const c = (x: number, y: number, z: number) => offset(caster, dir * x, y, z);
	const g = (x: number, y: number, z: number) => offset(goal, dir * x, y, z);
	const rise = [
		c(-1.5, 0.5, -1.15),
		c(-1.35, 1.5, -1.1),
		c(-1.15, 2.55, -0.95),
		c(-0.7, 3.25, -0.75),
		c(0.5, 3.15, -0.45),
		g(-1.7, 1.15, -0.15),
		goal.clone(),
	];
	const climb = [g(1.35, 0.15, 0), g(2.2, 1.5, -0.4), g(2.3, 3.6, -1)];
	return course(contested ? rise : [...rise, ...climb]);
}

export function vermilionPhoenix(stage: SummonStage): Summon {
	const bird = phoenixRig();
	const body = figure(
		stage.layer,
		sculpted("vermilion phoenix", phoenixShape),
		bird.names.length,
		{ tint: 0xff4a18, rim: 0xffc470, relief: size },
	);
	const light = phoenixLight(stage);
	const root = new Matrix4(),
		roll = new Matrix4();
	const at = new Vector3(),
		ahead = new Vector3(),
		up = new Vector3(),
		side = new Vector3();
	let path = course([new Vector3(), new Vector3(1, 0, 0)], 1);
	let hit = 0,
		hover = 0;
	let key = "";

	function progress(t: number) {
		const u = Math.max(0, Math.min(1, (t - 0.43) / 0.25));
		const lift = hover * step(t, 0.02, 0.4);
		return (
			lift +
			(hit - hover) * u * u * (1.9 - 0.9 * u) +
			5.4 * (1 - (1 - Math.max(0, (t - 0.68) / 0.32)) ** 1.6)
		);
	}
	function flap(t: number) {
		// One slow beat while it hovers, a hard stroke at release, then a fast glide.
		const unfurl = step(t, 0.04, 0.27);
		const glide = step(t, 0.47, 0.6) * (1 - step(t, 0.68, 0.76));
		const beat =
			sin((t - 0.12) * PI * 2 * (t < 0.42 ? 5.2 : 6.4)) * (1 - 0.86 * glide);
		const raise = 0.2 + 0.5 * beat * (0.5 + 0.5 * unfurl) + 0.5 * (1 - unfurl);
		bird.reset();
		for (const [name, s] of [
			["R", 1],
			["L", -1],
		] as const) {
			const lag = (d: number) =>
				sin((t - 0.12 - d) * PI * 2 * (t < 0.42 ? 5.2 : 6.4));
			const fold = 1 - unfurl;
			bird.turn(
				`shoulder${name}`,
				0.16 * glide,
				s * (0.42 * glide + 0.7 * fold),
				-s * raise,
			);
			bird.turn(
				`elbow${name}`,
				0,
				s * (0.24 * glide - 1.35 * fold),
				-s * (0.24 * lag(0.025) * (1 - glide) - 0.1),
			);
			bird.turn(
				`wrist${name}`,
				0,
				s * (0.5 * glide + 1.7 * fold),
				-s * (0.34 * lag(0.05) * (1 - glide) - 0.06),
			);
		}
		// The neck draws back, then points at the enemy.
		const coil = step(t, 0.22, 0.4) * (1 - step(t, 0.42, 0.52));
		bird.turn("neck", 0.35 * coil - 0.55 * glide);
		bird.turn("throat", -0.12 * coil - 0.42 * glide);
		bird.turn("head", -0.25 * coil + 0.62 * glide + 0.07 * sin(t * 23));
		const cry = step(t, 0.24, 0.31) * (1 - step(t, 0.37, 0.41));
		bird.turn("beak", -0.6 * cry - 0.5 * glide);
		bird.turn("rump", 0.08 * beat);
		for (const [i, name] of (
			["tail1", "tail2", "tail3", "tail4"] as const
		).entries())
			bird.turn(
				name,
				0.15 * sin(t * 15 - i * 0.95) + 0.08 * (1 - glide),
				0.13 * cos(t * 11 - i * 0.8),
			);
		bird.turn("legs", -1.15 + 1.9 * glide);
	}
	return (cast) => {
		const { t, caster, target: goal, dir, contested } = cast;
		const next = [...caster, ...goal, dir, contested].join();
		if (next !== key) {
			key = next;
			path = route(cast);
			hit = path.nearest(goal) - 0.95 * size;
			hover = path.nearest(offset(caster, dir * -0.75, 3.2, -0.77));
		}
		const d = Math.min(progress(t), contested ? hit : path.length + 9);
		path.at(d, at);
		path
			.at(d + 0.5, ahead)
			.sub(at)
			.normalize();
		// It hovers upright and levels out along the path as it dives.
		const dive = step(t, 0.41, 0.52);
		ahead.lerp(side.set(dir * 0.86, 0.42, 0), 1 - dive).normalize();
		up.set(0, 1, 0).addScaledVector(ahead, -ahead.y).normalize();
		side.crossVectors(ahead, up);
		root
			.makeBasis(ahead, up, side)
			.scale(new Vector3(size, size, size))
			.setPosition(at.x, at.y + 0.08 * sin(t * 30) * (1 - dive), at.z)
			.multiply(roll.makeRotationX(0.35 * sin(dive * PI)));
		flap(t);
		bird.apply(root, body);
		const leave = contested ? step(t, 0.68, 0.76) : step(t, 0.82, 0.975);
		body.show({
			clock: cast.clock,
			form: step(t, 0.05, 0.2) * (1 - leave),
			opacity: cast.opacity,
			spirit: 0.1 + 0.6 * (1 - step(t, 0.12, 0.3)) + 0.5 * step(t, 0.78, 0.92),
			heat: 0.65 * step(t, 0.44, 0.58) * (1 - step(t, 0.72, 0.85)),
			flash: step(t, 0.66, 0.68) * (1 - step(t, 0.68, 0.75)),
		});
		light(cast, bird);
	};
}
