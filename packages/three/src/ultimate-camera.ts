import { MathUtils as M, type Vector3 } from "three";

// Normalized around release (.42) and contact (.68), independent of real-time playback.
// A lens follows the silhouette of the skill, not the generic collision projectile.
const lenses = [
	// opening azimuth, release azimuth, impact azimuth, height of action, view half-height
	[0.72, -0.24, -0.54, 3.08, 3.85], // sword rain
	[-0.82, -0.47, 0.72, 1.48, 2.45], // vortex
	[0.68, 0.29, -0.62, 1.96, 2.63], // dragon
	[-0.75, -0.16, 0.48, 1.35, 2.05], // fracture
	[0.61, 0.12, -0.36, 2.24, 2.94], // moon
	[-0.62, 0.38, 0.73, 1.8, 2.39], // ice
	[0.84, 0.48, -0.58, 1.86, 2.56], // rift
	[-0.65, -0.35, 0.55, 2.22, 2.72], // phoenix
	[0.56, -0.43, -0.68, 2.48, 3.15], // solar nova
	[-0.76, -0.26, 0.62, 1.86, 2.55], // tidal serpent
	[0.86, 0.45, -0.49, 1.42, 2.27], // gravity lance
	[-0.61, -0.37, 0.76, 1.9, 2.82], // jade cyclone
	[0.75, 0.17, -0.58, 2.86, 3.5], // starfall
	[-0.72, 0.27, 0.68, 1.62, 2.39], // aurora prism
	[0.62, 0.21, -0.46, 2.36, 3.3], // imperial dragon
	[-0.58, -0.22, 0.49, 2.5, 3.35], // vermilion phoenix
	[0.66, 0.3, -0.52, 1.72, 2.75], // white tiger
	[-0.6, -0.31, 0.44, 1.78, 2.95], // black tortoise
	[0.52, 0.16, -0.42, 2.72, 3.7], // dharma colossus
	[-0.64, -0.36, 0.52, 2.35, 3.25], // myriad swords
	[0.55, 0.12, -0.4, 2.85, 3.65], // buddha palm
	[0.6, 0.24, -0.5, 2.75, 4], // kun peng
	[0.64, 0.3, -0.5, 1.9, 2.95], // thunder suanni
	[-0.58, -0.2, 0.46, 2.6, 3.6], // six realms wheel
	[0.54, 0.16, -0.44, 2.5, 3.5], // bell of ages
	[-0.56, -0.32, 0.5, 2.4, 3.55], // nine-leaf sword
	[0.6, 0.26, -0.48, 1.9, 3.0], // mirrored selves
	[-0.56, -0.22, 0.44, 2.75, 3.75], // divine willow
	[0.5, 0.16, -0.4, 3.15, 4.2], // heavenly tribulation
	[0.6, 0.22, -0.48, 2.0, 3.0], // repentant dragon palm
	[0.58, 0.16, -0.42, 3.15, 4.3], // soaring dragon palm
	[0.66, 0.3, -0.52, 1.6, 2.7], // field dragon palm
	[-0.6, -0.24, 0.5, 2.35, 3.3], // wild goose palm
	[-0.62, -0.3, 0.48, 2.2, 3.5], // hidden dragon palm
	[0.62, 0.26, -0.5, 1.8, 3.0], // river dragon palm
	[-0.58, -0.26, 0.46, 1.95, 2.9], // coiling dragon palm
	[0.6, 0.2, -0.46, 2.7, 3.85], // abyss dragon palm
	[-0.6, -0.2, 0.44, 2.2, 3.2], // twin dragon palm
	[0.6, 0.24, -0.44, 2.25, 3.5], // tail sweep palm
	[-0.6, -0.28, 0.4, 2.1, 3.3], // sudden dragon palm
	[0.54, 0.14, -0.42, 2.6, 3.5], // six dragon palm
	[-0.56, -0.2, 0.42, 3.0, 4.1], // cloud dragon palm
	[0.6, 0.24, -0.46, 2.0, 3.0], // waning dragon palm
	[-0.58, -0.22, 0.46, 2.3, 3.3], // warring dragon palm
	[0.64, 0.28, -0.5, 1.8, 2.95], // frost dragon palm
	[-0.62, -0.32, 0.5, 1.9, 2.9], // ram horn palm
	[0.58, 0.2, -0.46, 2.75, 3.95], // quaking dragon palm
];
const { smoothstep: ease, lerp } = M;
export function ultimateShot(
	aim: Vector3,
	id: number,
	p: number,
	actor: Vector3,
	target: Vector3,
	sign: number,
	finish = false,
	scene = -1,
	dodge = false,
) {
	const [opening, release, end, lift, extent] = lenses[id];
	const creature = id === 2 || id === 7 || id === 9;
	const sky = id === 0 || id === 12 || id === 20 || id === 28;
	// Sculpted forms tower over the fighters from the first beat to the last.
	const giant = id >= 14;
	const reveal = ease(p, 0.18, 0.43);
	const travel = ease(p, 0.4, 0.685);
	const punch = ease(p, 0.565, 0.68) * (1 - ease(p, 0.698, 0.84));
	const recover = ease(p, 0.72, 1);
	const rise = scene === 4 ? 1 : 0;
	const boss = scene === 3 ? 1 : 0;
	const height = 1.21 + boss * 0.43;
	const gap = actor.distanceTo(target);
	const follow = giant
		? 0.24 * reveal + 0.66 * travel
		: creature
			? 0.22 * reveal + 0.61 * travel
			: 0.54 * reveal + 0.31 * travel;
	const weight = dodge ? 0.5 : (giant ? 0 : 0.1) + 0.83 * follow;
	aim.lerpVectors(actor, target, weight);
	// Target already includes chest height. Caster is at the feet.
	aim.y +=
		height * (1 - weight) +
		reveal * (lift - height) * (1 - (sky ? 0.36 : 0.83) * travel) +
		(creature ? 0.45 * Math.sin(Math.PI * travel) : 0);
	const orbit = lerp(lerp(opening, release, reveal), end, travel);
	const angle =
		sign * (orbit + (0.2 * p - 0.08) + (finish ? 0.25 * travel : 0));
	const high = id === 1 || id === 5 || scene === 7;
	const sweep = high ? 3.35 : sky ? -1.7 : -0.64;
	const elevation =
		lerp(lerp(0.32 + rise * 1.9, sweep, reveal), 0.62 + rise * 1.2, travel) +
		recover * 1.6;
	const load =
		(giant ? 0.82 * extent : creature || id === 6 || sky ? 2.04 : 1.62) +
		boss * 0.84 +
		rise * 0.36;
	const span = Math.max(extent, gap * 0.315 + 0.64, boss * 2.75);
	// Ice peaks after contact. Keep the crown and the ground seal together.
	const impact =
		(giant
			? 0.84 * extent
			: sky
				? 3.6
				: id === 5
					? 2.74
					: creature
						? 2.22
						: 1.88) +
		0.41 * boss;
	if (id === 5) aim.y += 0.45 * travel;
	if (creature || id === 6 || id === 0) aim.y += 0.31 * (1 - reveal);

	const halfHeight =
		lerp(lerp(load, span, reveal), impact, travel * 0.82) -
		punch * (finish ? 0.31 : 0.18) +
		recover * 0.46;
	const roll =
		sign *
		((id === 3 ? -0.074 : 0.046) * Math.sin(p * Math.PI * 2) + punch * 0.044);
	return { angle, elevation, halfHeight, roll };
}
