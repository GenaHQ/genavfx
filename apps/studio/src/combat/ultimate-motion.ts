import { type Beat, type Technique, ultimateId } from "@genavfx/combat";
import { type Group, MathUtils as M } from "three";
import type { Motion } from "./knight-motion";

// Hip height, torso lean and twist, hand XYZ, blade yaw and pitch.
// The launch/contact keys belong to knight-motion and are never overwritten.
type Pose = [number, number, number, number, number, number, number, number];
type Skill = typeof import("@genavfx/combat").ultimateSkills[number];
// The dragon palms share five ways to push with an open hand beside the weapon.
const palms = {
	thrust: [
		[0.64, 0.1, -1.18, -0.24, 1.22, 0.54, -1.86, 0.3],
		[0.7, 0.58, 0.72, 0.9, 1.36, -0.06, 0.34, 0.06],
	],
	low: [
		[0.56, 0.44, -0.92, -0.12, 0.74, 0.56, -1.6, -0.3],
		[0.66, 0.6, 0.66, 0.84, 0.94, -0.1, 0.4, -0.08],
	],
	lift: [
		[0.6, 0.5, -0.6, 0.12, 0.7, 0.44, -0.84, -0.42],
		[0.96, -0.2, 0.44, 0.62, 1.98, 0.02, 0.24, 1.02],
	],
	slam: [
		[0.98, -0.24, -0.2, 0.16, 2.12, 0.3, -0.3, 1.5],
		[0.58, 0.7, 0.3, 0.78, 0.64, 0.14, 0.12, -0.54],
	],
	sweep: [
		[0.72, 0.26, -1.2, -0.18, 1.3, 0.56, -2, 0.36],
		[0.76, 0.36, 1.14, 0.56, 1.3, -0.44, 1.66, 0.22],
	],
} satisfies Record<string, [Pose, Pose]>;
const keys: Record<Skill, [Pose, Pose]> = {
	"Heaven's Judgment": [
		[0.96, -0.19, -0.26, 0.16, 2.03, 0.23, -0.18, 1.39],
		[0.65, 0.6, 0.4, 0.66, 0.81, 0.12, 0.19, -0.42],
	],
	"Black Hole": [
		[0.68, 0.36, -0.9, 0.19, 0.97, 0.55, -1.36, 0.05],
		[0.87, -0.21, -0.64, 0.35, 1.51, 0.39, -0.49, 0.86],
	],
	"Thunder Dragon": [
		[0.72, 0.17, -1.08, -0.14, 1.59, 0.51, -1.79, 0.41],
		[0.71, 0.55, 0.96, 0.52, 1.32, -0.29, 1.24, 0.23],
	],
	"Time Fracture": [
		[0.65, 0.46, -0.82, 0.06, 0.77, 0.43, -1.96, -0.19],
		[0.91, -0.1, 0.74, 0.41, 1.88, -0.22, 0.91, 1.23],
	],
	"Crimson Moon": [
		[0.94, -0.12, -0.46, -0.06, 1.98, 0.34, -0.83, 2.22],
		[0.65, 0.57, 1.06, 0.29, 0.74, -0.42, 1.72, -0.24],
	],
	"Ice Prison": [
		[0.9, -0.07, 0.28, 0.49, 1.79, 0.14, 0.09, 1.04],
		[0.62, 0.67, -0.15, 0.78, 0.55, 0.29, -0.24, -0.25],
	],
	"Dimensional Rift": [
		[0.79, 0.18, 0.92, 0.28, 1.58, -0.31, 1.31, 0.44],
		[0.79, 0.34, -0.98, 0.21, 1.49, 0.61, -1.61, 0.17],
	],
	"Phoenix Rebirth": [
		[0.63, 0.52, -0.52, 0.32, 0.72, 0.39, -0.49, -0.37],
		[0.96, -0.23, 0.12, 0.34, 1.94, 0.26, -0.21, 1.1],
	],
	"Solar Nova": [
		[0.78, 0.22, -0.43, 0.53, 1.05, 0.28, -0.13, 0.97],
		[0.94, -0.15, 0.53, 0.57, 1.67, 0.12, 0.22, 0.45],
	],
	"Tidal Serpent": [
		[0.67, 0.36, 0.79, 0.34, 0.85, -0.21, 1.08, -0.14],
		[0.86, 0.18, -0.72, 0.24, 1.77, 0.48, -0.88, 0.83],
	],
	"Gravity Lance": [
		[0.77, -0.09, -0.96, -0.12, 1.32, 0.53, -0.29, 0.09],
		[0.64, 0.64, 0.37, 0.91, 1.16, 0.15, -0.06, -0.1],
	],
	"Jade Cyclone": [
		[0.83, 0.03, -0.92, 0.07, 1.88, 0.43, -1.62, 0.74],
		[0.75, 0.35, 1.06, 0.38, 1.12, -0.32, 1.62, 0.06],
	],
	Starfall: [
		[0.97, -0.16, 0.49, 0.34, 2.05, -0.11, 0.73, 1.28],
		[0.69, 0.53, -0.49, 0.56, 0.93, 0.42, -0.61, -0.31],
	],
	"Aurora Prism": [
		[0.79, 0.09, 0.47, 0.39, 1.58, -0.19, 0.62, 1.53],
		[0.92, -0.09, -0.24, 0.58, 1.69, 0.39, -0.45, 0.58],
	],
	"Imperial Dragon": [
		[0.7, 0.24, -1.14, -0.21, 1.72, 0.49, -1.93, 0.88],
		[0.66, 0.62, 0.81, 0.73, 1.21, -0.18, 0.66, -0.12],
	],
	"Vermilion Phoenix": [
		[0.98, -0.24, -0.37, 0.09, 2.08, 0.35, -0.41, 1.71],
		[0.74, 0.44, 0.56, 0.71, 1.42, -0.09, 0.38, 0.27],
	],
	"White Tiger": [
		[0.6, 0.58, -0.88, -0.07, 0.86, 0.56, -1.52, -0.31],
		[0.84, 0.31, 1.04, 0.61, 1.38, -0.38, 1.44, 0.34],
	],
	"Black Tortoise": [
		[0.92, -0.14, 0.18, 0.42, 1.93, 0.17, 0.11, 1.32],
		[0.58, 0.71, 0.05, 0.74, 0.6, 0.21, -0.08, -0.56],
	],
	"Dharma Colossus": [
		[0.86, -0.08, -0.79, 0.04, 1.49, 0.47, -0.92, 1.08],
		[0.72, 0.42, 0.62, 0.88, 1.46, 0.03, 0.09, 0.04],
	],
	"Myriad Swords": [
		[0.96, -0.17, 0.21, 0.21, 2.11, 0.19, 0.18, 1.55],
		[0.76, 0.39, -0.34, 0.84, 1.52, 0.27, -0.27, 0.06],
	],
	"Buddha Palm": [
		[0.94, -0.21, -0.12, 0.24, 2.12, 0.29, -0.24, 1.44],
		[0.61, 0.66, 0.33, 0.77, 0.71, 0.16, 0.12, -0.49],
	],
	"Kun Peng": [
		[0.97, -0.22, -0.52, 0.02, 2.06, 0.38, -0.62, 1.63],
		[0.68, 0.57, 0.72, 0.76, 1.12, -0.14, 0.52, -0.22],
	],
	"Thunder Suanni": [
		[0.62, 0.52, -0.94, -0.1, 1.02, 0.55, -1.44, -0.12],
		[0.8, 0.38, 0.88, 0.7, 1.5, -0.24, 1.02, 0.42],
	],
	"Six Realms Wheel": [
		[0.84, -0.04, 0.66, 0.31, 1.62, -0.12, 0.84, 0.96],
		[0.78, 0.3, -0.72, 0.52, 1.55, 0.5, -0.98, 0.3],
	],
	"Bell of Ages": [
		[0.95, -0.18, 0.1, 0.36, 2.04, 0.2, 0.05, 1.36],
		[0.6, 0.68, -0.06, 0.76, 0.66, 0.24, -0.1, -0.5],
	],
	"Nine-Leaf Sword": [
		[0.88, -0.1, -0.7, 0.05, 1.86, 0.42, -1.08, 1.86],
		[0.7, 0.5, 0.94, 0.66, 1.18, -0.32, 1.36, 0.02],
	],
	"Mirrored Selves": [
		[0.74, 0.2, -1.02, -0.16, 1.44, 0.52, -1.7, 0.52],
		[0.72, 0.52, 0.78, 0.78, 1.34, -0.16, 0.8, 0.12],
	],
	"Divine Willow": [
		[0.94, -0.16, 0.34, 0.4, 1.96, 0.06, 0.26, 1.22],
		[0.8, 0.28, -0.4, 0.72, 1.6, 0.34, -0.36, 0.5],
	],
	"Heavenly Tribulation": [
		[0.98, -0.23, 0.06, 0.2, 2.14, 0.24, 0.02, 1.58],
		[0.63, 0.64, 0.24, 0.74, 0.74, 0.18, 0.1, -0.46],
	],
	"Repentant Dragon Palm": palms.thrust,
	"Soaring Dragon Palm": palms.slam,
	"Field Dragon Palm": palms.low,
	"Wild Goose Palm": palms.lift,
	"Hidden Dragon Palm": palms.slam,
	"River Dragon Palm": palms.low,
	"Coiling Dragon Palm": palms.thrust,
	"Abyss Dragon Palm": palms.lift,
	"Twin Dragon Palm": palms.lift,
	"Tail Sweep Palm": palms.sweep,
	"Sudden Dragon Palm": palms.thrust,
	"Six Dragon Palm": palms.lift,
	"Cloud Dragon Palm": palms.slam,
	"Waning Dragon Palm": palms.thrust,
	"Warring Dragon Palm": palms.sweep,
	"Frost Dragon Palm": palms.low,
	"Ram Horn Palm": palms.thrust,
	"Quaking Dragon Palm": palms.slam,
};

