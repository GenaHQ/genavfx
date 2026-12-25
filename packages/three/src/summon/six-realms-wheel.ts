import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { hash, offset, orbit, PI, step } from "../ultimate-palette";
import { figure, sculpted, swarm } from "./figure";
import {
	frameShape,
	linkShape,
	reach,
	rubbleShape,
	tips,
} from "./six-realms-wheel-frame";
import { heartOf, type Realm, wheelLight } from "./six-realms-wheel-light";
import { berth, realms, worldsShape } from "./six-realms-wheel-worlds";
import type { Cast, Summon, SummonStage } from "./stage";

const { cos, sin, max, min } = Math;
/** World size of one unit of the wheel, and the radius of a world on it. */
const size = 0.9;
const globe = 0.78;
const count = realms.length;
/** Links between two worlds, and splinters in the air. */
const links = 13,
	splinters = 90;
const clamp = (u: number) => max(0, min(1, u));
/** The hole hangs behind its world, which stands out against the shadow. */
const behind = new Vector3(0, 0.6, -1);

export function sixRealmsWheel(stage: SummonStage): Summon {
	const frame = figure(
		stage.layer,
		sculpted("six realms wheel", frameShape),
		1,
		{ tint: 0x9a6bff, rim: 0xffd9a8, relief: size },
	);
	const lands = figure(
		stage.layer,
		sculpted("six realms worlds", worldsShape),
		count,
		{ tint: 0xff9a5c, rim: 0xb9a8d8, relief: globe },
	);
	const chain = swarm(
		stage.layer,
		sculpted("six realms link", linkShape),
		count * links,
		{ tint: 0xffa85a, rim: 0xffe2b0, relief: 0.06 },
	);
	const rubble = swarm(
		stage.layer,
		sculpted("six realms rubble", rubbleShape),
		splinters,
		{ tint: 0xb48cff, rim: 0xe6d8ff, relief: 0.1 },
	);
	const light = wheelLight(stage);
	const hub = new Vector3(),
		right = new Vector3(),
		up = new Vector3(),
		normal = new Vector3();
	const matrix = new Matrix4(),
		skin = new Matrix4(),
		shift = new Matrix4();
	const turned = new Quaternion(),
		euler = new Euler(),
		scale = new Vector3();
	const [e, away] = [new Vector3(), new Vector3()];

	/** Where the wheel stands at a moment, and how far it has turned. */
	function stand({ caster, dir }: Cast, t: number) {
		const rise = clamp((t - 0.02) / 0.2);
		hub.copy(offset(caster, -dir * 0.5, 0, -1.25));
		hub.y += 2.88 - 5.8 * (1 - rise) ** 2.4 + 0.05 * sin(t * 17);
		normal.set(dir * 0.44, 0.05, 0.9).normalize();
		right.crossVectors(up.set(0, 1, 0), normal).normalize();
		up.crossVectors(normal, right);
		return dir * (0.35 + 1.5 * t + 1.7 * step(t, 0.28, 0.5));
	}
	/** A point of the wheel's plane in the world. */
	const spot = (x: number, y: number, turn: number, out = new Vector3()) =>
		out
			.copy(hub)
			.addScaledVector(right, size * (x * cos(turn) - y * sin(turn)))
			.addScaledVector(up, size * (x * sin(turn) + y * cos(turn)));

	/** Each world climbs out of the ground, joins the wheel and leaves it to circle the enemy. */
	function place(cast: Cast, i: number, t: number) {
		const { dir, contested } = cast;
		const target = heartOf(cast);
		const turn = stand(cast, t);
		const a = (i * PI) / 3 + PI / 2;
		// The worlds float a little in front of the arms that carry them.
		const p = spot(reach * cos(a), reach * sin(a), turn).addScaledVector(
			normal,
			0.5,
		);
		p.y -= 0.16;
		const leave = 0.42 + 0.011 * i;
		const u = clamp((t - leave) / 0.13);
		if (u > 0) {
			const wound = i * (PI / 3) + 11 * (t - 0.42) + 52 * max(0, t - 0.5) ** 2;
			const shut = clamp((t - 0.55) / 0.117);
			const r = 1.9 * (1 - shut ** 1.7);
			const [c, s] = [cos(dir * wound), sin(dir * wound)];
			const ring = contested
				? // The ring stays on the caster's side of the point where two forms meet.
					offset(target, -dir * (0.1 + 0.62 * r), 0.86 * r * c, r * s)
				: offset(target, r * c, r * (0.3 * s + 0.12 * c + 0.08), 0.86 * r * s);
			const ease = u * u * (3 - 2 * u);
			p.lerp(ring, ease);
			p.y += 0.8 * sin(PI * ease) * (1 - shut);
		}
		return p;
	}

	function spin(cast: Cast): Realm[] {
		const { t } = cast;
		const target = heartOf(cast);
		const swallowed = 1 - step(t, 0.56, 0.668);
		return realms.map((_, i) => {
			const p = place(cast, i, t);
			const born = step(t, 0.05 + 0.028 * i, 0.17 + 0.028 * i);
			const s = globe * born * (0.1 + 0.9 * swallowed);
			turned.setFromEuler(
				euler.set(
					0.07 * sin(t * 13 + i),
					0.35 * sin(t * 5 + i * 1.7),
					0.06 * sin(t * 11 + i * 2.2),
				),
			);
			matrix.compose(p, turned, scale.setScalar(max(1e-4, s)));
			// The pull of the heart draws each world out towards it.
			const drawn = step(t, 0.555, 0.655);
			if (drawn > 0) {
				e.copy(target).sub(p).normalize();
				const [long, thin] = [1 + 1.9 * drawn, 1 - 0.5 * drawn];
				const k = long - thin;
				skin
					.set(
						thin + k * e.x * e.x,
						k * e.x * e.y,
						k * e.x * e.z,
						0,
						k * e.y * e.x,
						thin + k * e.y * e.y,
						k * e.y * e.z,
						0,
						k * e.z * e.x,
						k * e.z * e.y,
						thin + k * e.z * e.z,
						0,
						0,
						0,
						0,
						1,
					)
					.setPosition(0, 0, 0);
				matrix.setPosition(0, 0, 0).premultiply(skin).setPosition(p);
			}
			const at = berth(i).negate();
			lands.set(
				i,
				skin.multiplyMatrices(matrix, shift.makeTranslation(at.x, at.y, at.z)),
			);
			const eye = behind.clone().applyMatrix4(matrix);
			return {
				eye,
				size: 1.62 * s * (1 + 0.5 * drawn),
				strength: step(born, 0.3, 1) * (1 - step(t, 0.652, 0.67)),
			};
		});
	}

	/** Chains hang from cradle to cradle until the worlds tear loose. */
	function chains(cast: Cast) {
		const { t } = cast;
		const turn = stand(cast, t);
		const torn = clamp((t - 0.425) / 0.13);
		chain.begin();
		if (torn < 1)
			for (let i = 0; i < count; i++) {
				const a = tips(i)[0],
					b = tips((i + 1) % count)[1];
				const p = spot(a.x, a.y, turn),
					q = spot(b.x, b.y, turn);
				const sag = 0.16 + 0.03 * sin(t * 23 + i);
				const on = (u: number, out: Vector3) => {
					out.lerpVectors(p, q, u);
					out.y -= sag * 4 * u * (1 - u);
					return out;
				};
				for (let k = 0; k < links; k++) {
					const u = (k + 0.5) / links;
					const at = on(u, away.clone());
					e.copy(on(u + 0.5 / links, new Vector3())).sub(
						on(u - 0.5 / links, new Vector3()),
					);
					const long = e.length();
					e.normalize();
					turned.setFromUnitVectors(scale.set(1, 0, 0), e);
					if (k % 2)
						turned.multiply(
							new Quaternion().setFromAxisAngle(scale.set(1, 0, 0), PI / 2),
						);
					if (torn > 0) {
						const h = hash(k + i * links);
						at.x += (h - 0.5) * 2.2 * torn;
						at.y += (1.5 * hash(k + 5) - 0.3) * torn - 3.2 * torn * torn;
						at.z += (hash(k * 3 + i) - 0.3) * 1.8 * torn;
						turned.multiply(
							new Quaternion().setFromEuler(
								euler.set(9 * h * torn, 14 * torn * (h - 0.5), 7 * torn),
							),
						);
					}
					chain.add(
						matrix.compose(
							at,
							turned,
							scale.setScalar(long * 0.72 * (1 - step(torn, 0.6, 1))),
						),
					);
				}
			}
		chain.show({
			clock: cast.clock,
			form: step(t, 0.1, 0.24),
			opacity: cast.opacity,
			heat: 0.7 * step(t, 0.3, 0.42),
		});
	}

	/** Stones drift round the wheel, follow the worlds and are thrown out by the burst. */
	function debris(cast: Cast, worlds: readonly Realm[]) {
		const { t, target, foot, dir, contested, miss } = cast;
		rubble.begin();
		const after = (t - 0.68) / 0.3;
		const thrown = after >= 0;
		// Where nobody was hit, the stones only drop out of the hole as it closes.
		const [wide, high] = miss ? [0.9, 0.5] : [3.5, 4.6];
		if (after < 1 && !(thrown && contested))
			for (let i = 0; i < splinters; i++) {
				const [h, k, m] = [hash(i), hash(i + 91), hash(i + 203)];
				const s = 0.022 + 0.06 * h * h;
				let scaled = s;
				if (thrown) {
					const r = wide * (0.14 + 0.86 * k) * (1 - (1 - after) ** 2.2);
					const lift = high * (0.26 + 0.74 * m) * after - 4.6 * after * after;
					away.copy(orbit(target, i * 2.4, r, lift));
					away.y = max(foot.y + 0.03, away.y);
					scaled *= 1.25 * (1 - step(after, 0.55, 1));
				} else {
					const world = worlds[i % count];
					const r = world.size * (1.15 + 0.75 * m);
					away.copy(
						orbit(
							world.eye,
							i * 2.4 + t * (5 + 4 * k),
							r,
							r * (k - 0.72) * 0.9,
						),
					);
					// Two rival forms stop at the point where they meet.
					if (contested)
						away.x = target.x - dir * max(0.1, dir * (target.x - away.x));
					scaled *= world.strength * (0.4 + world.size);
				}
				if (scaled < 1e-3) continue;
				turned.setFromEuler(
					euler.set(i + t * 20 * h, i * 2 + t * 13, t * 9 * k),
				);
				rubble.add(matrix.compose(away, turned, scale.setScalar(scaled)));
			}
		rubble.show({
			clock: cast.clock,
			form: 1,
			opacity: cast.opacity,
			spirit: thrown ? 0.7 * max(0, 1 - after) : 0.1,
			heat: thrown ? max(0, 1 - after) : 0,
		});
	}

	return (cast) => {
		const { t, clock, opacity } = cast;
		const turn = stand(cast, t);
		frame.set(
			0,
			matrix
				.makeBasis(right, up, normal)
				.scale(scale.setScalar(size))
				.setPosition(hub)
				.multiply(skin.makeRotationZ(turn)),
		);
		frame.show({
			clock,
			form: step(t, 0.02, 0.13) * (1 - step(t, 0.5, 0.63)),
			opacity,
			spirit:
				0.08 + 0.45 * (1 - step(t, 0.08, 0.26)) + 0.5 * step(t, 0.48, 0.6),
			heat: 0.45 * step(t, 0.3, 0.42) * (1 - step(t, 0.44, 0.52)),
			flash: 0.6 * step(t, 0.41, 0.425) * (1 - step(t, 0.43, 0.48)),
		});
		const worlds = spin(cast);
		lands.show({
			clock,
			form: step(t, 0.03, 0.2) * (1 - step(t, 0.648, 0.672)),
			opacity,
			spirit: 0.3 * (1 - step(t, 0.12, 0.34)) + 0.45 * step(t, 0.58, 0.66),
			heat: 0.25 * step(t, 0.56, 0.65),
		});
		chains(cast);
		debris(cast, worlds);
		light(cast, worlds, (i, at) => place(cast, i, at).add(e.set(0, 0.28, 0)));
	};
}
