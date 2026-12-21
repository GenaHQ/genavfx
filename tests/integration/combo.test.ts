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
			expect(clip.beats.at(-2)?.outcome).toBe("guard");
			expect(clip.beats.at(-1)?.counter).toBe(true);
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
