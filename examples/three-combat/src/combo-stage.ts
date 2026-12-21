import {
	type Attack,
	attacks,
	type Beat,
	type Combo,
	releasePhase,
} from "@genavfx/combat";
import * as T from "three";
import { release } from "./arena";
import { comboEffects } from "./combo-effects";
import { comboFighter } from "./combo-fighter";
import { stage } from "./stage";

const ease = T.MathUtils.smoothstep;

export function comboStage() {
	const scene = new T.Scene();
	scene.background = new T.Color(0x0a101c);
	scene.fog = new T.FogExp2(0x0a101c, 0.055);
	const deck = new T.Group();
	const key = stage(deck);
	const fighters = [comboFighter(-1), comboFighter(1)];
	const fx = comboEffects();
	scene.add(deck, fx.root, ...fighters.map((f) => f.root));
	const source = new T.Vector3(),
		target = new T.Vector3();
	const current = { base: new T.Vector3(), tip: new T.Vector3() };
	const positions = fighters.map((f) => f.root.position);
	let hero: Attack = attacks[0];
	function place(beat: Beat, p: number, i: number) {
		const { from, to, outcome, reach, counter, strike } = beat;
		const f = fighters[i];
		const active = i === (outcome === "hit" ? 0 : 1);
		const sign = i ? -1 : 1;
		const dodge = outcome === "dodge" && !active;
		const rush = ease(p, 0.13, 0.54);
		const recoil = ease(p, 0.68, 0.76) * (1 - ease(p, 0.78, 1));
		const sidestep = ease(p, 0.39, 0.63) * (1 - ease(p, 0.76, 1));
		// Step back to load the next strike, then close to its exact contact distance.
		const load = active && beat.index > 0 ? ease(p, 0, 0.14) * (1 - rush) : 0;
		const push = active
			? 0
			: outcome === "hit"
				? counter
					? 0.76
					: 0.38
				: outcome === "guard"
					? 0.19
					: 0;
		const x =
			T.MathUtils.lerp(from[i], to[i], rush) -
			sign * (load * 0.58 + push * recoil);
		const exit = counter ? ease(p, 0.78, 1) : 0;
		f.root.position.set(
			T.MathUtils.lerp(x, i ? 2.2 : -2.95, exit),
			active ? 0.13 * Math.sin(Math.PI * rush) : 0,
			dodge ? -1.45 * sidestep : 0,
		);
		const role = active ? "strike" : outcome;
		f.pose(
			i ? "Crescent Cleave" : hero,
			beat.start + p * beat.duration,
			p,
			role,
			reach,
			outcome === "guard",
			active ? (i ? Number(outcome === "guard") : (strike - 1) % 3) : 0,
		);
	}
	function configure(plan: Combo, attack: Attack) {
		hero = attack;
		return plan.beats.map((beat) => {
			const i = beat.outcome === "hit" ? 0 : 1;
			const f = fighters[i];
			const ranged = attacks.indexOf(beat.attack) >= 3;
			place(beat, releasePhase, i);
			const launch = f.tip.getWorldPosition(new T.Vector3());
			const history = ranged
				? []
				: Array.from({ length: 151 }, (_, k) => {
						place(beat, k / 150, i);
						return {
							base: f.hand.getWorldPosition(new T.Vector3()),
							tip: f.tip.getWorldPosition(new T.Vector3()),
						};
					});
			return { launch, history };
		});
	}
	let cache: ReturnType<typeof configure> = [];
	function draw(beat: Beat, p: number, time: number) {
		const i = beat.outcome === "hit" ? 0 : 1;
		place(beat, p, 0);
		place(beat, p, 1);
		const actor = fighters[i];
		const { history, launch } = cache[beat.index];
		actor.hand.getWorldPosition(current.base);
		actor.tip.getWorldPosition(current.tip);
		source.copy(!history.length && p >= releasePhase ? launch : current.tip);
		target.fromArray(beat.target);
		const end = Math.ceil(p * 150);
		const samples = history.slice(Math.max(0, end - 32), end);
		samples.push(current);
		fx.draw(
			beat.attack,
			p,
			time,
			source,
			target,
			positions[i],
			positions[1 - i],
			beat.outcome,
			samples,
			beat.counter,
		);
		return { actor: positions[i], defender: positions[1 - i], source, target };
	}
	return {
		scene,
		draw,
		prepare(plan: Combo, attack: Attack) {
			cache = configure(plan, attack);
		},
		dispose() {
			key.shadow.dispose();
			release(scene);
		},
	};
}
