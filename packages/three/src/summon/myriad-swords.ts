import { Matrix4, Vector3 } from "three";
import { hash, offset, orbit, PI, sin, step } from "../ultimate-palette";
import { celestialSword } from "./celestial-sword";
import { figure, sculpted, swarm } from "./figure";
import { swordLight } from "./myriad-swords-light";
import { Sculpt } from "./sculpt";
import type { Cast, Summon, SummonStage } from "./stage";

/** Radius, number of swords and turning speed of every ring. */
const rings = [
	[1.05, 60, 1],
	[1.62, 96, -0.72],
	[2.2, 132, 0.52],
	[2.72, 72, -0.4],
] as const;
export const swordCount = rings.reduce((sum, [, count]) => sum + count, 0);
const slots = rings.flatMap(([radius, count, speed], ring) =>
	Array.from({ length: count }, (_, k) => ({
		radius,
		ring,
		angle: (k / count) * PI * 2,
		speed,
	})),
);

const shape = (fine: boolean) => () => {
	const s = new Sculpt();
	celestialSword(s, { fine });
	return s.build();
};
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const clamp = (u: number) => Math.max(0, Math.min(1, u));

/** Centre of the sword wheel, behind and above the caster. */
export const wheelCenter = ({ caster, dir }: Cast) =>
	offset(caster, -dir * 1.05, 2.72, -0.65);

