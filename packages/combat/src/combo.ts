import type { Attack, Impact, Point } from "./index";

export interface Beat {
	attack: Attack;
	outcome: "hit" | "guard" | "dodge";
	index: number;
	strike: number;
	counter: boolean;
	start: number;
	duration: number;
	contact: number;
	reach: number;
	target: Point;
	from: [number, number];
	to: [number, number];
}

export const releasePhase = 0.42;
export const contactPhase = 0.68;

// Timeline coordinates are authored in seconds. A reply doesn't consume one
// of the player's strikes and a successful dodge has no contact event.
export class Combo {
	readonly beats: Beat[] = [];
	readonly impacts: Impact[] = [];
	readonly duration: number;
	constructor(attack: Attack, length: number) {
		if (!Number.isInteger(length) || length < 2 || length > 6)
			throw RangeError("Expected 2–6 attacks");
		let elapsed = 0;
		let from: [number, number] = [-2.95, 2.2];
		const add = (
			name: Attack,
			outcome: Beat["outcome"],
			strike: number,
			duration: number,
		) => {
			const player = outcome === "hit";
			const counter = player && strike === length;
			const reach =
				name === "Crescent Cleave"
					? 2.35
					: name === "Piercing Thrust"
						? 2.5
						: name === "Meteor Hammer"
							? 2.23
							: 3.78;
			const gap = outcome === "guard" ? 0.84 : 0.21;
			const center = player ? (strike % 2 ? 0.18 : -0.15) : -0.18;
			const half = (reach + gap) / 2;
			const to: [number, number] = [center - half, center + half];
			const target: Point = [
				player ? to[1] - gap : to[0] + gap,
				name === "Solar Furnace" ? 0.12 : 1.2,
				0,
			];
			const contact = (elapsed + duration * contactPhase) / 1000;
			this.beats.push({
				attack: name,
				outcome,
				index: this.beats.length,
				strike,
				counter,
				start: elapsed / 1000,
				duration: duration / 1000,
				contact,
				reach,
				target,
				from,
				to,
			});
			if (outcome !== "dodge")
				this.impacts.push({
					point: target,
					time: contact,
					blocked: !player,
					target: player ? 1 : 0,
				});
			elapsed += duration;
			from = to;
		};
		for (let n = 1; n <= length; n++) {
			if (n === Math.floor(length / 2) + 1)
				add("Crescent Cleave", "dodge", n - 1, 1150);
			if (n === length) add("Crescent Cleave", "guard", n - 1, 1050);
			add(
				attack,
				"hit",
				n,
				n === length ? 1650 : n === 1 ? 1450 : n % 2 ? 1100 : 1200,
			);
		}
		this.duration = elapsed / 1000;
	}
	at(time: number) {
		const beat =
			this.beats.find(
				(_, i) => time < (this.beats[i + 1]?.start ?? Infinity),
			) ?? this.beats[this.beats.length - 1];
		return {
			beat,
			p:
				time === beat.contact
					? contactPhase
					: Math.min(1, Math.max(0, (time - beat.start) / beat.duration)),
		};
	}
	events(from: number, to: number) {
		return this.impacts.filter((e) => from < e.time && e.time <= to);
	}
}
