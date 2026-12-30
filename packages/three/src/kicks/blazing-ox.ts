import { Matrix4 } from "three";
import { fract, hash, PI, sin, step } from "../ultimate-palette";
import { figure } from "../summon/figure";
import { oxShape } from "./blazing-ox-body";
import { gallop, hoofedRig } from "./hoofed";
import type { KickLook, MakeForm } from "./kick-form";
import { bell, beside, heading, kickLight, level, stand } from "./kick-kit";
import { scorch } from "./kick-marks";

const size = 1.65;
/** From the middle of the body to the forehead, where it carries the ball. */
const reach = 1.62 * size;
const look: KickLook = {
	tint: 0xff5a14,
	hot: 0xffc23d,
	rim: 0xffb060,
	petals: 8,
};

/** An ox of fire rears up behind the player, then charges with the ball before its forehead. */
export const blazingOx: MakeForm = (stage) => {
	const { clouds, streams, mark } = stage;
	const body = hoofedRig(),
		ox = figure(
			stage.layer,
			stage.sculpted("blazing ox", oxShape),
			body.names.length,
			{ tint: look.tint, rim: look.rim, relief: size },
		);
	const light = kickLight(stage, look),
		track = mark(scorch);
	const root = new Matrix4();

	/** Fire that rolls off the back and out of the nostrils. */
	function blaze(power: number, clock: number, speed: number) {
		for (let i = 0; i < 26; i++) {
			const f = fract(hash(i) + clock * (1.4 + hash(i + 8))),
				at = body.locate(
					i % 3 ? "chest" : "neck",
					0.9 - 2 * hash(i + 4),
					1.45 + 0.1 * hash(i),
					0.3 * (hash(i + 6) - 0.5),
				);
			at.y += 0.75 * f;
			clouds.add(
				at,
				(0.3 + 0.3 * hash(i + 2)) * (1 - 0.4 * f),
				i % 4 ? look.tint : look.hot,
				0.62 * (1 - f) * power,
				{ fire: 1, seed: hash(i + 9), spin: i, stretch: 1.25 - 0.3 * speed },
			);
		}
		for (let i = 0; i < 8; i++) {
			const f = fract(i / 8 + clock * 2.2),
				at = body.locate(
					"head",
					1.76 + 0.5 * f,
					1.0 - 0.18 * f,
					(i % 2 ? 1 : -1) * (0.07 + 0.16 * f),
				);
			clouds.add(at, 0.07 + 0.2 * f, look.hot, 0.6 * (1 - f) * power, {
				fire: 0.8,
				seed: hash(i),
			});
		}
	}

	return (moment) => {
		const { act, t, clock, at, way, path } = moment;
		light.gather(moment);
		body.reset();
		if (act === "gather") {
			// It rises out of the seal, stamps and lowers its horns. Then all of it runs into the ball.
			const form = bell(t, 0.04, 0.24, 0.47, 0.6),
				rear = bell(t, 0.1, 0.26, 0.32, 0.45);
			if (form < 0.01) return;
			const paw = Math.max(0, sin(clock * 9)) * (1 - rear);
			body.turn("chest", 0.2 * rear);
			body.turn("neck", 0.34 * rear - 0.2 * (1 - rear), 0.12 * sin(clock * 3));
			body.turn("head", 0.12 * rear - 0.24 * (1 - rear));
			body.turn("shoulderR", 0.9 * rear + 0.35 * paw);
			body.turn("elbowR", -1.1 * rear - 0.7 * paw);
			body.turn("kneeR", -0.9 * rear - 0.8 * paw);
			body.turn("shoulderL", 0.6 * rear);
			body.turn("elbowL", -1.25 * rear);
			body.turn("kneeL", -0.7 * rear);
			body.turn("tail0", -0.5, 0.4 * sin(clock * 5));
			body.apply(
				stand(
					root,
					beside(at, way, -2.9, -0.5 * (1 - form) - 0.25 * rear),
					way,
					size,
					0.1 * rear,
				),
				ox,
			);
			ox.show({
				clock,
				form,
				opacity: 1,
				spirit: 0.15 + 0.5 * (1 - form),
				heat: 0.5 * rear,
			});
			blaze(form, clock, 0);
			return;
		}
		if (act === "burst") {
			light.burst(at.clone().setY(Math.max(1, at.y)), t, 3.2);
			track({
				at: beside(at, way, -0.6, 0.03),
				size: 2.6,
				strength: 1,
				age: t,
				color: look.tint,
			});
			return;
		}
		if (!path) return;
		const flat = level(heading(path, t), way),
			form = step(t, -0.02, 0.1),
			grown = 0.55 + 0.45 * step(t, 0, 0.16);
		const lift = gallop(body, clock * 2.3, 1);
		// The head goes down to the ball.
		body.turn("neck", -0.3);
		body.turn("head", -0.1);
		const middle = beside(path(t).setY(0), flat, -reach * grown, lift * size);
		body.apply(stand(root, middle, flat, size * grown), ox);
		ox.show({
			clock,
			form,
			opacity: 1 - step(t, 0.97, 1),
			spirit: 0.12 + 0.6 * (1 - form),
			heat: 0.45,
			flash: 0.5 * (1 - step(t, 0, 0.08)),
		});
		blaze(form, clock, 1);
		// Burning hoof prints and a long tail of fire.
		const far = path(0).distanceTo(path(1));
		for (let i = 0; i < 44; i++) {
			const back = (i + 0.9 * hash(i) + fract(clock * 9)) * 0.21,
				s = t - (back + reach) / far;
			if (s < 0) break;
			const p = path(s).setY(0),
				age = back / 9.6;
			clouds.add(
				beside(p, flat, 0, 0.2 + 0.7 * age, 0.75 * (2 * hash(i + 5) - 1)),
				(0.34 + 0.34 * hash(i + 7)) * (1 - 0.55 * age),
				i % 4 ? look.tint : look.hot,
				0.8 * (1 - age),
				{ fire: 0.82, seed: hash(i + 3), spin: i * 1.7 },
			);
		}
		track({
			at: beside(middle, flat, -1.2 * size, 0.03 - middle.y),
			size: 1.9,
			strength: 0.9 * form,
			age: 0.1,
			color: look.tint,
			spin: Math.floor(clock * 5),
		});
		for (let k = 0; k < 4; k++) {
			const hand = k % 2 ? 1 : -1;
			streams.add(
				Array.from({ length: 18 }, (_, i) => {
					const u = i / 17;
					return beside(
						middle,
						flat,
						1.4 * size - u * (4.5 + k),
						0.5 + 0.55 * k + 0.25 * sin(u * 7 + clock * 9 + k),
						hand * (0.7 + 0.25 * k + 0.3 * sin(u * PI)),
					);
				}),
				(u) => 0.13 * (1 - u) + 0.02,
				k % 2 ? look.hot : look.tint,
				0.6 * form,
				k / 4,
			);
		}
	};
};
