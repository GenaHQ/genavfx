import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { hash, offset, orbit, PI, step } from "../ultimate-palette";
import { bellShape, boneCount, panels, pieces } from "./bell-of-ages-body";
import { type Bell, bellLight } from "./bell-of-ages-light";
import { shardShape, signShape, strikerShape } from "./bell-of-ages-props";
import { girth } from "./bell-of-ages-relief";
import { figure, sculpted, swarm } from "./figure";
import type { Cast, Summon, SummonStage } from "./stage";

const { cos, sin, max, min } = Math;
const clamp = (u: number) => max(0, min(1, u));
/** World size of one unit of the bell, whose mouth is 1.26 units wide. */
const scale = 1.95;
const signs = 30,
	kinds = 5,
	shards = 72;

/** When each piece arrives, and the middle of the part of the wall that it is. */
const parts = Array.from({ length: boneCount }, (_, bone) => {
	const { crown, shoulder, waist, lip, lower, upper, clapper } = pieces;
	const whole = (at: number, y: number) => ({
		at,
		ring: true,
		center: new Vector3(0, y, 0),
	});
	if (bone === clapper) return whole(0.09, 0.6);
	if (bone === crown) return whole(0.1, 1.2);
	if (bone === shoulder) return whole(0.14, 1);
	if (bone === waist) return whole(0.23, 0.5);
	if (bone === lip) return whole(0.31, 0.06);
	const high = bone >= upper;
	const i = bone - (high ? upper : lower);
	const a = ((i + 0.5) / panels) * 2 * PI;
	const y = high ? 0.75 : 0.29;
	const r = girth(y);
	return {
		at: (high ? 0.15 : 0.23) + 0.009 * ((i * 3) % panels),
		ring: false,
		center: new Vector3(r * cos(a), y, r * sin(a)),
	};
});