/** Blows that come down on the defender, and blows that turn them round. */
const crushing = new Set<Technique>([
	"Heaven's Judgment",
	"Ice Prison",
	"Black Tortoise",
	"Buddha Palm",
	"Bell of Ages",
	"Heavenly Tribulation",
	"Soaring Dragon Palm",
	"Cloud Dragon Palm",
	"Quaking Dragon Palm",
]);
const slashing = new Set<Technique>([
	"Crimson Moon",
	"Dimensional Rift",
	"White Tiger",
	"Nine-Leaf Sword",
	"Tail Sweep Palm",
]);

function stance(m: Motion, hand: Group, key: Pose, weight: number) {
	const [height, lean, twist, x, y, z, yaw, pitch] = key;
	m.height = M.lerp(m.height, height, weight);
	m.twist = M.lerp(m.twist, twist, weight);
	m.lean = M.lerp(m.lean, lean, weight);
	m.wrist.x = M.lerp(m.wrist.x, x, weight);
	m.wrist.y = M.lerp(m.wrist.y, y, weight);
	m.wrist.z = M.lerp(m.wrist.z, z, weight);
	hand.rotation.y = M.lerp(hand.rotation.y, yaw, weight);
	hand.rotation.z = M.lerp(hand.rotation.z, pitch, weight);
}

