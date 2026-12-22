import { expect, test } from "bun:test";
import { attacks, Combo, contactPhase } from "../../packages/combat/src";

test("strike counts exclude both defensive replies", () => {
	for (const length of [0, 1, 1.5, 7, NaN])
		expect(() => new Combo(attacks[0], length)).toThrow();
	for (const name of attacks)
		for (let n = 2; n <= 6; n++) {
			const clip = new Combo(name, n);
			expect(
				clip.beats.filter((b) => b.outcome === "hit").map((b) => b.strike),
			).toEqual(Array.from({ length: n }, (_, i) => i + 1));
			expect(clip.beats.filter((b) => b.outcome === "dodge")).toHaveLength(1);
			expect(
				clip.beats.filter((b) => b.attacker === 1).map((b) => b.strike),
			).toEqual([Math.floor(n / 2), n - 1]);
			expect(clip.beats.at(-2)?.outcome).toBe("guard");
			expect(
				clip.beats.filter((beat) => beat.counter).map((beat) => beat.index),
			).toEqual([clip.beats.length - 1]);
			expect(clip.at(clip.duration).p).toBeCloseTo(1);
			expect(clip.events(0, clip.duration)).toHaveLength(n + 1);
			expect(clip.events(clip.duration, 0)).toEqual([]);
			for (const b of clip.beats) {
				expect(clip.at(b.start)).toEqual({ beat: b, p: 0 });
				expect(clip.at(b.contact).p).toBe(contactPhase);
				const events = clip.events(b.start, b.contact);
				expect(clip.events(b.contact, b.start + b.duration)).toEqual([]);
				if (b.outcome === "dodge") {
					expect(events).toHaveLength(0);
					continue;
				}
				expect(events).toEqual([
					{
						time: b.contact,
						point: b.target,
						blocked: b.outcome === "guard",
						target: b.outcome === "guard" ? 0 : 1,
					},
				]);
				expect(
					Math.abs(b.target[0] - b.to[b.outcome === "guard" ? 1 : 0]),
				).toBeCloseTo(b.reach);
			}
		}
});

test("fight plans alternate initiative independently of hit, dodge and block", () => {
	const plan = new Combo([
		{ attacker: 0, attack: "Crescent Cleave", outcome: "guard", dash: true },
		{ attacker: 1, attack: "Frost Needle", outcome: "dodge", dash: false },
		{ attacker: 0, attack: "Piercing Thrust", outcome: "hit", dash: true },
		{ attacker: 1, attack: "Solar Furnace", outcome: "guard", dash: true },
		{ attacker: 1, attack: "Static Fang", outcome: "hit", dash: true },
	]);
	expect(plan.beats.map((b) => b.counter)).toEqual([
		false,
		true,
		true,
		false,
		false,
	]);
	expect(plan.beats[2].weapons).toEqual(["Piercing Thrust", "Frost Needle"]);
	expect(plan.beats[3].target[1]).toBe(1.2);
	expect(plan.impacts.map((e) => [e.target, e.blocked])).toEqual([
		[1, true],
		[1, false],
		[0, true],
		[0, false],
	]);
	expect(plan.beats.filter((b) => b.last)).toHaveLength(1);
	for (const beat of plan.beats) {
		expect(plan.at(beat.start).beat).toBe(beat);
		expect(plan.at(beat.contact).p).toBe(contactPhase);
		expect(Math.abs(beat.to[beat.attacker] - beat.target[0])).toBeCloseTo(
			beat.reach,
		);
	}
	expect(() => new Combo([])).toThrow();
});

test("shield damage, parry and airborne state belong to the authored exchange", () => {
	for (const side of [0, 1] as const) {
		const other = side === 0 ? 1 : 0;
		const hit = {
			attack: "Crescent Cleave",
			attacker: side,
			dash: true,
			outcome: "hit",
		} as const;
		const clip = new Combo([
			{ ...hit, outcome: "guard" },
			{ ...hit, attacker: other, outcome: "guard" },
			{ ...hit, outcome: "guard" },
			{ ...hit, outcome: "break" },
			{ ...hit, outcome: "parry" },
			{ ...hit, attacker: other, action: "teleport" },
			{ ...hit, action: "launch" },
			{ ...hit, action: "air" },
			{ ...hit, action: "slam" },
			{ ...hit, outcome: "clash" },
		]);
		expect(clip.beats.slice(0, 6).map((b) => b.cracks)).toEqual([
			0, 0, 1, 2, 0, 1,
		]);
		expect(clip.beats[5].counter).toBe(true);
		expect(clip.impacts.map((e) => e.blocked)).toEqual([
			true,
			true,
			true,
			false,
			true,
			false,
			false,
			false,
			false,
			true,
		]);
		expect(clip.beats[5].to[0]).toBeGreaterThan(clip.beats[5].to[1]);
		expect(clip.beats[6].endHeight).toBe(clip.beats[7].height);
		expect(clip.beats[8].startHeight).toBe(clip.beats[7].height);
		expect(clip.beats[7].target[1]).toBeGreaterThan(clip.beats[8].target[1]);
		for (const extra of [
			{ speed: 0 },
			{ depth: 2 },
			{ shake: -1 },
			{ afterimage: "yes" },
			{ camera: "auto" },
			{ action: "fly" },
		])
			expect(() => new Combo([{ ...hit, ...extra } as typeof hit])).toThrow();
	}
});
