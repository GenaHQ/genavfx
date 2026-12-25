import { Matrix4, Vector3 } from "three";
import { hash, offset, orbit, PI, sin, step } from "../ultimate-palette";
import {
	type Anchor,
	anchors,
	boughName,
	held,
	type WillowRig,
} from "./divine-willow-body";
import { sculpted, swarm } from "./figure";
import { Sculpt } from "./sculpt";
import { ramp, surface } from "./sculpt-brush";
import type { Cast, SummonStage } from "./stage";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
const { cos } = Math;
const clamp = (u: number) => Math.max(0, Math.min(1, u));
const jade = ramp(0x064a2c, 0x1f9c50, 0x9dea6a);
/** Shoots turn from leaf green to gold when they become light. */
const divine = ramp(0x5c4a0c, 0xd8ae2e, 0xfff0b0);

/** Length of one spray of leaves in its own units. Sprays overlap along a shoot. */
const spray = 0.27;
/** A stretch of a shoot along +X with its leaves. */
function sprayShape() {
	const s = new Sculpt();
	s.limb(
		[
			[-0.03, 0, 0, 0.0085],
			[spray * 0.5, 0.004, 0, 0.0085],
			[spray + 0.03, 0, 0, 0.007],
		],
		{ color: 0x9bd86a, gloss: 0.5, glow: 0.35 },
		{ rows: 3, sides: 5, caps: [0, 0] },
	);
	for (let i = 0; i < 8; i++) {
		const a = i * 2.4;
		const long = 0.17 + 0.06 * hash(i + 3);
		s.leaf(
			{
				base: v((spray * (i + 0.3)) / 8, 0),
				along: v(1.15, cos(a), sin(a)),
				face: v(-0.5, cos(a), sin(a)),
				length: long,
				width: 0.0155,
				bend: -0.22,
				curl: 0.25 * (hash(i) - 0.5),
				fold: 0.4,
				rows: 5,
			},
			{
				color: (u) => jade(0.15 + 0.75 * u + 0.2 * hash(i + 9)),
				pattern: surface.feather,
				gloss: 0.7,
				glow: (u) => 0.05 + 0.36 * u * u,
				seed: hash(i + 40),
			},
		);
	}
	return s.build();
}
/** One link of a chain of light, a unit long. Every other link is turned by a quarter. */
function linkShape() {
	const s = new Sculpt();
	const side = v(0, 0, 1);
	s.patch(
		26,
		8,
		(u, w, out) => {
			const [a, b] = [u * 2 * PI, w * 2 * PI];
			// Two half rings joined by straight bars.
			const c = cos(a);
			const ring = v(0.3 * c + 0.27 * Math.tanh(4 * c), 0.27 * sin(a));
			const normal = v(c, sin(a));
			const r = 0.088 + 0.02 * Math.abs(sin(a));
			out
				.copy(ring)
				.addScaledVector(normal, r * cos(b))
				.addScaledVector(side, r * sin(b));
		},
		{
			color: (u) => divine(0.62 + 0.3 * sin(u * 4 * PI)),
			pattern: surface.metal,
			gloss: 0.9,
			glow: 0.32,
		},
		true,
	);
	return s.build();
}
/** A willow leaf as long as an arm, hard as a spear. Its point is at the origin. */
function spearShape() {
	const s = new Sculpt();
	const outline = (u: number) => sin(PI * u ** 0.62) ** 0.85 + 0.03;
	for (const up of [1, -1])
		s.leaf(
			{
				base: v(-1, 0),
				along: v(1, 0),
				face: v(0, up, 0),
				length: 1,
				width: 0.105,
				fold: 0.42,
				outline,
				rows: 26,
				columns: 6,
			},
			{
				color: (u, w) =>
					jade(0.3 + 0.6 * u + 0.3 * (1 - Math.abs(2 * w - 1)) ** 4),
				pattern: surface.feather,
				gloss: 0.95,
				glow: (u, w) => 0.25 + 0.8 * (1 - Math.abs(2 * w - 1)) ** 8 + 0.3 * u,
			},
		);
	s.limb(
		[
			[-1.12, 0, 0, 0.03],
			[-0.6, 0, 0, 0.02],
			[0.01, 0, 0, 0.003],
		],
		{ color: 0xe9ffc0, glow: 1.1, gloss: 0.9 },
		{ rows: 12, sides: 6, caps: [0.02, 0] },
	);
	return s.build();
}