export function ultimateStrike(
	name: Technique,
	m: Motion,
	hand: Group,
	p: number,
	blocked: boolean,
	ranged: boolean,
) {
	if (ultimateId(name) < 0) return;
	const [load, finish] = keys[name as Skill];
	const at = ranged ? 0.42 : 0.68;
	const wind =
		M.smoothstep(p, 0, at * 0.63) * (1 - M.smoothstep(p, at * 0.78, at));
	const follow =
		M.smoothstep(p, at, at + 0.104) *
		(1 - M.smoothstep(p, at + 0.136, ranged ? 0.88 : 1));
	stance(m, hand, load, wind);
	stance(m, hand, finish, !ranged && blocked ? 0 : follow);
	// Cross the body with the free arm before counterbalancing the cut.
	m.support.x = M.lerp(m.support.x, 0.56, wind);
	m.support.y = M.lerp(m.support.y, 1.3 - 0.31 * load[1], wind);
	m.support.z = M.lerp(m.support.z, -0.16, wind);
	if (ranged) {
		m.front = Math.max(
			m.front,
			M.smoothstep(p, 0.15, 0.32) * (1 - M.smoothstep(p, 0.69, 0.87)),
		);
		m.back = Math.max(
			m.back,
			M.smoothstep(p, 0.27, 0.41) * (1 - M.smoothstep(p, 0.62, 0.78)),
		);
	}
	m.wind = Math.max(m.wind, wind);
}

