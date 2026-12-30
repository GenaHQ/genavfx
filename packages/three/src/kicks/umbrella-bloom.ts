import { Color, Matrix4, type Vector3 } from "three";
import { cos, fract, hash, PI, sin, step } from "../ultimate-palette";
import { swarm } from "../summon/figure";
import { Sculpt } from "../summon/sculpt";
import { surface } from "../summon/sculpt-brush";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, kickLight, stand, v } from "./kick-kit";
import { ripples } from "./kick-marks";

const look: KickLook = {
	tint: 0xff7a4f,
	hot: 0xffe9b0,
	rim: 0xffe0c4,
	petals: 12,
};
const ribs = 24;
const cream = new Color(0xfff2d9);
/** Oiled paper in three colours: the paper, the painted band and the blossoms. */
const papers = [
	[0xe4381f, 0xffc14a, 0xffffff],
	[0x15708c, 0xfff0cf, 0xff8f6b],
	[0xf2a922, 0xb7301c, 0xfff6e0],
].map((set) => set.map((hex) => new Color(hex)));

/** An open umbrella one unit wide from its middle to the rim. Its tip points along +X. */
function umbrellaShape([paper, band, blossom]: readonly Color[]) {
	const s = new Sculpt();
	const drop = (r: number) => -0.42 * r ** 1.35;
	for (const under of [false, true])
		s.patch(
			16,
			ribs * 4,
			(r, w, out) => {
				const a = (under ? -1 : 1) * w * 2 * PI,
					// The paper sags between the ribs.
					sag = Math.abs(sin((a * ribs) / 2)),
					q = r * (1 - 0.035 * sag * r);
				out.set(
					drop(r) - 0.045 * sag * r * r - (under ? 0.012 : 0),
					q * cos(a),
					q * sin(a),
				);
			},
			{
				color: (r, w) => {
					if (under) return cream;
					// Six blossoms between two painted bands.
					const a = (((w * 6) % 1) - 0.5) * ((2 * PI) / 6) * r,
						d = Math.hypot(r - 0.62, a),
						petal = 0.085 + 0.03 * cos(5 * Math.atan2(a, r - 0.62));
					if (d < 0.03) return band;
					if (d < petal) return blossom;
					if (r > 0.93 || (r > 0.36 && r < 0.4) || r < 0.09) return band;
					if (r > 0.86 && r < 0.885) return cream;
					return paper;
				},
				pattern: surface.fur,
				cells: [2, ribs],
				gloss: 0.6,
				glow: under ? 0.35 : 0.2,
			},
			true,
		);
	// Bamboo ribs, the stick, the cap and a hooked handle.
	for (let k = 0; k < ribs; k++) {
		const a = (k * 2 * PI) / ribs,
			at = (r: number, x: number) =>
				[drop(r) + x, r * cos(a), r * sin(a), 0.009] as const;
		s.limb(
			[at(0.03, -0.02), at(0.5, -0.02), at(1.02, -0.01)],
			{ color: 0xc98f45, pattern: surface.horn, gloss: 0.6 },
			{ rows: 5, sides: 5 },
		);
		if (k % 2)
			s.limb(
				[[-0.5, 0.03 * cos(a), 0.03 * sin(a), 0.007], at(0.52, -0.03)],
				{ color: 0xb07a38, gloss: 0.5 },
				{ rows: 2, sides: 4 },
			);
	}
	s.limb(
		[
			[0.08, 0, 0, 0.026],
			[-0.6, 0, 0, 0.022],
			[-1.35, 0, 0, 0.026],
		],
		{ color: 0x8a4f22, pattern: surface.horn, gloss: 0.7 },
		{ rows: 8, sides: 10 },
	);
	s.blob(
		v(0.06, 0, 0),
		v(0.075, 0.06, 0.06),
		{ color: 0x3a1c10, gloss: 0.8 },
		8,
		12,
	);
	s.limb(
		[
			[-1.34, 0, 0, 0.032],
			[-1.46, 0, 0, 0.032],
			[-1.52, 0.07, 0, 0.03],
			[-1.46, 0.14, 0, 0.026],
		],
		{ color: 0x3a1c10, gloss: 0.8 },
		{ rows: 12, sides: 10 },
	);
	return s.build();
}

