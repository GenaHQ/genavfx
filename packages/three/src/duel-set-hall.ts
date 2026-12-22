import * as THREE from "three";
import type { Masonry } from "./duel-set-geometry";

/**
 * Add the moonlit hall to the lit and glowing batches and its candle lights to the group.
 * The caller builds the batch meshes.
 */
export function buildHall(group: THREE.Group, stone: Masonry, glow: Masonry) {
	const brass = 0xc18b52;
	const slate = 0x404761;
	const rim = 0x75809c;
	const tau = 2 * Math.PI;
	stone.box(0x141526, 0, -0.17, 1, 24, 0.25, 32);
	for (let x = -11; x <= 11; x++)
		for (let z = -12; z <= 13; z++) {
			stone.box(
				0x38415b,
				x,
				-0.065,
				z,
				0.99,
				0.13,
				0.99,
				0,
				0.65 + stone.random() * 0.5,
			);
		}
	for (const radius of [4.9, 5.06, 5.5]) {
		stone.add(
			new THREE.RingGeometry(radius, radius + 0.035, 96).rotateX(-Math.PI / 2),
			brass,
			0,
			0.004,
			0,
		);
	}
	for (let i = 0; i < 48; i++) {
		const a = (tau * i) / 48;
		stone.add(
			new THREE.OctahedronGeometry(0.14).scale(1, 0.07, 1),
			brass,
			5.3 * Math.cos(a),
			0.006,
			5.3 * Math.sin(a),
		);
	}
	stone.box(0x25263f, 0, 7, -12, 24, 14, 0.5);
	stone.box(0x171932, 0, 13, 1, 24, 1, 31);
	for (const side of [-1, 1])
		stone.box(0x24273f, side * 11.5, 7, 1, 0.4, 14, 31);
	// Rose window and clustered lancets
	for (const x of [-7.6, 0, 7.6]) {
		const ring = (cx: number, cy: number, r: number, t: number) =>
			stone.add(new THREE.TorusGeometry(r, t, 6, 36), rim, cx, cy, -11.38);
		glow.add(new THREE.CircleGeometry(2.59, 64), 0x7bb2fa, x, 5.25, -11.67);
		ring(x, 5.25, 2.7, 0.19);
		ring(x, 5.25, 2.38, 0.065);
		ring(x, 5.25, 0.58, 0.09);
		for (let i = 0; i < 12; i++) {
			const a = (i * tau) / 12;
			const c = Math.cos(a),
				s = Math.sin(a);
			ring(x + c * 1.89, 5.25 + s * 1.89, 0.48, 0.058);
			stone.box(slate, x + c, 5.25 + s, -11.44, 0.94, 0.095, 0.22, a);
			glow.add(
				new THREE.CircleGeometry(0.39, 16),
				i % 2 ? 0xb2f3ff : 0xb9bcff,
				x + c * 1.89,
				5.25 + s * 1.89,
				-11.56,
			);
		}
		for (let k = -3; k <= 3; k++) {
			const h = 1.65 + 0.11 * k * k;
			glow.box(0x6288d4, x + k * 0.68, 0.78 + h / 2, -11.7, 0.47, h, 0.08);
		}
	}
	// Pointed vault ribs span the aisle and the smaller bays behind it.
	function rib(x: number, y: number, z: number, r: number) {
		for (const side of [-1, 1]) {
			const path = new THREE.QuadraticBezierCurve3(
				new THREE.Vector3(x + side * r, y, z),
				new THREE.Vector3(x + side * r, y + r * 0.63, z),
				new THREE.Vector3(x, y + r * 0.91, z),
			);
			stone.add(new THREE.TubeGeometry(path, 16, 0.21, 8), rim, 0, 0, 0);
		}
	}
	function pillar(x: number, z: number, h: number) {
		stone.column(slate, x, h / 2, z, 0.52, h, 0.45);
		for (const y of [0.25, 0.66, h - 0.28, h]) {
			stone.column(rim, x, y, z, 0.73, 0.24, 0.65);
			stone.column(brass, x, y + 0.15, z, 0.68, 0.065);
		}
		for (let i = 0; i < 8; i++)
			stone.column(
				rim,
				x + 0.48 * Math.cos((i * tau) / 8),
				h / 2,
				z + 0.48 * Math.sin((i * tau) / 8),
				0.095,
				h,
			);
	}
	for (const x of [-7.6, 0, 7.6]) rib(x, 4.9, -9.6, 3.8);
	for (const x of [-11.4, -3.8, 3.8, 11.4]) pillar(x, -9.6, 4.9);
	for (const z of [-7, -2, 3, 8, 13]) {
		for (const side of [-1, 1]) pillar(side * 7.3, z, 5.7);
		rib(0, 5.7, z, 7.3);
	}
	function candle(x: number, y: number, z: number) {
		stone.column(0xffce97, x, y + 0.14, z, 0.065, 0.28);
		glow.add(
			new THREE.OctahedronGeometry(0.082).scale(0.82, 1.92, 0.82),
			0xffdf94,
			x,
			y + 0.4,
			z,
			2,
		);
	}
	const light = (x: number, y: number, z: number) => {
		const lamp = new THREE.PointLight(0xff9d48, 16, 7);
		lamp.position.set(x, y, z);
		group.add(lamp);
	};
	for (const side of [-1, 1]) {
		const x = 6.25 * side;
		light(x, 1.7, -2.4);
		for (let i = 0; i < 12; i++)
			candle(x + stone.random() - 0.5, 0, -3 + stone.random() * 1.4);
		for (const y of [0.3, 1.25]) stone.column(brass, x, y, -2.6, 0.32, 0.12);
		stone.column(brass, x, 0.73, -2.6, 0.09, 1.45);
		for (let k = -2; k <= 2; k++) candle(x + k * 0.126, 1.31, -2.6);
	}
	light(0, 5.2, -4);
	stone.column(brass, 0, 8.6, -4, 0.045, 7.8);
	for (const r of [0.86, 1.66]) {
		const y = 6.2 - r;
		stone.add(
			new THREE.TorusGeometry(r, 0.079, 8, 48).rotateX(Math.PI / 2),
			brass,
			0,
			y,
			-4,
		);
		for (let i = 0; i < 16; i++) {
			const a = (i * tau) / 16;
			const x = r * Math.cos(a),
				z = r * Math.sin(a) - 4;
			candle(x, y, z);
			stone.column(brass, x, y - 0.18, z, 0.012, 0.36, 0.067);
			if (i % 4 === 0)
				stone.add(
					new THREE.TubeGeometry(
						new THREE.LineCurve3(
							new THREE.Vector3(x, y, z),
							new THREE.Vector3(0, 7, -4),
						),
						1,
						0.032,
						5,
					),
					brass,
					0,
					0,
					0,
				);
		}
	}
}
