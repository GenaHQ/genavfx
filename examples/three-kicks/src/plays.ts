// What a game does with every form: how long its acts last, where the work happens and where the camera looks.
import type { KickMoment, KickName } from "@genavfx/three/kicks";
import { Vector3 } from "three";

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

export interface Play {
	/** Seconds of gathering, work and burst. */
	times: readonly [number, number, number];
	/** Feet of the player. */
	from: Vector3;
	/** Place of the work at a time from 0 to 1. */
	place: (s: number) => Vector3;
	/** The player goes along with the form. */
	rides?: boolean;
	/** Distance of the camera while it works. */
	far?: number;
	/** It takes blows until it breaks. */
	wears?: boolean;
}

/** A shot from midfield that ends in the goal. `rise` bends it upwards and `side` sideways. */
function shot(
	seconds: number,
	y: (s: number) => number,
	side = (_: number) => 0,
	run = (s: number) => s,
): Play {
	const from = v(2, 0, 0.6),
		way = v(20.9, 0, -2.4),
		long = way.length();
	return {
		times: [1.4, seconds, 0.9],
		from,
		place: (s) =>
			v(
				from.x + 0.5 + way.x * run(s) - (way.z / long) * side(s),
				y(s),
				from.z + way.z * run(s) + (way.x / long) * side(s),
			),
	};
}
const flight = (seconds: number, y: (s: number) => number): Play => ({
	times: [1.4, seconds, 0.6],
	from: v(0, 0),
	place: (s) => v(14 * s, y(s), 0),
	rides: true,
});
const guard = (seconds: number, at: Vector3, far?: number): Play => ({
	times: [1.4, seconds, 0.7],
	from: v(0, 0),
	place: () => at.clone(),
	far,
});

export const plays: Record<KickName, Play> = {
	"blazing-ox": shot(1.05, (s) => mix(0.3, 0.75, Math.min(1, s * 5))),
	"leaping-carp": shot(1.3, (s) => mix(0.3, 1.2, s) + 4 * s * (1 - s) * 6.2),
	"kite-stoop": shot(
		1.7,
		(s) => {
			const up = Math.min(1, s / 0.52),
				down = Math.max(0, (s - 0.52) / 0.48);
			return s < 0.52
				? mix(0.3, 10.5, 1 - (1 - up) ** 2)
				: mix(10.5, 1.2, down * down);
		},
		undefined,
		(s) => (s < 0.52 ? 0.55 * (s / 0.52) : 0.55 + 0.45 * ((s - 0.52) / 0.48)),
	),
	"noodle-cyclone": shot(
		1.2,
		(s) =>
			mix(0.3, 1.2, s) +
			(1 + Math.sin((s * 4 + 0.5) * 2 * Math.PI)) * 3.2 * s * (1 - s),
		(s) => Math.sin(s * 8 * Math.PI) * 2.3 * Math.min(1, 6.4 * s * (1 - s)),
	),
	"scorpion-sting": shot(0.65, (s) => mix(0.3, 0.5, s)),
	"black-sun": shot(1.55, (s) => mix(0.3, 1.5, Math.min(1, s * 4))),
	"swallow-flight": flight(0.65, (s) => 4 * s * (1 - s) * 2.2),
	"dancing-lion": flight(0.8, (s) => {
		const hop = (s * 3) % 1;
		return 4 * hop * (1 - hop) * 1.9;
	}),
	"twin-cobras": {
		...flight(3.2, () => 0),
		place: (s) => v(16 * s, 0, 2 * Math.sin(s * 5)),
	},
	"stone-ram": {
		...flight(0.9, () => 0),
		place: (s) => v(17 * s, 0, 0),
		rides: false,
	},
	"tile-wall": guard(5, v(4, 0)),
	"widows-web": guard(4.6, v(6, 0), 1.35),
	"lotus-gate": guard(3.5, v(4, 0)),
	"umbrella-bloom": guard(3.5, v(4, 0)),
	"kraken-grip": guard(3.5, v(4, 0)),
	"great-drum": guard(1.6, v(0, 0), 0.7),
	"moon-hare": shot(1, () => 0.55),
	"sleeping-tiger": guard(3.5, v(0, 0), 0.7),
	"thunder-cage": guard(3.6, v(6, 0), 0.8),
	"paper-cranes": shot(1.05, (s) => mix(1.2, 1, s)),
	"turtle-dome": { ...guard(4, v(0, 0), 0.8), wears: true },
};

export type Act = KickMoment["act"];
export const acts: readonly Act[] = ["gather", "work", "burst"];
const way = v(1, 0),
	step = 0.01;
/** The moment that a game would draw. */
export function moment(
	{ from, place, times, wears }: Play,
	act: Act,
	t: number,
): KickMoment {
	const before =
		act === "gather" ? 0 : act === "work" ? times[0] : times[0] + times[1];
	const heading = place(Math.min(1, t + step))
		.sub(place(Math.min(1 - step, t)))
		.setY(0);
	return {
		act,
		t,
		clock: before + t * times[acts.indexOf(act)],
		at: act === "gather" ? from.clone() : place(act === "work" ? t : 1),
		way:
			act === "work" && heading.lengthSq() > 1e-6
				? heading.normalize()
				: way.clone(),
		path: place,
		wear: !wears ? 0 : act === "work" ? Math.floor(t * 4) / 4 : 0.75,
	};
}
