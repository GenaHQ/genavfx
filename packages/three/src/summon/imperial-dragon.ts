import { Matrix4, Vector3 } from "three";
import { offset, PI, sin, step } from "../ultimate-palette";
import { course, frames } from "./course";
import { figure, sculpted } from "./figure";
import {
	bones,
	dragonShape,
	legs,
	length,
	shin,
	spine,
	thigh,
} from "./imperial-dragon-body";
import { dragonLight } from "./imperial-dragon-light";
import type { Cast, Summon, SummonStage } from "./stage";

/** World size of one unit of the resting shape. The head is about that long. */
export const size = 0.74;

/** Out of the ground behind the caster, round them, then down through the target and away. */
function route({ caster, target, dir, contested }: Cast) {
	const c = (x: number, y: number, z: number) => offset(caster, dir * x, y, z);
	const t = (x: number, y: number, z: number) => offset(target, dir * x, y, z);
	const points = [
		c(-1.35, -1.6, -1.35),
		c(-1.45, 0.4, -1.55),
		c(-0.35, 1.45, -1.75),
		c(1.15, 2.0, -0.95),
		c(1.1, 2.6, 0.75),
		c(-0.45, 2.95, 1.25),
		c(-1.55, 3.25, -0.1),
		c(-0.75, 3.62, -1.35),
		c(0.75, 3.55, -0.85),
		t(-1.5, 1.45, -0.12),
		target.clone(),
	];
	const exit = [
		t(1.35, -0.42, 0.3),
		t(2.45, 0.35, -0.55),
		t(2.0, 1.75, -1.65),
		t(0.2, 2.8, -1.7),
		t(-1.6, 3.6, -0.9),
	];
	// Two rival forms stop at the point where they meet.
	return course(contested ? points : [...points, ...exit]);
}

export function imperialDragon(stage: SummonStage): Summon {
	const body = figure(
		stage.layer,
		sculpted("imperial dragon", dragonShape),
		bones.count,
		{ tint: 0xff7a1a, rim: 0xffd488, relief: size },
	);
	const light = dragonLight(stage);
	const line = Array.from({ length: spine }, () => new Vector3());
	const nodes = line.map(() => new Matrix4());
	const skin = new Matrix4(),
		part = new Matrix4(),
		turn = new Matrix4(),
		skull = new Matrix4();
	const ahead = new Vector3();
	let path = course([new Vector3(), new Vector3(1, 0, 0)], 1);
	let hit = 0;
	let key = "";

	/** Distance of the skull from the start of the path. */
	function progress(t: number) {
		const coil = Math.max(2, hit - 4.1);
		const charge = 0.45 + (coil - 0.45) * (0.43 * t + 0.82 * step(t, 0, 0.45));
		const u = Math.max(0, Math.min(1, (t - 0.4) / 0.28));
		const strike = charge + (hit - charge) * u * u * (2.2 - 1.2 * u);
		return strike + 7.4 * (1 - (1 - Math.max(0, (t - 0.68) / 0.32)) ** 1.8);
	}
	/** Turn the current skin about a joint of the resting shape. */
	function bend(x: number, y: number, z: number, pitch: number, roll = 0) {
		skin
			.multiply(part.makeTranslation(x, y, z))
			.multiply(turn.makeRotationX(roll))
			.multiply(turn.makeRotationZ(pitch))
			.multiply(part.makeTranslation(-x, -y, -z));
	}
	function swim(t: number, head: number) {
		for (const [i, p] of line.entries()) {
			const u = i / (spine - 1);
			const d = head - u * length * size;
			path.at(d, p);
			path
				.at(d + 0.2, ahead)
				.sub(p)
				.normalize();
			const loose = step(u, 0.04, 0.3) * step(d, 0, 1.5);
			const wave = 0.2 * loose * sin(d * 1.75 - t * 21);
			p.x -= ahead.z * wave;
			p.z += ahead.x * wave;
			p.y += 0.12 * loose * sin(d * 1.2 - t * 17 + 1);
		}
		frames(line, nodes, (i) => {
			const d = head - (i / (spine - 1)) * length * size;
			return size * step(d, -1.4, 0.1);
		});
		for (const [i, node] of nodes.entries())
			body.set(
				i,
				skin.multiplyMatrices(
					node,
					part.makeTranslation((length * i) / (spine - 1), 0, 0),
				),
			);
	}
	function roar(t: number, head: number) {
		// The head leads the first joint and looks where the path goes next.
		path.at(head + 0.7, ahead);
		frames([ahead, line[0], line[1]], [turn, skull], () => size);
		skull.setPosition(line[0]).multiply(turn.makeRotationZ(0.08 * sin(t * 26)));
		body.set(bones.head, skull);
		// It roars over the caster, gapes in the dive and bites on contact.
		const gape =
			0.12 +
			0.5 * step(t, 0.2, 0.3) * (1 - step(t, 0.34, 0.4)) +
			0.78 * step(t, 0.43, 0.55) * (1 - step(t, 0.655, 0.69)) +
			0.55 * step(t, 0.74, 0.8);
		skin.copy(skull);
		bend(-0.05, -0.08, 0, -gape);
		body.set(bones.jaw, skin);
	}
	function paddle(t: number) {
		const strike = step(t, 0.44, 0.62) * (1 - step(t, 0.7, 0.82));
		for (const [i, { at, side }] of legs.entries()) {
			const joint = Math.round(at * (spine - 1));
			const front = i < 2;
			const x = -length * at,
				z = side * 0.2;
			skin
				.copy(nodes[joint])
				.multiply(part.makeTranslation((length * joint) / (spine - 1), 0, 0));
			const swing =
				-0.75 + 0.42 * sin(t * 19 + i * 2.4) + (front ? 1.95 * strike : 0);
			bend(x, -0.1, z, swing, -side * (0.42 - 0.2 * strike));
			body.set(bones.leg(i), skin);
			const knee = (front ? 0.95 : -0.6) + 0.35 * sin(t * 19 + i * 2.4 + 1.1);
			bend(x, -0.1 - thigh, z, knee - 0.5 * strike);
			body.set(bones.leg(i) + 1, skin);
			bend(x, -0.1 - thigh - shin, z, -0.75 + 1.15 * strike);
			body.set(bones.leg(i) + 2, skin);
		}
	}
	return (cast) => {
		const { t, caster, target, dir, contested } = cast;
		const next = [...caster, ...target, dir, contested].join();
		if (next !== key) {
			key = next;
			path = route(cast);
			hit = path.nearest(target) - 0.92 * size;
		}
		const head = Math.min(progress(t), contested ? hit : path.length + 9);
		swim(t, head);
		roar(t, head);
		paddle(t);
		const leave = contested ? step(t, 0.68, 0.76) : step(t, 0.84, 0.985);
		body.show({
			clock: cast.clock,
			form: step(t, 0.02, 0.12) * (1 - leave),
			opacity: cast.opacity,
			spirit: 0.12 + 0.5 * (1 - step(t, 0.06, 0.3)) + 0.5 * step(t, 0.8, 0.95),
			heat: 0.5 * step(t, 0.42, 0.6) * (1 - step(t, 0.72, 0.85)),
			flash: step(t, 0.66, 0.68) * (1 - step(t, 0.68, 0.75)),
		});
		light(cast, line, nodes, path.at(head + 1.75 * size), PI * 2);
	};
}
