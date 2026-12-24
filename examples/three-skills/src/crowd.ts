// A fight of eight creatures that use everything at once. It is a function of the time, so it can be frozen.
import type { SkillEffects } from "@genavfx/three/skills";
import { type Cast, type Caster, casts, type Follow } from "./casts";

/** What each creature carries. Lasting effects and warnings are spread over all of them. */
const bodies: readonly (readonly string[])[] = [
	"slash-claw cone-fire aura-overload ring-dust burst-star bolt-shard chain bolt-saw",
	"bolt-blade beam-frost guard burst-spark ring-energy bolt-spit field-goo",
	"slash-whip field-fire telegraph-circle burst-goo guard bolt-blade gust",
	"beam-leech aura-charge bolt-spit ring-energy slash-claw burst-shell",
	"cone-frost chain field-web burst-ice slash-whip telegraph-circle-danger",
	"bolt-saw guard telegraph-lane-danger burst-shell burst-star cone-fire bolt-shard",
	"field-stink gust aura-stun bolt-shard slash-claw beam-leech bolt-blade",
	"ring-shock field-dust aura-frozen telegraph-cone ring-frost burst-spark bolt-spit",
].map((names) => names.split(" "));
const byId = new Map(casts.map((cast) => [cast.id, cast]));

interface Slot {
	cast: Cast;
	who: Caster;
	period: number;
	phase: number;
	round: number;
	follow: Follow | null;
}

export class Crowd {
	readonly casters: Caster[] = bodies.map(() => ({
		x: 0,
		z: 0,
		dir: 0,
		tx: 0,
		tz: 0,
		strength: 1,
	}));
	private readonly slots: Slot[] = bodies.flatMap((names, body) =>
		names.map((name, i): Slot => {
			const cast = byId.get(name) as Cast;
			return {
				cast,
				who: this.casters[body],
				period: cast.length + 0.25 + ((body * 3 + i * 5) % 4) * 0.2,
				phase: ((body * 5 + i * 7) % 11) * 0.31,
				round: -1,
				follow: null,
			};
		}),
	);

	/** Begin anew. The effects have been cleared. */
	reset(strength: number): void {
		for (const slot of this.slots) {
			slot.round = -1;
			slot.follow = null;
		}
		for (const [i, who] of this.casters.entries())
			who.strength = i === 0 ? strength : strength * 0.55;
	}
	/** Place everybody at a time and let all skills follow. */
	update(effects: SkillEffects, time: number): void {
		const count = this.casters.length;
		for (const [i, who] of this.casters.entries()) {
			const angle = (i / count) * Math.PI * 2 + time * 0.12;
			const far = i % 2 ? 5.2 : 3.1;
			who.x = Math.sin(angle) * far * 1.25 + Math.sin(time * 0.9 + i) * 0.4;
			who.z = Math.cos(angle) * far * 0.92 + Math.cos(time * 0.7 + i * 2) * 0.4;
		}
		for (const [i, who] of this.casters.entries()) {
			const prey = this.casters[(i + 3) % count];
			who.tx = prey.x;
			who.tz = prey.z;
			who.dir = Math.atan2(prey.x - who.x, prey.z - who.z);
		}
		for (const slot of this.slots) {
			const at = time + slot.phase;
			const round = Math.floor(at / slot.period);
			if (round !== slot.round) {
				slot.round = round;
				slot.follow = slot.cast.begin(effects, slot.who);
			}
			slot.follow?.(at - round * slot.period);
		}
	}
}
