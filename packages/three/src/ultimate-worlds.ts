import * as T from "three";
import { Masonry } from "./duel-set-geometry";
import { astralAltar } from "./ultimate-world-astral-altar";
import { celestialCourt } from "./ultimate-world-celestial-court";
import { orchard } from "./ultimate-world-orchard";
import { weathered } from "./ultimate-world-stonework";
import { ground, sky } from "./ultimate-world-surfaces";

// Horizon, zenith, sun, key light, ambient sky, haze density.
const palettes: Record<number, number[]> = {
	2: [0x775778, 0x141936, 0xff9675, 0xffbed7, 0xccd6ff, 0.048],
	3: [0x9e351e, 0x180d24, 0xff6912, 0xff762b, 0xffbfaa, 0.047],
	4: [0xc2e6fb, 0x2879d8, 0xffebb3, 0xffdf90, 0xfffaff, 0.029],
	5: [0x281748, 0x070922, 0x310542, 0x57ceff, 0xd7c1ff, 0.042],
	6: [0x74b8dc, 0x132654, 0xc2faff, 0x88eaff, 0xc5edff, 0.033],
	7: [0xd38b55, 0x43324a, 0xffb434, 0xffbd68, 0xffe2cc, 0.028],
	8: [0xc27256, 0x181a4b, 0xffbe72, 0xffc68c, 0xbcbcff, 0.021],
	9: [0x26407c, 0x050720, 0xe2f0ff, 0xd6e2ff, 0x9aa2dc, 0.016],
};

/** The two settings with a sky and worn stone of their own. */
const moods: Record<number, "dusk" | "night"> = { 8: "dusk", 9: "night" };

export function worldFog(index: number) {
	const p = palettes[index];
	return new T.FogExp2(p[0], p[5]);
}

function islands(rock: Masonry) {
	const rand = () => rock.random();
	function island(x: number, y: number, z: number, r: number) {
		rock.column(0x4d5069, x, y - r * 0.69, z, 0.12 * r, r * 1.3, r);
		rock.column(0x66a54c, x, y - r * 0.02, z, r, r * 0.04);
		for (let j = 0; j < 20; j++) {
			const a = j * 2.4,
				X = x + Math.cos(a) * r * 0.81,
				Z = z + Math.sin(a) * r * 0.81;
			rock.add(
				new T.DodecahedronGeometry(1).scale(
					0.23 * r,
					(0.27 + rand() * 0.37) * r,
					0.23 * r,
				),
				0x63617a,
				X,
				y - 0.58 * r,
				Z,
				0.5 + rand(),
			);
			if (r < 6 && j % 4 === 0) {
				const h = r * (0.29 + rand() * 0.64);
				rock.column(0x365468, X, y + h * 0.46, Z, h * 0.21, h, 0.02);
			}
		}
	}
	island(0, 0, 0, 6.35);
	for (let i = 0; i < 34; i++) {
		const a = 2.4 * i,
			d = 15 + rand() * 27;
		island(
			Math.sin(a) * d,
			rand() * 12 - 6,
			Math.cos(a) * d,
			1.3 + rand() * 3.6,
		);
	}
	for (let i = 0; i < 2300; i++) {
		const a = rand() * Math.PI * 2,
			r = 6.1 * Math.sqrt(rand());
		const x = r * Math.sin(a),
			z = r * Math.cos(a);
		const h = (0.04 + rand() * 0.19) * (Math.abs(z) < 1.8 ? 0.28 : 1);
		rock.add(
			new T.ConeGeometry(0.046, h, 3).rotateZ(-0.5),
			i % 29 ? 0x9ac847 : 0xffeba9,
			x,
			h * 0.38,
			z,
			0.33 + rand(),
		);
	}
}

function towers(stone: Masonry, glow: Masonry, cyber: boolean) {
	const rand = () => stone.random();
	for (let i = 0; i < 100; i++) {
		const a = i * 2.4,
			d = 11 + rand() * 22,
			x = d * Math.sin(a),
			z = d * Math.cos(a);
		const h = (0.2 + rand()) * (cyber ? 17 : 13);
		if (cyber) {
			const tint = i % 3 ? 0x328af5 : 0xec3094;
			stone.box(0x191838, x, h * 0.5, z, 2.7, h, 2.7);
			glow.box(tint, x, h - 0.26, z, 2.74, 0.07, 2.74);
			glow.box(tint, x - 1.22, h * 0.5, z, 0.05, h, 2.74);
			for (let j = 1; j < h - 0.8; j += 0.51) {
				if (rand() < 0.35) continue;
				glow.box(
					tint,
					x + 0.37,
					j,
					z,
					1.54,
					0.1,
					2.74,
					0,
					0.12 + rand() * 0.26,
				);
			}
		} else {
			const lean = (rand() - 0.5) * 0.65;
			stone.add(
				new T.CylinderGeometry(0.6, 2.6, h, 6).rotateZ(lean),
				0x2f1d32,
				x,
				h * 0.43,
				z,
				0.4 + rand(),
			);
			if (i % 6 === 0) glow.column(0xff4814, x, 3, z, 0.35, 6, 0.14);
		}
	}
	if (cyber) {
		for (let i = 0; i < 4; i++) {
			const r = 7 + i * 0.27;
			glow.add(
				new T.TorusGeometry(r, i === 1 ? 0.055 : 0.016, 5, 128).rotateX(
					Math.PI / 2,
				),
				i % 2 ? 0xa223aa : 0x1b98ff,
				0,
				0.09 + i * 0.09,
				0,
			);
		}
	} else {
		for (const side of [-1, 1]) {
			for (let j = 0; j < 27; j++) {
				stone.add(
					new T.TorusGeometry(0.36, 0.084, 6, 12)
						.scale(0.85, 1.4, 1)
						.rotateY(j % 2 ? 1.2 : 0.06),
					0x443138,
					side * (5.7 + 0.3 * j),
					0.72 * j,
					-6,
				);
			}
		}
	}
}