export function myriadSwords(stage: SummonStage): Summon {
	const look = { tint: 0x5fb6ff, rim: 0xd6efff };
	const blades = swarm(
		stage.layer,
		sculpted("small celestial sword", shape(false)),
		swordCount,
		look,
	);
	const great = figure(
		stage.layer,
		sculpted("celestial sword", shape(true)),
		1,
		{ ...look, relief: 2.4 },
	);
	const light = swordLight(stage);
	const matrix = new Matrix4(),
		size = new Vector3();
	const [x, y, z] = [new Vector3(), new Vector3(), new Vector3()];

	/** Matrix of a sword that points along `heading`, rolled about its own axis. */
	function aimed(p: Vector3, heading: Vector3, scale: number, roll: number) {
		x.copy(heading).normalize();
		y.set(0, 1, 0);
		if (Math.abs(x.y) > 0.98) y.set(1, 0, 0);
		z.crossVectors(x, y).normalize();
		y.crossVectors(z, x);
		const [c, s] = [Math.cos(roll), Math.sin(roll)];
		const [ux, uy, uz] = [y.x, y.y, y.z];
		y.multiplyScalar(c).addScaledVector(z, s);
		z.multiplyScalar(c).addScaledVector(size.set(ux, uy, uz), -s);
		return matrix
			.makeBasis(x, y, z)
			.scale(size.set(scale, scale, scale))
			.setPosition(p);
	}

	/** Every sword rises, joins the wheel, streams at the enemy and stays in the ground. */
	function sword(i: number, cast: Cast, center: Vector3) {
		const { t, caster, target: goal, foot, dir, contested, miss } = cast;
		const { radius, ring, angle, speed } = slots[i];
		const [h, k] = [hash(i), hash(i + 517)];
		const rise = 0.02 + 0.13 * h;
		if (t < rise) return;
		// The wheel faces the enemy, half turned to the viewer.
		const a = angle + speed * t * 7;
		const open = step(t, 0.17 + 0.04 * ring, 0.33 + 0.02 * ring);
		const r = radius * (0.35 + 0.65 * open);
		const across = offset(center, 0, 0);
		const [c, s] = [Math.cos(a), Math.sin(a)];
		across.x += -dir * 0.72 * r * s;
		across.y += r * c;
		across.z += 0.69 * r * s;
		const outward = new Vector3(-dir * 0.72 * s, c, 0.69 * s);
		// Out of the ground round the caster.
		const birth = orbit(caster, i * 2.4, 0.55 + 1.9 * k, 0);
		const up = clamp((t - rise) / 0.13);
		birth.y = caster.y + lerp(-0.75, 0.6 + 2.2 * h, up * (2 - up));
		const join = step(t, 0.13 + 0.09 * h, 0.27 + 0.05 * h);
		const p = birth.lerp(across, join);
		const heading = new Vector3(0, 1, 0).lerp(outward, join);
		// The point turns to the enemy before the sword leaves.
		const order = (ring * 0.22 + 0.34 * ((angle / (PI * 2) + 0.25) % 1)) / 1.0;
		const leave = 0.44 + 0.135 * order + 0.012 * k;
		const aimIn = step(t, leave - 0.07, leave);
		heading.normalize().lerp(size.copy(goal).sub(p).normalize(), aimIn);
		let scale = 0.66 * step(t, rise, rise + 0.05);
		let roll = angle + t * 4;
		const u = clamp((t - leave) / 0.225);
		if (u > 0) {
			// Everything pours through one gate ahead of the caster, wound as a rope.
			const gate = offset(caster, dir * 0.75, 2.35, -0.1);
			const wound = 0.46 * sin(PI * u) ** 0.8 * (0.45 + 0.75 * k);
			const turn = i * 2.4 + u * 7;
			const path = (g: number, out: Vector3) => {
				const n = 1 - g;
				return out
					.copy(p)
					.multiplyScalar(n * n)
					.addScaledVector(gate, 2 * n * g)
					.addScaledVector(goal, g * g);
			};
			const g = u ** 1.25;
			const now = path(g, new Vector3());
			heading.copy(path(Math.min(1, g + 0.02), size)).sub(now);
			if (g > 0.985) heading.copy(goal).sub(gate);
			now.y += wound * Math.cos(turn);
			now.z += wound * Math.sin(turn);
			p.copy(now);
			roll += u * 9;
		}
		const landed = clamp((t - leave - 0.225) / 0.055);
		if (u >= 1) {
			if (contested) {
				// The rival force scatters the stream.
				const away = 1.9 * landed * (0.4 + h);
				const b = i * 2.4;
				p.add(
					size.set(-dir * away * 0.5, away * Math.cos(b), away * Math.sin(b)),
				);
				heading.set(-dir * 0.4, Math.cos(b), Math.sin(b));
				scale *= 1 - landed;
			} else {
				// It passes through and stands in the ground round the enemy.
				const b = i * 2.4;
				const far = 0.55 + 2.1 * Math.sqrt(k);
				const rest = orbit(foot, b, far, 0.47 * scale + 0.04 * h);
				if (miss) rest.x += dir * 1.2;
				const lean = new Vector3(0.34 * Math.cos(b), -1, 0.34 * Math.sin(b));
				rest.y -= 0.02;
				p.lerp(rest, landed);
				p.y += 0.85 * sin(PI * landed) * (0.3 + h);
				heading.normalize().lerp(lean.normalize(), step(landed, 0.2, 1));
				p.y +=
					0.02 *
					sin((t - leave) * 400) *
					step(landed, 0.9, 1) *
					(1 - step(t, leave + 0.29, leave + 0.33));
			}
		}
		// The array breaks up one sword after another.
		scale *= 1 - step(t, 0.86 + 0.09 * h, 0.9 + 0.09 * h);
		if (scale > 0.01) blades.add(aimed(p, heading, scale, roll));
	}

	/** The great sword forms over the wheel, dives and stays in the enemy. */
	function master(cast: Cast, center: Vector3) {
		const { t, target: goal, dir, contested } = cast;
		const long = 3;
		const high = offset(
			center,
			dir * 0.55,
			0.4 + 0.5 * step(t, 0.2, 0.4),
			0.45,
		);
		const tipAt = step(t, 0.36, 0.45);
		const u = clamp((t - 0.45) / 0.23) ** 1.9;
		const heading = new Vector3(0, 1, 0).lerp(
			size.copy(goal).sub(high).normalize(),
			tipAt,
		);
		const depth = contested ? 0.76 : 0.52;
		const goalAt = goal
			.clone()
			.addScaledVector(size.copy(goal).sub(high).normalize(), -long * depth);
		const p = high.clone().lerp(goalAt, u);
		p.addScaledVector(
			heading,
			-0.35 * step(t, 0.4, 0.45) * (1 - step(t, 0.45, 0.5)),
		);
		great.set(
			0,
			aimed(p, heading, long, 1.1 + 9 * u + 3 * (1 - step(t, 0.2, 0.44))),
		);
		const leave = contested ? step(t, 0.68, 0.76) : step(t, 0.82, 0.95);
		great.show({
			clock: cast.clock,
			form: step(t, 0.2, 0.38) * (1 - leave),
			opacity: cast.opacity,
			spirit: 0.1 + 0.6 * (1 - step(t, 0.28, 0.42)) + 0.5 * step(t, 0.8, 0.92),
			heat: 0.4 * step(t, 0.44, 0.56) * (1 - step(t, 0.7, 0.8)),
			flash: 0.45 * step(t, 0.66, 0.68) * (1 - step(t, 0.69, 0.76)),
		});
		return { at: p, heading: heading.normalize(), long };
	}
	return (cast) => {
		const { t } = cast;
		const center = wheelCenter(cast);
		center.y += 0.06 * sin(t * 15);
		blades.begin();
		for (let i = 0; i < swordCount; i++) sword(i, cast, center);
		blades.show({
			clock: cast.clock,
			form: 1,
			opacity: cast.opacity,
			spirit: 0.05 + 0.4 * (1 - step(t, 0.1, 0.3)) + 0.5 * step(t, 0.84, 0.94),
			heat: 0.16 * step(t, 0.42, 0.55) * (1 - step(t, 0.74, 0.86)),
		});
		light(cast, center, master(cast, center));
	};
}
