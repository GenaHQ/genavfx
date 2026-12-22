import * as T from "three";
import type { Weapon } from "../../../examples/three-combat/src/armory";
import { box, mesh, tube } from "../../../examples/three-combat/src/stage";

type Finish = Record<"plate" | "trim" | "glow" | "dark", T.Material>;

/** Local X runs from the wrist to the impact or projectile socket. */
export function equip(
	g: T.Group,
	type: Weapon,
	{ plate, trim, glow, dark }: Finish,
) {
	const shard = new T.OctahedronGeometry();
	function jewel(
		mat: T.Material,
		x: number,
		y: number,
		w: number,
		h: number,
		d: number,
	) {
		mesh(g, shard, mat, x, y).scale.set(w, h, d);
	}
	function shaft(mat: T.Material, a: number, b: number, r: number, end = r) {
		const rod = tube(g, mat, end, r, b - a, 0, 8);
		rod.rotation.z = -Math.PI / 2;
		rod.position.x = (a + b) / 2;
	}
	// A thicker inlay passes through the body and appears on both faces.
	function forge(
		mat: T.Material,
		depth: number,
		bevel: number,
		xy: number[],
		mirror = false,
	) {
		const shape = new T.Shape();
		shape.moveTo(xy[0], xy[1]);
		for (let i = 2; i < xy.length; i += 2) shape.lineTo(xy[i], xy[i + 1]);
		shape.closePath();
		const geo = new T.ExtrudeGeometry(shape, {
			depth,
			bevelSize: bevel,
			bevelThickness: bevel,
			bevelSegments: 1,
		});
		mesh(g, geo, mat, 0, 0, -depth / 2);
		if (mirror) mesh(g, geo, mat, 0, 0, -depth / 2).scale.y = -1;
	}
	if (type === "Bow") {
		tube(g, dark, 0.042, 0.042, 0.33, 0);
		forge(
			plate,
			0.048,
			0.009,
			[
				0.071, 0.1, 0.027, 0.34, -0.246, 0.67, -0.285, 0.76, -0.31, 0.69,
				-0.135, 0.41, -0.059, 0.12,
			],
			true,
		);
		forge(
			trim,
			0.07,
			0.005,
			[
				-0.062, 0.12, -0.108, 0.3, -0.236, 0.415, -0.127, 0.37, -0.078, 0.34,
				0.025, 0.13,
			],
			true,
		);
		forge(
			glow,
			0.081,
			0.002,
			[0.02, 0.15, -0.026, 0.33, -0.245, 0.62, -0.064, 0.32],
			true,
		);
		for (const s of [-1, 1]) {
			tube(g, trim, 0.06, 0.06, 0.042, 0.116 * s);
			jewel(trim, -0.286, 0.745 * s, 0.041, 0.072, 0.04);
			jewel(glow, 0.023, 0.19 * s, 0.034, 0.062, 0.066);
		}
		// The rig clones the final child and stretches each half independently.
		box(g, glow, 0.009, 1.49, 0.009, -0.286);
		return 0.12;
	}
	if (type === "Orb" || type === "Staff") {
		const staff = type === "Staff";
		const x = staff ? 0.75 : 0.31;
		if (staff) {
			shaft(dark, -0.68, 0.58, 0.04);
			shaft(trim, -0.73, -0.6, 0.014, 0.061);
			shaft(plate, 0.18, 0.53, 0.032, 0.065);
			shaft(glow, 0.405, 0.438, 0.059);
			shaft(trim, 0.47, 0.56, 0.062, 0.09);
			forge(
				trim,
				0.045,
				0.006,
				[0.49, 0.044, 0.6, 0.132, 0.78, 0.247, 0.6, 0.206, 0.535, 0.153],
				true,
			);
			forge(
				plate,
				0.068,
				0.005,
				[0.439, 0.054, 0.586, 0.108, 0.685, 0.19, 0.559, 0.15],
				true,
			);
			jewel(glow, x, 0, 0.173, 0.101, 0.101);
		} else {
			mesh(g, new T.IcosahedronGeometry(0.117, 1), glow, x);
			mesh(g, new T.TorusGeometry(0.128, 0.015, 6, 18), plate, x).rotation.x =
				1.09;
			mesh(g, new T.TorusGeometry(0.153, 0.012, 6, 18), trim, x).rotation.y =
				-0.81;
		}
		mesh(g, new T.TorusGeometry(0.192, 0.014, 6, 24), trim, x);
		for (const s of [-1, 1]) {
			jewel(plate, x, 0.189 * s, 0.059, 0.083, 0.052);
			jewel(glow, x, 0.189 * s, 0.032, 0.049, 0.072);
		}
		return x;
	}
	const end = type === "Spear" ? -0.59 : type === "Hammer" ? -0.22 : -0.2;
	shaft(dark, end, type === "Sword" ? 0.18 : 1.06, 0.04);
	shaft(trim, end - 0.03, end + 0.048, 0.061, 0.048);
	shaft(plate, 0.094, 0.189, 0.049, 0.064);
	if (type === "Hammer") {
		shaft(plate, 0.58, 0.94, 0.04, 0.091);
		shaft(trim, 0.8, 0.93, 0.081, 0.107);
		shaft(glow, 0.76, 0.798, 0.078);
		forge(
			dark,
			0.252,
			0.026,
			[0.96, -0.246, 1.28, -0.246, 1.28, 0.246, 0.96, 0.246],
		);
		forge(
			trim,
			0.291,
			0.014,
			[0.936, 0.287, 0.952, 0.209, 1.288, 0.209, 1.304, 0.287],
			true,
		);
		forge(
			plate,
			0.29,
			0.017,
			[
				0.948, 0.318, 0.973, 0.351, 1.267, 0.351, 1.292, 0.318, 1.292, 0.291,
				0.948, 0.291,
			],
			true,
		);
		forge(trim, 0.321, 0.01, [0.958, 0, 1.12, -0.193, 1.282, 0, 1.12, 0.193]);
		forge(plate, 0.35, 0.006, [0.992, 0, 1.12, -0.149, 1.248, 0, 1.12, 0.149]);
		forge(glow, 0.372, 0.003, [1.042, 0, 1.12, -0.103, 1.198, 0, 1.12, 0.103]);
		return 1.32;
	}
	if (type === "Spear") {
		shaft(plate, 0.702, 1.068, 0.033, 0.068);
		shaft(trim, 0.924, 0.987, 0.068);
		forge(trim, 0.028, 0.009, [0.999, 0, 1.134, 0.114, 1.59, 0, 1.134, -0.114]);
		forge(plate, 0.061, 0.004, [0.961, 0, 1.14, 0.076, 1.51, 0, 1.14, -0.076]);
		forge(glow, 0.075, 0.002, [1.031, 0, 1.14, 0.03, 1.435, 0, 1.14, -0.03]);
		forge(
			plate,
			0.04,
			0.006,
			[0.944, 0.04, 1.009, 0.133, 1.196, 0.174, 1.054, 0.092],
			true,
		);
		return 1.6;
	}
	forge(
		trim,
		0.031,
		0.013,
		[0.18, -0.085, 1.159, -0.064, 1.407, 0, 1.159, 0.064, 0.18, 0.085],
	);
	forge(
		dark,
		0.062,
		0.005,
		[0.18, -0.047, 1.11, -0.031, 1.296, 0, 1.11, 0.031, 0.18, 0.047],
	);
	forge(glow, 0.079, 0.002, [0.344, 0, 0.51, -0.021, 1.211, 0, 0.51, 0.021]);
	forge(
		plate,
		0.083,
		0.009,
		[
			0.108, 0.018, 0.143, 0.153, 0.312, 0.215, 0.214, 0.098, 0.398, 0.034,
			0.184, -0.012,
		],
		true,
	);
	forge(trim, 0.111, 0.005, [0.123, 0, 0.196, 0.073, 0.334, 0, 0.196, -0.073]);
	jewel(plate, end, 0, 0.062, 0.07, 0.07);
	return 1.42;
}