/** One hanging shoot. */
interface Shoot {
	anchor: Anchor;
	long: number;
	sprays: number;
	/** Joins the attack, at this time. */
	leave?: number;
	/** Side of the enemy from which it strikes. */
	from: Vector3;
	arch: number;
	seed: number;
}
const strands = 26;
const shoots: Shoot[] = [];
{
	let strikes = 0;
	for (const [i, anchor] of anchors.entries()) {
		const seed = hash(i + 77);
		// The curtain is short on the side of the viewer, so the trunk and the caster stay in sight.
		const open = 1 - 0.55 * step(anchor.at.z, 0.2, 1.3);
		const long = Math.max(0.6, (anchor.at.y - 0.3 - 1.5 * seed ** 1.6) * open);
		// A few shoots attack, and more of them grow towards the enemy.
		const ahead = anchor.at.x > 0.2;
		const chosen = i % (ahead ? 4 : 8) === 1 && strikes < strands;
		const n = strikes;
		// Spread the strikes evenly over a ball without its lowest part.
		const y = 1 - 1.4 * ((n + 0.5) / strands);
		const flat = Math.sqrt(1 - y * y);
		shoots.push({
			anchor,
			long,
			sprays: Math.max(4, Math.round(long / 0.235)),
			leave: chosen ? 0.425 + 0.05 * hash(i + 5) : undefined,
			from: v(flat * cos(n * 2.4), y, flat * sin(n * 2.4)),
			arch: 0.8 + 1.1 * hash(i + 21),
			seed,
		});
		if (chosen) strikes++;
	}
}
const joints = 28;

