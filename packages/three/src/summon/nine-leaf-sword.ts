import { Vector3 } from "three";
import { cos, hash, offset, PI, sin, step } from "../ultimate-palette";
import { figure, sculpted, swarm } from "./figure";
import { grassShape, severedStar } from "./nine-leaf-sword-blades";
import { bones, plantShape } from "./nine-leaf-sword-body";
import { plantGrowth } from "./nine-leaf-sword-growth";
import { swordGrassLight } from "./nine-leaf-sword-light";
import { aim } from "./sculpt";
import type { Cast, Summon, SummonStage } from "./stage";

/** Blades of light in the four sweeps, blades of the field and falling stars. */
const flying = 420,
	meadow = 300,
	stars = 17;
const clamp = (u: number) => Math.max(0, Math.min(1, u));

/** Place where the plant breaks out of the ground, behind the caster. */
const rootOf = ({ caster, dir }: Cast) => offset(caster, -dir * 1.2, 0, -0.95);

export function nineLeafSword(stage: SummonStage): Summon {
	const look = { tint: 0x35e685, rim: 0xc8ffe4 };
	const plant = figure(
		stage.layer,
		sculpted("nine-leaf plant", plantShape),
		bones.count,
		{ ...look, relief: 0.45 },
	);
	const grass = sculpted("blade of grass", grassShape);
	const lights = swarm(stage.layer, grass, flying, look);
	const field = swarm(stage.layer, grass, 2 * meadow, look);
	const halves = swarm(
		stage.layer,
		sculpted("severed star", severedStar),
		2 * stars,
		look,
	);
	const grow = plantGrowth(plant);
	const light = swordGrassLight(stage);
	const [up, ahead] = [new Vector3(), new Vector3()];
	const thin = new Vector3();

	/** The middle of a sweep: two wide arcs, one over the top and one along the ground. */
	function sweeps({ target: goal, foot, dir }: Cast, root: Vector3) {
		const from = offset(root, dir * 0.6, 2.3, 0.25);
		const ground = foot.y + 0.2;
		const low = offset(root, dir * 1.6, 0, 1.1);
		const near = offset(goal, -dir * 1.9, 0, 0.35);
		low.y = near.y = ground;
		const guides = [
			[
				offset(root, dir * 1.1, 1.5, -3.1),
				offset(goal, -dir * 1.1, 0.55, -2.9),
			],
			[offset(root, dir * 0.9, 2.1, 3.5), offset(goal, -dir * 1.1, 0.4, 2.9)],
			[offset(root, dir * 1.1, 5.6, 0.1), offset(goal, -dir * 0.35, 4.1, 0.1)],
			[low, near],
		];
		return (group: number, u: number, out: Vector3) => {
			const [a, b] = guides[group];
			const n = 1 - u;
			return out
				.copy(from)
				.multiplyScalar(n * n * n)
				.addScaledVector(a, 3 * n * n * u)
				.addScaledVector(b, 3 * n * u * u)
				.addScaledVector(goal, u * u * u);
		};
	}

	/** A blade leaves its leaf, joins one of four sweeps and cuts through the enemy. */
	function flight(i: number, cast: Cast, sweep: ReturnType<typeof sweeps>) {
		const { t, dir, contested } = cast;
		const group = i % 4;
		const [h, k, m] = [hash(i), hash(i + 311), hash(i + 733)];
		const leave = 0.424 + 0.05 * h;
		const u = clamp((t - leave) / (0.2 + 0.03 * k));
		if (u <= 0) return;
		const low = group === 3;
		// They fill the width of the sweep and close up on the way in.
		const wide = sin(PI * Math.min(1, u * 0.96 + 0.04)) ** 0.7;
		const spread = (g: number, out: Vector3) => {
			sweep(group, g ** 1.12, out);
			const w = wide * (low ? 1.55 : 0.85);
			const e = 1 - g;
			out.x += (k - 0.5) * 0.9 * wide;
			out.y +=
				(m - 0.5) * (low ? 0.24 : 1.25) * w + e * e * (3.2 * k - 1.6) * 0.9;
			out.z += (h - 0.5) * 2 * w + e * e * (m - 0.5) * 1.5;
			return out;
		};
		const p = spread(u, new Vector3());
		spread(Math.min(1, u + 0.02), ahead).sub(p);
		if (u > 0.985) spread(0.95, ahead).sub(p).negate();
		let scale =
			(low ? 0.95 : 0.9) *
			(0.65 + 0.6 * k) *
			step(u, 0, 0.08) *
			(1.15 - 0.3 * u);
		let roll = low ? PI / 2 + 0.3 * (m - 0.5) : m * 6.28 + u * 5;
		const past = clamp((t - leave - 0.2 - 0.03 * k) / (contested ? 0.05 : 0.1));
		if (past > 0) {
			const far = 1 - (1 - past) ** 2;
			ahead.normalize();
			if (contested) {
				// The rival force throws them back to their own side.
				const b = i * 2.4;
				ahead.set(-dir * (0.4 + h), 0.8 * cos(b), 0.8 * sin(b));
			}
			p.addScaledVector(ahead, far * (0.7 + 1.5 * h));
			p.y = Math.max(cast.foot.y + 0.04, p.y - 0.55 * past * past);
			scale *= 1 - past;
			roll += past * 6;
		}
		if (scale < 0.01) return;
		// A blade reaches ahead of its root, and must not pass the point of contact.
		if (contested && past === 0)
			p.addScaledVector(ahead.normalize(), -scale * u);
		up.set(0, cos(roll), sin(roll));
		lights.add(aim(p, ahead, up, scale));
	}

	/** Grass springs up between the two and falls as the low sweep runs through it. */
	function mow(i: number, { t, caster, foot, dir, contested }: Cast) {
		const f = (i + hash(i)) / meadow;
		const end = contested ? -0.3 : 1.25;
		const x =
			caster.x + dir * 0.7 + (foot.x + dir * end - caster.x - dir * 0.7) * f;
		const z = caster.z + (foot.z - caster.z) * f + (hash(i + 41) - 0.5) * 2.9;
		const h = hash(i + 97);
		const start = 0.14 + 0.17 * f + 0.03 * h;
		const tall =
			(0.3 + 0.42 * h * h) *
			step(t, start, start + 0.1) *
			(1 - (contested ? step(t, 0.68, 0.75) : step(t, 0.84 + 0.05 * h, 0.95)));
		if (tall < 0.012) return;
		const wind = 0.16 * sin(t * 24 - f * 9 + h * 2);
		// It bends away just ahead of the blades.
		const cut = 0.5 + 0.165 * f + 0.01 * h;
		const press = 0.7 * step(t, cut - 0.05, cut);
		ahead.set(
			dir * (0.12 + wind + (t < cut ? press : 0.1)),
			1,
			0.5 * (hash(i + 8) - 0.5),
		);
		up.set(cos(i * 2.4), 0.1, sin(i * 2.4));
		const p = new Vector3(x, foot.y - 0.02, z);
		const whole = t < cut;
		field.add(
			aim(p, ahead, up, tall).scale(thin.set(whole ? 1 : 0.3, 1.15, 1.15)),
		);
		const fall = (t - cut) / (0.13 + 0.05 * h);
		if (whole || fall >= 1) return;
		p.x += dir * fall * (contested ? -0.4 : 0.35 + 0.9 * h);
		p.y += 0.3 * tall + fall * (1.7 + 1.4 * h) * (1 - fall) + 0.05;
		p.z += (hash(i + 8) - 0.5) * 1.3 * fall;
		const spin = i + fall * 11;
		ahead.set(cos(spin) * dir, sin(spin), hash(i + 5) - 0.5);
		field.add(aim(p, ahead, up, tall * 0.72 * (1 - fall ** 3)));
	}

	/** Stars that the crossing cut severed come down in halves. */
	function starfall(i: number, { t, target: goal, foot, dir }: Cast) {
		const [h, k] = [hash(i + 12), hash(i + 55)];
		const f = clamp((t - 0.68 - 0.09 * h) / (0.15 + 0.06 * k));
		if (f <= 0) return;
		const from = offset(
			goal,
			2.7 * (hash(i + 23) - 0.5),
			2.2 + 1.2 * k,
			2.4 * (hash(i + 31) - 0.62),
		);
		const land = foot.y + 0.05;
		const part = step(f, 0, 0.7);
		const s =
			(0.13 + 0.14 * k) *
			step(f, 0, 0.1) *
			(1 - step(t, 0.88 + 0.04 * h, 0.97));
		if (s < 0.005) return;
		for (const side of [1, -1]) {
			const p = offset(
				from,
				dir * 0.4 * f - side * sin(i) * 0.14 * part,
				0,
				side * 0.05 * part,
			);
			const drop = f * f * (from.y - land);
			// The halves turn over as they part, and stay where they fall.
			const turn =
				i + 2.6 * f * (h - 0.4) + 0.42 * side * part + (side > 0 ? 0 : PI);
			p.y = Math.max(land, from.y - drop + 0.14 * side * cos(i) * part);
			ahead.set(cos(turn), sin(turn), 0.12 * side);
			up.set(-sin(turn), cos(turn), 0.35);
			halves.add(aim(p, ahead, up, s));
			if (f < 1)
				stage.streams.add(
					Array.from({ length: 6 }, (_, n) =>
						offset(p, -dir * 0.05 * n, 0.03 + (0.02 + 0.13 * f) * n),
					).reverse(),
					(u) => 0.022 + 0.03 * u,
					0xb9ffd6,
					0.7 * (1 - f * f),
					h,
				);
		}
	}

	return (cast) => {
		const { t, clock, opacity, contested, miss } = cast;
		const root = rootOf(cast);
		const curves = grow(cast, root);
		const leave = contested ? step(t, 0.68, 0.76) : step(t, 0.81, 0.96);
		const strike = step(t, 0.405, 0.43) * (1 - step(t, 0.47, 0.56));
		plant.show({
			clock,
			form: step(t, 0.01, 0.07) * (1 - leave),
			opacity,
			spirit:
				0.06 + 0.5 * (1 - step(t, 0.06, 0.24)) + 0.6 * step(t, 0.78, 0.92),
			heat: 0.16 * strike,
			flash: 0.14 * strike,
		});
		const sweep = sweeps(cast, root);
		lights.begin();
		for (let i = 0; i < flying; i++) flight(i, cast, sweep);
		lights.show({
			clock,
			form: 1,
			opacity,
			spirit: 0.32,
			heat: 0.25 * (1 - step(t, 0.7, 0.8)),
		});
		field.begin();
		for (let i = 0; i < meadow; i++) mow(i, cast);
		field.show({ clock, form: 1, opacity, spirit: 0.05, heat: 0.05 });
		halves.begin();
		if (!contested && !miss) for (let i = 0; i < stars; i++) starfall(i, cast);
		halves.show({ clock, form: 1, opacity, spirit: 0.25, heat: 0.4 });
		light(cast, root, curves, sweep);
	};
}