export function bellOfAges(stage: SummonStage): Summon {
	const body = figure(
		stage.layer,
		sculpted("bell of ages", bellShape),
		boneCount,
		{ tint: 0xffc468, rim: 0xffe6b8, relief: scale },
	);
	const striker = figure(
		stage.layer,
		sculpted("bell striker", strikerShape),
		1,
		{ tint: 0xffc468, rim: 0xfff0d0, relief: 0.8 },
	);
	const script = Array.from({ length: kinds }, (_, i) =>
		swarm(
			stage.layer,
			sculpted(`bell sign ${i}`, signShape([2, 6, 9, 14, 23][i])),
			signs,
			{ tint: 0xffc468, rim: 0xfff0d0, relief: 0.2 },
		),
	);
	const glass = swarm(
		stage.layer,
		sculpted("bell shard of time", shardShape),
		shards,
		{ tint: 0xbfe6ff, rim: 0xffffff, relief: 0.2 },
	);
	const light = bellLight(stage);
	const bell: Bell = {
		mouth: new Vector3(),
		turn: new Quaternion(),
		size: scale,
		whole: 0,
		gone: 0,
	};
	const world = new Matrix4(),
		local = new Matrix4(),
		back = new Matrix4();
	const at = new Vector3(),
		size = new Vector3(),
		out = new Vector3(),
		side = new Vector3();
	const spin = new Quaternion(),
		euler = new Euler();
	const upright = new Vector3(0, 1, 0);

	/** It hangs over the enemy, falls on them, rings and comes apart. */
	function place({ t, caster, target, foot, dir, contested }: Cast) {
		const fall = clamp((t - 0.455) / 0.205) ** 2.5;
		const over = step(t, 0.2, 0.44);
		const lift =
			0.85 +
			1.4 * step(t, 0.08, 0.36) +
			0.25 * step(t, 0.36, 0.455) +
			0.06 * sin(t * 19) * (1 - fall);
		// Against a rival form it lands on the caster's side of the point where they meet.
		const aside = contested ? -dir * (scale * 0.63 + 0.06) : 0;
		// It takes shape between the two fighters, where both are in view, and drifts over the enemy.
		const near = (caster.x - target.x) * 0.5 * (1 - over);
		bell.mouth.copy(
			offset(foot, target.x - foot.x + aside + near, 0.02, -1.5 * (1 - over)),
		);
		bell.mouth.y += lift * (1 - fall);
		const after = max(0, t - 0.68);
		const ringing = after > 0 ? Math.exp(-after * 13) : 0;
		const calm = 1 - step(t, 0.45, 0.62);
		// The mouth leans to the viewer until the fall, so the clapper can be seen inside.
		bell.turn.setFromEuler(
			euler.set(
				-0.36 * calm + 0.05 * ringing * sin(after * 150),
				0.35 * sin(t * 7) * calm + 0.5 * t,
				dir * (0.2 * sin(t * 15) * calm - 0.13 * ringing * cos(after * 95)),
			),
		);
		bell.whole = step(t, 0.12, 0.42);
		bell.gone = contested ? step(t, 0.68, 0.76) : step(t, 0.75, 0.95);
	}

	function pose(cast: Cast) {
		const { t, contested } = cast;
		place(cast);
		world.compose(bell.mouth, bell.turn, size.setScalar(scale));
		const apart = contested
			? 0.5 * step(t, 0.68, 0.76)
			: 1 - (1 - clamp((t - 0.755) / 0.215)) ** 1.8;
		for (const [bone, { at: due, ring, center }] of parts.entries()) {
			const [h, k] = [hash(bone + 3), hash(bone + 41)];
			const u = clamp((t - due) / 0.115);
			const far = (1 - u) ** 2.2;
			out.set(center.x, 0, center.z);
			if (ring) {
				// Rings close round the axis like the leaves of a lens.
				const y = center.y;
				const wide = 1 + 1.3 * far + 0.9 * apart;
				local.compose(
					at.set(
						0,
						(bone % 2 ? -1 : 1) * 1.1 * far +
							(y * 0.9 - 0.12) * apart -
							0.25 * apart * apart,
						0,
					),
					spin.setFromAxisAngle(
						upright,
						(bone % 2 ? 1 : -1) * (4.4 * far + 1.6 * apart),
					),
					size.set(wide, 1, wide),
				);
				if (bone === pieces.clapper)
					// It swings, and strikes the wall when the bell lands.
					local.multiply(
						back
							.makeTranslation(0, 1.12, 0)
							.multiply(
								new Matrix4().makeRotationZ(
									0.34 * sin(t * 24 + 1) * (1 - 0.4 * apart),
								),
							)
							.multiply(new Matrix4().makeTranslation(0, -1.12, 0)),
					);
			} else {
				out.normalize();
				const push = 2.1 * far + (0.75 + 0.9 * h) * apart;
				at.copy(center)
					.addScaledVector(out, push)
					.add(
						side.set(
							-out.z * 1.5 * far * (h - 0.2),
							(1.6 * k - 0.5) * far +
								(1.1 * k + 0.25) * apart -
								1.3 * apart * apart,
							out.x * 1.5 * far * (h - 0.2),
						),
					);
				spin.setFromEuler(
					euler.set(
						(5 * h - 2) * far + (4 * k - 2) * apart,
						(4 * k - 1) * far + 2 * h * apart,
						(6 * h - 3) * far + (5 * k - 2) * apart,
					),
				);
				local
					.compose(at, spin, size.setScalar(1))
					.multiply(back.makeTranslation(-center.x, -center.y, -center.z));
			}
			const born = step(u, 0, 0.22);
			local.premultiply(world);
			if (born < 1 || apart > 0) {
				// Each piece grows out of its own middle, and shrinks back when time takes it.
				const s = max(1e-4, born * (1 - 0.55 * apart));
				local
					.multiply(back.makeTranslation(center.x, center.y, center.z))
					.multiply(back.makeScale(s, s, s))
					.multiply(back.makeTranslation(-center.x, -center.y, -center.z));
			}
			body.set(bone, local);
		}
		body.show({
			clock: cast.clock,
			form: step(t, 0.05, 0.2) * (1 - bell.gone),
			opacity: cast.opacity,
			spirit:
				0.45 * (1 - step(t, 0.2, 0.4)) +
				0.6 * (contested ? 0 : step(t, 0.74, 0.9)),
			heat:
				0.35 * step(t, 0.34, 0.42) * (1 - step(t, 0.46, 0.6)) +
				0.7 * step(t, 0.665, 0.685) * (1 - step(t, 0.7, 0.8)),
			flash: 0.75 * step(t, 0.672, 0.68) * (1 - step(t, 0.685, 0.73)),
		});
	}

	/** A beam of light swings back, then drives into the wall on the caster's side. */
	function strike({ t, caster, foot, dir, clock, opacity }: Cast) {
		const hit = offset(
			bell.mouth,
			-dir * scale * (girth(0.3) + 0.02),
			foot.y - bell.mouth.y + scale * 0.3,
			0,
		);
		const from = offset(caster, -dir * 0.5, 2.05, -0.35);
		const pull = step(t, 0.33, 0.43);
		const u = clamp((t - 0.43) / 0.25) ** 2.1;
		const bounce = step(t, 0.682, 0.76);
		from.x -= dir * 0.7 * pull;
		at.lerpVectors(from, hit, u);
		at.y += 0.35 * sin(PI * u) * (1 - u);
		at.x -= dir * 0.6 * bounce;
		side.copy(hit).sub(from).normalize();
		side.lerp(out.set(dir, 0, 0), u).normalize();
		spin.setFromUnitVectors(out.set(1, 0, 0), side);
		local
			.compose(at, spin, size.setScalar(0.72))
			.multiply(back.makeRotationX(t * 14))
			.multiply(new Matrix4().makeTranslation(-1, 0, 0));
		striker.set(0, local);
		const live = step(t, 0.27, 0.37) * (1 - step(t, 0.69, 0.76));
		striker.show({
			clock,
			form: live,
			opacity,
			spirit: 0.62 + 0.2 * u,
			heat: 0.5 * u,
			flash: 0.8 * step(t, 0.672, 0.68) * (1 - bounce),
		});
		const tail = at.clone().addScaledVector(side, -1.8);
		if (live > 0.02 && u > 0.01)
			for (let i = 0; i < 4; i++) {
				const a = i * (PI / 2) + t * 14;
				stage.streams.add(
					Array.from({ length: 16 }, (_, k) =>
						offset(
							tail.clone().lerp(at, k / 15),
							-dir * 1.6 * u * (1 - k / 15),
							0.16 * cos(a + k * 0.35),
							0.16 * sin(a + k * 0.35),
						),
					),
					(w) => 0.1 * w,
					i % 2 ? 0xfff0cc : 0xf0c878,
					0.7 * live * min(1, u * 6),
					i / 4,
				);
			}
	}

	/** Turn a sign so that it faces away from the axis of the bell. */
	function facing(a: number, lean = 0) {
		out.set(cos(a), lean, sin(a)).normalize();
		side.set(sin(a), 0, -cos(a));
		return new Matrix4().makeBasis(
			side,
			new Vector3().crossVectors(out, side),
			out,
		);
	}

	/** Signs rise from the dial, become the bell and leave it at the end. */
	function write(cast: Cast) {
		const { t, foot, contested, miss } = cast;
		for (const [n, flock] of script.entries()) {
			flock.begin();
			for (let i = 0; i < signs; i++) {
				const [h, k] = [hash(i + n * 97), hash(i * 3 + n * 53 + 7)];
				const a = i * 2.4 + n * 1.3;
				const due = 0.1 + 0.27 * h;
				const u = clamp((t - due + 0.12) / 0.12);
				if (t < 0.42) {
					if (u <= 0 || u >= 1) continue;
					const w = u * u * (3 - 2 * u);
					const y = 0.12 + 1.02 * k;
					const start = orbit(foot, a - 2.6, 2.2 + 0.5 * k, 0.06);
					const end = orbit(bell.mouth, a, scale * girth(y), scale * y);
					const mid = orbit(
						bell.mouth,
						a - 2.6 + 2.6 * w,
						2.2 + (scale * girth(y) - 2.2) * w,
						0,
					);
					mid.y = start.y + (end.y - start.y) * w ** 1.4;
					flock.add(
						local
							.copy(facing(a - 2.6 + 2.6 * w))
							.scale(size.setScalar(0.26 * sin(PI * min(1, u * 1.15)) + 1e-4))
							.setPosition(mid),
					);
				} else if (t > 0.735 && !contested) {
					const v = clamp((t - 0.735 - 0.05 * h) / 0.2);
					if (v <= 0 || v >= 1) continue;
					const y = 0.05 + 1.1 * k;
					const r = scale * girth(y) + (0.5 + 1.4 * h) * (1 - (1 - v) ** 2);
					const b = a + (1.2 + h) * v;
					flock.add(
						local
							.copy(facing(b, 0.4 * v))
							.scale(
								size.setScalar(
									(miss ? 0.2 : 0.3) * step(v, 0, 0.12) * (1 - v) ** 0.7 + 1e-4,
								),
							)
							.setPosition(
								orbit(bell.mouth, b, r, scale * y + (0.7 + 1.5 * k) * v * v),
							),
					);
				}
			}
			flock.show({
				clock: cast.clock,
				form: 1,
				opacity: cast.opacity,
				spirit: 0.4,
				heat: 0.3,
			});
		}
	}

	/** Splinters of time gather, freeze in the air round the stroke and drift away. */
	function splinter(cast: Cast) {
		const { t, contested, miss } = cast;
		const middle = offset(bell.mouth, 0, scale * 0.6, 0);
		const leave = clamp((t - 0.68) / 0.29);
		glass.begin();
		for (let i = 0; i < shards; i++) {
			const [h, k, m] = [hash(i + 11), hash(i + 211), hash(i + 411)];
			const a = i * 2.4;
			let s = 0;
			if (t < 0.46) {
				const u = clamp((t - 0.03 - 0.2 * h) / 0.2);
				if (u <= 0 || u >= 1) continue;
				const r = 0.9 + 2.3 * (1 - u) ** 1.5;
				at.copy(orbit(middle, a + 3.4 * u * u, r, (3 * k - 1.3) * (1.15 - u)));
				s = (0.07 + 0.12 * m) * sin(PI * u) ** 0.6;
			} else if (t >= 0.68 && !contested && !miss) {
				// They fly fast, hang still for a moment and then fall upwards.
				const w = 1 - (1 - min(1, leave * 1.5)) ** 4;
				const r = scale * 0.55 + (0.5 + 2.5 * k) * w;
				at.copy(
					orbit(
						middle,
						a + 0.25 * leave,
						r,
						(2.4 * m - 0.9) * w + 1.5 * leave ** 3,
					),
				);
				at.y = max(cast.foot.y + 0.06, at.y);
				s =
					(0.09 + 0.15 * m) * (1 - step(leave, 0.6, 1)) * step(leave, 0, 0.04);
			}
			if (s < 1e-3) continue;
			out.copy(at).sub(middle).normalize();
			spin
				.setFromUnitVectors(size.set(1, 0, 0), out)
				.multiply(
					new Quaternion().setFromEuler(
						euler.set(i + 3 * t, (h - 0.5) * 1.2, (k - 0.5) * 1.2),
					),
				);
			glass.add(local.compose(at, spin, size.setScalar(max(1e-4, s))));
		}
		glass.show({
			clock: cast.clock,
			form: 1,
			opacity: cast.opacity,
			spirit: 0.35,
			flash: 0.6 * (t >= 0.68 ? 1 - step(leave, 0, 0.3) : 0),
		});
	}

	return (cast) => {
		pose(cast);
		strike(cast);
		write(cast);
		splinter(cast);
		light(cast, bell);
	};
}
