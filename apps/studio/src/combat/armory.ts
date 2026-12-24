import * as T from "three";
import { box, lit, mesh, solid, tube } from "./stage";
export const weapons = [
	"Auto",
	"Sword",
	"Katana",
	"Spear",
	"Axe",
	"Hammer",
	"Bow",
	"Staff",
	"Orb",
	"Floating blade",
] as const;
export type Weapon = (typeof weapons)[number];
export function equip(g: T.Group, type: Weapon) {
	const leather = solid(0x293143),
		gold = solid(0xeda458),
		silver = solid(0xcce7fb),
		glow = lit(0x68edff);
	const shaft = (a: number, b: number, r: number, mat: T.Material) => {
		const rod = tube(g, mat, r, r, b - a, 0, 8);
		rod.rotation.z = -Math.PI / 2;
		rod.position.x = (a + b) / 2;
	};
	if (type === "Orb" || type === "Staff") {
		const staff = type === "Staff";
		const x = staff ? 0.75 : 0.31;
		if (staff) {
			shaft(-0.68, 0.61, 0.041, leather);
			shaft(0.5, 0.63, 0.056, gold);
			shaft(-0.73, -0.6, 0.056, gold);
		}
		mesh(g, new T.IcosahedronGeometry(0.125), glow, x);
		mesh(g, new T.TorusGeometry(0.195, 0.015, 5, 12), gold, x);
		return x;
	}
	if (type === "Bow") {
		shaft(-0.04, 0.1, 0.045, gold);
		for (const s of [-1, 1]) {
			box(g, silver, 0.055, 0.45, 0.05, 0.023, 0.21 * s).rotation.z = 0.35 * s;
			box(g, gold, 0.053, 0.4, 0.05, -0.17, 0.58 * s).rotation.z = 0.63 * s;
		}
		box(g, glow, 0.009, 1.49, 0.009, -0.286);
		return 0.12;
	}
	if (type === "Hammer" || type === "Axe") {
		shaft(-0.18, 1.17, 0.04, leather);
		shaft(0.87, 1.16, 0.055, gold);
		if (type === "Hammer") {
			box(g, leather, 0.37, 0.63, 0.29, 1.12);
			for (const s of [-1, 1]) {
				box(g, gold, 0.395, 0.079, 0.32, 1.12, s * 0.25);
				box(g, silver, 0.39, 0.074, 0.31, 1.12, s * 0.33);
			}
		} else {
			mesh(
				g,
				new T.CylinderGeometry(0.27, 0.1, 0.42, 6),
				silver,
				1.1,
				-0.15,
			).rotation.x = Math.PI;
			box(g, gold, 0.16, 0.25, 0.14, 1.11, 0.15);
		}
		box(g, glow, 0.122, 0.122, 0.33, 1.12).rotation.z = 0.785;
		return type === "Axe" ? 1.37 : 1.32;
	}
	if (type === "Spear") {
		shaft(-0.59, 1.05, 0.033, leather);
		shaft(0.91, 1.06, 0.051, gold);
		mesh(g, new T.OctahedronGeometry(1), silver, 1.29).scale.set(
			0.31,
			0.089,
			0.063,
		);
		box(g, glow, 0.37, 0.018, 0.107, 1.25);
		return 1.6;
	}
	const start = type === "Floating blade" ? 0.43 : 0.17;
	if (type !== "Floating blade") {
		shaft(-0.2, start, 0.036, leather);
		shaft(-0.23, -0.16, 0.047, gold);
	}
	box(g, gold, 0.055, type === "Katana" ? 0.19 : 0.33, 0.104, start);
	const blade = new T.Shape();
	blade.moveTo(start, -0.064);
	blade.lineTo(start, 0.064);
	if (type === "Katana") {
		blade.quadraticCurveTo(0.94, 0.044, 1.42, 0.23);
		blade.quadraticCurveTo(1.25, 0.034, start, -0.064);
	} else {
		blade.lineTo(1.18, 0.055);
		blade.lineTo(1.42, 0);
		blade.lineTo(1.18, -0.055);
	}
	blade.closePath();
	mesh(
		g,
		new T.ExtrudeGeometry(blade, {
			depth: 0.042,
			bevelSize: 0.008,
			bevelThickness: 0.008,
			bevelSegments: 1,
		}),
		silver,
		0,
		0,
		-0.021,
	);
	box(g, glow, 1 - start, 0.019, 0.064, (1 + start) / 2);
	if (type === "Katana") {
		g.rotation.z = -Math.atan2(0.23, 1.42);
		return Math.hypot(1.42, 0.23);
	}
	return 1.42;
}

export function poseBowString(parts: T.Object3D[], draw: number) {
	parts.forEach((part, i) => {
		const side = i === 0 ? 1 : -1;
		const pull = draw * 0.41;
		part.position.set(-0.286 - pull / 2, side * 0.3725, 0);
		part.rotation.z = -side * Math.atan2(pull, 0.745);
		part.scale.y = Math.hypot(pull, 0.745) / 1.49;
	});
}