/** The shoots of the willow: leaves while they hang, chains of light when they strike. */
export function willowShoots(stage: SummonStage) {
	const look = { tint: 0x7dff9a, rim: 0xe6ffc4, relief: 1 };
	const leaves = swarm(
		stage.layer,
		sculpted("willow spray", sprayShape),
		shoots.reduce((sum, { sprays }) => sum + sprays, 0) + 320,
		look,
	);
	const links = swarm(stage.layer, sculpted("willow link", linkShape), 2200, {
		tint: 0xffdf5c,
		rim: 0xfff6c8,
		relief: 0.2,
	});
	const spears = swarm(
		stage.layer,
		sculpted("willow spear", spearShape),
		40,
		look,
	);
	const matrix = new Matrix4(),
		size = new Vector3();
	const [x, y, z, turned] = [v(0, 0), v(0, 0), v(0, 0), v(0, 0)];
	/** Matrix of a rigid part at `p` along `heading`, rolled about its own axis. */
	function aimed(p: Vector3, heading: Vector3, scale: number, roll: number) {
		x.copy(heading).normalize();
		y.set(0, 1, 0);
		if (Math.abs(x.y) > 0.98) y.set(1, 0, 0);
		z.crossVectors(x, y).normalize();
		y.crossVectors(z, x);
		const [c, s] = [cos(roll), sin(roll)];
		turned.copy(y);
		y.multiplyScalar(c).addScaledVector(z, s);
		z.multiplyScalar(c).addScaledVector(turned, -s);
		return matrix
			.makeBasis(x, y, z)
			.scale(size.set(scale, scale, scale))
			.setPosition(p);
	}

	const line = Array.from({ length: joints }, () => v(0, 0));
	const [root, hang, strike, heading] = [v(0, 0), v(0, 0), v(0, 0), v(0, 0)];

	/** Where a shoot hangs from its bough at this moment. */
	function top({ at, bough, s }: Anchor, bones: WillowRig) {
		const [a, b, w] = held(s);
		root.copy(bones.locate(boughName(bough, a), at.x, at.y, at.z));
		if (w > 0)
			root.lerp(bones.locate(boughName(bough, b), at.x, at.y, at.z), w);
		return root;
	}

	/** Lay out a shoot. Returns how far it has turned into a chain at its root and its tip. */
	function bend(shoot: Shoot, cast: Cast, bones: WillowRig, scale: number) {
		const { t, dir, target, caster, contested } = cast;
		const { seed, long, leave, from, arch, anchor } = shoot;
		top(anchor, bones);
		const grown = step(t, 0.17 + 0.1 * seed, 0.31 + 0.06 * seed) * long * scale;
		// The curtain swings back while the willow draws breath and forward with the blow.
		const pull =
			-0.75 * step(t, 0.3, 0.41) * (1 - step(t, 0.42, 0.5)) +
			1.05 * step(t, 0.43, 0.55) * (1 - step(t, 0.58, 0.8));
		const away = v(anchor.at.x, 0, anchor.at.z).normalize();
		const reach =
			leave === undefined ? 0 : clamp((t - leave) / (0.676 - leave));
		// Two rival forms meet at the target, so every chain comes from the caster's side.
		const [dx, dy, dz] = contested
			? [-1.5, 0.75 * from.y, 0.75 * from.z]
			: [from.x, from.y, from.z];
		const far = 3.9 * (1 - 0.3 * step(t, 0.6, 0.68));
		for (const [k, p] of line.entries()) {
			const s = k / (joints - 1);
			const sway = 0.085 * s ** 1.4 * (0.5 + long * 0.4) * step(t, 0.2, 0.34);
			const drift = 0.34 * (1 - Math.exp(-2.6 * s)) * grown * 0.5;
			hang.copy(root);
			hang.x += dir * away.x * drift;
			hang.z += away.z * drift;
			hang.y -= grown * (s - 0.1 * sin(PI * s));
			hang.x +=
				sway * sin(t * 24 + seed * 40 - s * 3.4) + dir * pull * s ** 1.5;
			hang.z += sway * cos(t * 19 + seed * 60 - s * 2.8);
			p.copy(hang);
			if (leave === undefined || t < leave - 0.02) continue;
			// The root lets go first, so the wave runs down to the tip like a whip.
			const k0 = clamp((t - leave + 0.02 - 0.055 * s) / 0.1);
			const loose = k0 * k0 * (3 - 2 * k0);
			const u = s * (0.24 + 0.76 * reach ** 1.15);
			const n = 1 - u;
			const over = offset(
				caster,
				dir * (0.7 + 1.1 * seed),
				3.1 + arch + 1.3 * from.y,
				4.6 * from.z,
			);
			const near = offset(
				target,
				dir * dx * far,
				Math.max(-0.9, dy * far) + 0.25,
				dz * far,
			);
			strike
				.copy(root)
				.multiplyScalar(n * n * n)
				.addScaledVector(over, 3 * n * n * u)
				.addScaledVector(near, 3 * n * u * u)
				.addScaledVector(target, u * u * u);
			// It cracks sideways in flight and is taut on contact.
			const crack = 0.3 * (1 - reach) * sin(PI * s) + 0.05 * sin(PI * s);
			const taut = 0.02 * step(t, 0.68, 0.69) * (1 - step(t, 0.7, 0.8));
			strike.y += crack * sin(s * 11 - t * 60 + seed * 9);
			strike.z +=
				crack * cos(s * 9 - t * 52 + seed * 7) + taut * sin(s * 50 + t * 300);
			p.lerp(strike, loose);
		}
		return leave === undefined ? 0 : step(t, leave, leave + 0.12);
	}

	/** Leaves along the line. They close up while it turns into a chain. */
	function dress(shoot: Shoot, cast: Cast, scale: number, chain: number) {
		const { t } = cast;
		const { sprays, seed } = shoot;
		const show = step(t, 0.16 + 0.1 * seed, 0.27 + 0.08 * seed);
		const shed = cast.contested
			? step(t, 0.68, 0.74 + 0.02 * seed)
			: step(t, 0.84 + 0.05 * seed, 0.9 + 0.06 * seed);
		const own = scale * show * (1 - shed) * (1 - 0.86 * chain);
		if (own < 0.02) return;
		for (let k = 0; k < sprays; k++) {
			const at = ((k + 0.1) / sprays) * (joints - 1);
			const i = Math.min(joints - 2, Math.floor(at));
			const p = strike.lerpVectors(line[i], line[i + 1], at - i);
			heading.subVectors(line[Math.min(joints - 1, i + 2)], line[i]);
			// Shoots end in small young leaves.
			const young = 1.12 - 0.4 * (k / sprays) ** 2;
			leaves.add(aimed(p, heading, own * young, k * 2.1 + seed * 20));
		}
	}
	/** Links at even distances, and the leaf that leads them. */
	function forge(shoot: Shoot, cast: Cast, chain: number) {
		const { t, contested } = cast;
		const { seed } = shoot;
		const leaveAt = contested ? 0.68 : 0.8;
		const gone = step(t, leaveAt, leaveAt + (contested ? 0.07 : 0.13));
		if (chain <= 0 || gone >= 1) return;
		let whole = 0;
		for (let i = 1; i < joints; i++) whole += line[i].distanceTo(line[i - 1]);
		const pitch = 0.14;
		const count = Math.min(72, Math.floor(whole / pitch));
		let [i, passed] = [1, 0];
		let stretch = line[1].distanceTo(line[0]);
		for (let k = 0; k < count; k++) {
			const goal = ((k + 0.5) / count) * whole;
			while (passed + stretch < goal && i < joints - 1) {
				passed += stretch;
				i++;
				stretch = line[i].distanceTo(line[i - 1]);
			}
			const p = strike.lerpVectors(
				line[i - 1],
				line[i],
				(goal - passed) / (stretch || 1),
			);
			// The chain breaks up from the tip towards the tree.
			const s = k / count;
			const left = 1 - step(gone, 0.75 * (1 - s), 0.25 + 0.75 * (1 - s));
			// Light runs down to the enemy.
			const pulse =
				1 + 0.35 * Math.max(0, sin(s * 14 - t * 90 + seed * 9)) ** 6;
			heading.subVectors(line[i], line[i - 1]);
			links.add(
				aimed(
					p,
					heading,
					0.18 * chain * left * pulse * (whole / count / pitch),
					(k % 2) * (PI / 2) + seed * 6,
				),
			);
		}
		heading.subVectors(line[joints - 1], line[joints - 3]);
		const tip = strike
			.copy(line[joints - 1])
			.addScaledVector(heading.normalize(), contested ? 0 : 0.1);
		spears.add(
			aimed(tip, heading, 0.78 * chain * (1 - step(gone, 0, 0.5)), seed * 9),
		);
	}
	/** Hoops of chain close round the enemy before the strike. */
	function bind({ t, target, contested }: Cast) {
		if (contested) return;
		const show = step(t, 0.55, 0.62) * (1 - step(t, 0.78, 0.88));
		if (show <= 0) return;
		for (let k = 0; k < 4; k++) {
			const r =
				1.5 - 0.88 * step(t, 0.56 + 0.012 * k, 0.665 + 0.004 * k) + 0.05 * k;
			const count = Math.round((2 * PI * r) / 0.155 / 2) * 2;
			const lean = (k - 1.5) * 0.52;
			for (let i = 0; i < count; i++) {
				const a = (i / count) * 2 * PI + t * (k % 2 ? 9 : -9);
				const [c, d] = [r * cos(a), r * sin(a)];
				const p = offset(
					target,
					c * cos(lean),
					c * sin(lean) + 0.2 * (k - 1.5),
					d,
				);
				heading.set(-d * cos(lean), -d * sin(lean), c);
				links.add(aimed(p, heading, 0.21 * show, (i % 2) * (PI / 2)));
			}
		}
	}
	/** Young willows and grass stand up where the light went into the ground. */
	function revive({ t, foot, contested, miss }: Cast) {
		if (contested || miss || t < 0.7) return;
		for (let i = 0; i < 46; i++) {
			const h = hash(i + 131);
			const grow = step(t, 0.7 + 0.07 * h, 0.82 + 0.07 * h);
			const fade = 1 - step(t, 0.9 + 0.04 * h, 0.95 + 0.03 * h);
			if (grow * fade <= 0) continue;
			const base = orbit(
				foot,
				i * 2.4,
				0.35 + 1.75 * Math.sqrt(hash(i + 7)),
				0,
			);
			const tall = (0.5 + 1.15 * h * h) * grow;
			const count = Math.round(3 + 4 * h);
			for (let k = 0; k < count; k++) {
				const s = k / count;
				const lean = 0.36 * s * s * tall;
				const p = offset(
					base,
					lean * cos(i * 1.7) + 0.03 * sin(t * 30 + i + 3 * s) * s,
					tall * s,
					lean * sin(i * 1.7),
				);
				heading.set(
					0.7 * s * cos(i * 1.7),
					1 - 0.75 * s,
					0.7 * s * sin(i * 1.7),
				);
				leaves.add(
					aimed(p, heading, (0.75 + 0.4 * h) * grow * fade, k * 2.4 + i),
				);
			}
		}
	}
	return {
		/** Lines of the chains in this frame, for the light that runs along them. */
		pose(
			cast: Cast,
			bones: WillowRig,
			scale: number,
			chainAt: (line: readonly Vector3[], power: number, seed: number) => void,
		) {
			const { t } = cast;
			leaves.begin();
			links.begin();
			spears.begin();
			for (const shoot of shoots) {
				const chain = bend(shoot, cast, bones, scale);
				dress(shoot, cast, scale, chain);
				if (chain <= 0) continue;
				forge(shoot, cast, chain);
				chainAt(line, chain, shoot.seed);
			}
			bind(cast);
			revive(cast);
			const common = { clock: cast.clock, form: 1, opacity: cast.opacity };
			leaves.show({
				...common,
				spirit:
					0.1 + 0.4 * (1 - step(t, 0.24, 0.38)) + 0.5 * step(t, 0.84, 0.95),
				heat: 0.16 * step(t, 0.38, 0.46) * (1 - step(t, 0.6, 0.75)),
			});
			const shine = {
				...common,
				spirit: 0.3 + 0.4 * step(t, 0.78, 0.9),
				heat: 0.35 * step(t, 0.6, 0.68) * (1 - step(t, 0.7, 0.8)),
				flash: 0.35 * step(t, 0.665, 0.68) * (1 - step(t, 0.69, 0.75)),
			};
			links.show(shine);
			spears.show(shine);
		},
	};
}