function frontier(stone: Masonry, winter: boolean) {
	const rand = () => stone.random();
	for (let i = 0; i < 90; i++) {
		const a = 2.4 * i,
			d = 29 + rand() * 18,
			x = d * Math.sin(a),
			z = d * Math.cos(a);
		const h = 4 + rand() * (winter ? 14 : 7);
		stone.add(
			new T.ConeGeometry(9, h, 6),
			winter ? 0x517496 : 0x6d4645,
			x,
			h * 0.5,
			z,
		);
		if (winter)
			stone.add(
				new T.ConeGeometry(3.3, h * 0.36, 6),
				0xedfcff,
				x,
				h * 0.82 + 0.05,
				z,
			);
	}
	if (winter) {
		for (let i = 0; i < 155; i++) {
			const a = 2.4 * i,
				d = 14 + rand() * 13,
				x = d * Math.sin(a),
				z = d * Math.cos(a);
			const h = 0.95 + rand() * 4;
			for (let j = 0; j < 3; j++) {
				stone.column(
					0x173d54,
					x,
					h * (0.26 + 0.22 * j),
					z,
					h * (0.24 - 0.047 * j),
					h * 0.55,
					0,
				);
				stone.column(
					0x99cae9,
					x,
					h * (0.33 + 0.22 * j),
					z,
					h * (0.19 - 0.04 * j),
					h * 0.45,
					0,
				);
			}
		}
	} else {
		for (let i = 0; i < 28; i++) {
			const x = (i % 2 ? 1 : -1) * (5 + rand() * 17),
				z = -8 - rand() * 15;
			const h = 3 + rand() * 3;
			stone.column(0x473338, x, h * 0.5, z, 0.064, h);
			stone.box(0x533126, x, h - 0.09, z, 1.42, 0.065, 0.065);
			stone.box(x < 0 ? 0x264680 : 0xa32223, x, h - 1.22, z, 1.21, 2.2, 0.04);
			stone.box(0xefbd7d, x, h - 1, z + 0.026, 0.56, 0.56, 0.025, Math.PI / 4);
		}
		for (let i = 0; i < 1700; i++) {
			const x = rand() * 34 - 17,
				z = rand() * 24 - 17;
			if (Math.abs(z) < 2.4 && Math.abs(x) < 5) continue;
			stone.add(
				new T.ConeGeometry(0.045, 0.12 + rand() * 0.32, 3).rotateZ(
					rand() - 0.5,
				),
				0x996335,
				x,
				0.05,
				z,
				0.48 + rand(),
			);
		}
	}
}

export function createWorld(index: number, scene: T.Scene) {
	const [horizon, zenith, sun, key, ambient] = palettes[index];
	const clock = { value: 0 };
	scene.background = new T.Color(horizon);
	sky(scene, horizon, zenith, sun, clock, moods[index]);
	const light = new T.DirectionalLight(key, 2.6);
	light.position.set(-5, 8, -6);
	scene.add(light, new T.HemisphereLight(ambient, 0x7c6381, 1.64));
	const stone = new Masonry(),
		glow = new Masonry();
	const update = index === 4 ? undefined : ground(scene, index, horizon, clock);
	if (index === 2) orchard(scene, stone, glow, clock);
	if (index === 3 || index === 5) towers(stone, glow, index === 5);
	if (index === 4) islands(stone);
	if (index === 6 || index === 7) frontier(stone, index === 6);
	if (index === 8) celestialCourt(scene, stone, glow, clock);
	const turn = index === 9 ? astralAltar(scene, stone, glow, clock) : undefined;
	const masonry = stone.mesh(false);
	if (moods[index])
		weathered(masonry.material as T.MeshPhongMaterial, moods[index]);
	scene.add(masonry);
	if (index === 2 || index === 3 || index === 5 || moods[index])
		scene.add(glow.mesh(true));
	return (time: number, phase: number, target: T.Vector3) => {
		clock.value = time;
		turn?.();
		update?.(phase, target);
	};
}