/** Umbrellas of oiled paper spin open before the goal, one large one and a ring of small ones. */
export const umbrellaBloom: MakeForm = (stage) => {
	const { clouds, streams, mark, layer } = stage;
	const flocks = papers.map((set, i) =>
		swarm(
			layer,
			stage.sculpted(`umbrella ${i}`, () => umbrellaShape(set)),
			9,
			{ tint: look.tint, rim: look.rim, relief: 0.5 },
		),
	);
	const light = kickLight(stage, look),
		rain = mark(ripples);
	const root = new Matrix4(),
		part = new Matrix4();

	/** `open` runs from a closed umbrella to an open one. */
	function umbrella(
		kind: number,
		at: Vector3,
		way: Vector3,
		size: number,
		open: number,
		spin: number,
		pitch = 0,
		roll = 0,
	) {
		if (size < 0.01) return;
		stand(root, at, way, size, pitch, 0);
		if (roll) root.multiply(part.makeRotationY(roll));
		const wide = 0.12 + 0.88 * open;
		root
			.multiply(part.makeRotationX(spin))
			.multiply(part.makeScale(1 + 1.1 * (1 - open), wide, wide));
		flocks[kind % flocks.length].add(root);
	}
	const show = (clock: number, opacity = 1, form = 1) => {
		for (const flock of flocks)
			flock.show({ clock, form, opacity, spirit: 0.03 });
	};
	/** Drops that the turning rims throw off. */
	function spray(
		at: Vector3,
		way: Vector3,
		r: number,
		power: number,
		clock: number,
		count: number,
	) {
		for (let i = 0; i < count; i++) {
			const f = fract(hash(i) + clock * 1.6),
				a = i * 2.4 - clock * 5;
			clouds.add(
				beside(
					at,
					way,
					0.1,
					(r + 1.1 * f) * sin(a) - 0.6 * f * f,
					(r + 1.1 * f) * cos(a),
				),
				0.07 + 0.06 * hash(i + 2),
				i % 3 ? 0xcfeaff : look.hot,
				0.8 * (1 - f) * power,
				{ fire: 0.4, seed: hash(i + 4) },
			);
		}
	}

	return (moment) => {
		const { act, t, clock, at, way } = moment;
		light.gather(moment);
		for (const flock of flocks) flock.begin();
		if (act === "gather") {
			const form = bell(t, 0.02, 0.12, 0.52, 0.62),
				size = bell(t, 0.01, 0.12, 0.88, 1);
			if (form > 0.01)
				umbrella(
					0,
					beside(at, way, -1.6, 1.5 + 0.05 * sin(clock * 4)),
					way,
					2.05 * form,
					step(t, 0.08, 0.24) ** 0.6,
					clock * 2.4,
					0.18,
				);
			// Small ones float up around the keeper and open one after the other.
			for (let i = 0; i < 8; i++) {
				const a = i * 0.785 + clock * 0.9,
					open = step(t, 0.12 + 0.03 * i, 0.24 + 0.03 * i);
				umbrella(
					1 + (i % 2),
					beside(
						at,
						way,
						2.3 * cos(a),
						0.7 + 1.7 * step(t, 0, 0.35 + 0.03 * i) + 0.12 * sin(clock * 3 + i),
						2.3 * sin(a),
					),
					way,
					0.62 * size,
					open,
					clock * 4 + i,
					PI / 2 + 0.3 * sin(clock * 2 + i),
				);
			}
			show(clock);
			return;
		}
		if (act === "burst") {
			light.burst(at.clone().setY(1.2), t, 2.4, { fire: 0.4, count: 20 });
			for (let i = 0; i < 9; i++) {
				const a = i * 0.785,
					out = 1 - (1 - t) ** 2,
					r = (i ? 1.6 : 0) + 2.2 * out;
				// The wind carries them off like seeds.
				umbrella(
					i,
					beside(
						at,
						way,
						0.4 + 1.2 * out,
						1.3 + r * 0.5 * sin(a) + 2.4 * t,
						r * cos(a),
					),
					way,
					(i ? 0.85 : 1.6) * (1 - step(t, 0.5, 1)),
					1 - 0.6 * step(t, 0.4, 0.9),
					clock * 6,
					PI * 0.5 * out,
					sin(i) * out,
				);
			}
			show(clock);
			spray(beside(at, way, 0.3, 1.3), way, 1.4 + t, 1 - t, clock, 26);
			return;
		}
		const shut = step(t, 0.93, 1),
			middle = beside(at, way, 0.75, 1.32);
		umbrella(
			0,
			beside(middle, way, 0.35),
			way,
			1.72 * step(t, -0.01, 0.03),
			step(t, 0, 0.06) * (1 - shut),
			clock * 5,
		);
		for (let i = 0; i < 8; i++) {
			const a = i * 0.785 + 0.39,
				start = 0.012 + 0.006 * i,
				open = step(t, start, start + 0.05) * (1 - shut);
			const wave = 0.06 * sin(clock * 5 + i * 1.3);
			umbrella(
				1 + (i % 2),
				beside(
					middle,
					way,
					-0.15 + wave,
					1.28 * sin(a) + (sin(a) < -0.5 ? 0.45 : 0),
					2.32 * cos(a),
				),
				way,
				1.02 * step(t, start - 0.01, start + 0.02),
				open,
				(i % 2 ? -1 : 1) * clock * 6.5,
				0.12 * sin(a),
				0.16 * cos(a),
			);
		}
		show(clock);
		const power = step(t, 0.02, 0.08) * (1 - shut);
		spray(beside(middle, way, 0.4), way, 1.75, power, clock, 30);
		rain({
			at: v(at.x + way.x * 1.2, 0.035, at.z + way.z * 1.2),
			size: 3.6,
			strength: 0.45 * power,
			color: 0x9fd8ff,
		});
		for (let k = 0; k < 4; k++)
			streams.add(
				Array.from({ length: 30 }, (_, i) => {
					const a = (i / 29) * PI * 1.3 + k * 1.57 - clock * 5,
						r = 1.9 + 0.25 * (k % 2);
					return beside(
						middle,
						way,
						0.35 + 0.1 * k,
						r * sin(a) * 0.92,
						r * cos(a) * 1.25,
					);
				}).filter((p) => p.y > 0.03),
				(u) => 0.09 * sin(u * PI) + 0.006,
				k % 2 ? look.hot : look.tint,
				0.65 * power,
				k / 4,
			);
	};
};