export function ultimateDefense(beat: Beat, p: number, m: Motion, hand: Group) {
	if (ultimateId(beat.attack) < 0 || beat.outcome !== "hit") return;
	const brace =
		M.smoothstep(p, 0.24, 0.59) * (1 - M.smoothstep(p, 0.68, 0.747));
	const stagger =
		M.smoothstep(p, 0.68, 0.759) * (1 - M.smoothstep(p, 0.79, 0.96));
	const recovery =
		M.smoothstep(p, 0.777, 0.87) * (1 - M.smoothstep(p, 0.87, 1));
	const crush = crushing.has(beat.attack);
	const pull =
		beat.attack === "Black Hole" || beat.attack === "Six Realms Wheel";
	const slash = slashing.has(beat.attack);
	m.height -= 0.14 * brace + (crush ? 0.13 : 0) * stagger + 0.11 * recovery;
	m.lean +=
		(pull ? -0.2 : 0.23) * brace +
		(pull ? 1.34 : crush ? 0.73 : 0) * stagger +
		0.29 * recovery;
	m.twist += (slash ? -0.64 : 0.34) * brace + (slash ? 1.68 : 0.18) * stagger;
	hand.rotation.z += (crush ? 0.98 : 0.55) * brace - 0.76 * stagger;
	hand.rotation.y -= (slash ? 1.22 : 0.36) * brace;
	m.wrist.x += 0.08 * brace + (pull ? 0.74 : 0) * stagger;
	m.wrist.y += (crush ? 0.48 : 0.15) * brace - (crush ? 0.61 : 0.19) * stagger;
	m.support.y += 0.33 * brace - 0.25 * stagger;
	m.wind = Math.max(m.wind, brace);
	m.front = M.lerp(m.front, 1, brace);
	m.back = M.lerp(m.back, 0, brace);
}

// Both casters hold their own weapon towards the collision until the burst.
export function clashPose(m: Motion, hand: Group, p: number, staff: boolean) {
	const pressure =
		M.smoothstep(p, 0.42, 0.55) * (1 - M.smoothstep(p, 0.68, 0.747));
	const push = pressure * Math.sin((p - 0.55) * Math.PI * 16);
	const recoil =
		M.smoothstep(p, 0.68, 0.756) * (1 - M.smoothstep(p, 0.79, 0.99));
	stance(
		m,
		hand,
		[
			0.68 - 0.035 * push,
			0.54 + 0.09 * push,
			0.39,
			0.78 + 0.075 * push,
			1.29 + 0.047 * push,
			0.11,
			-0.06,
			0.07,
		],
		pressure,
	);
	stance(m, hand, [0.77, -0.38, -0.54, 0.09, 1.47, 0.51, -0.92, 0.86], recoil);
	m.front = M.lerp(m.front, 1, pressure);
	m.back = M.lerp(m.back, 1, pressure);
	m.rush = Math.max(m.rush, pressure);
	if (staff)
		m.support.set(-0.32, 0, 0).applyQuaternion(hand.quaternion).add(m.wrist);
	else {
		m.support.x = M.lerp(m.support.x, 0.42, pressure);
		m.support.y = M.lerp(m.support.y, 1.29, pressure);
		m.support.z = M.lerp(m.support.z, 0.01, pressure);
	}
}
