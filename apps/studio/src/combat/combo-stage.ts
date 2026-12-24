import {
	type Beat,
	type Combo,
	releasePhase,
	ultimateId,
} from "@genavfx/combat";
import * as T from "three";
import { ultimateClash } from "../../../../packages/three/src/ultimate-clash";
import { ultimateEffects } from "../../../../packages/three/src/ultimate-effects";
import { comboEffects } from "./combo-effects";
import { comboFighter } from "./combo-fighter";
import { duelAccents } from "./duel-accents";
import { movement } from "./duel-motion";
import { duelHits, elementPlayback } from "./element-playback";
import { release } from "./release";
import { stage } from "./stage";

const ease = T.MathUtils.smoothstep;

// Hold the final defensive pose, including the rig's breathing clock, until contact.
function defenderClock(beat: Beat, p: number, i: number) {
	if (
		beat.opposingUltimate ||
		beat.attack !== "Time Fracture" ||
		i === beat.attacker ||
		p >= 0.68
	)
		return p;
	return p + (0.68 - p) * ease(p, 0.2, 0.4);
}
export function comboStage() {
	const scene = new T.Scene();
	scene.background = new T.Color(0x0a101c);
	scene.fog = new T.FogExp2(0x0a101c, 0.055);
	const deck = new T.Group();
	const key = stage(deck);
	const fighters = [comboFighter(-1), comboFighter(1)];
	const fx = comboEffects();
	const ultimate = ultimateEffects(scene);
	const opposing = ultimateEffects(scene),
		clash = ultimateClash(scene);
	const rivalTip = new T.Vector3();
	let mirrored: (Beat | undefined)[] = [];
	const elemental = elementPlayback(scene);
	const accents = duelAccents(
		scene,
		fighters.map((f) => f.root),
	);
	scene.add(deck, fx.root, ...fighters.map((f) => f.root));
	const source = new T.Vector3(),
		target = new T.Vector3();
	const current = { base: new T.Vector3(), tip: new T.Vector3() };
	const positions = fighters.map((f) => f.root.position);

	let sequence: Beat[] = [];
	function sample(beat: Beat, p: number, i: number) {
		p = defenderClock(beat, p, i);
		const path = movement(beat, p, i);
		const role = i === beat.attacker ? beat : (mirrored[beat.index] ?? beat);
		return {
			...path,
			...fighters[i].pose(
				role,
				p,
				i === role.attacker,
				path.travel,
				path.position.y,
			),
		};
	}

	function place(beat: Beat, p: number, i: number) {
		const f = fighters[i];
		// Overlap the recovery with the following windup. Both clocks slow
		// towards the far edge of the blend, preserving the entry/exit speed.
		const before = p < 0.2 && beat.index > 0;
		const after = p > 0.8 && !beat.last;
		const u = before ? (p + 0.2) / 0.4 : (p - 0.8) / 0.4;
		const outgoing = 1 - 0.2 * (1 - u) ** 2;
		const incoming = 0.2 * u ** 2;
		const other = before
			? sample(sequence[beat.index - 1], outgoing, i)
			: after
				? sample(sequence[beat.index + 1], incoming, i)
				: undefined;
		// Sample the current weapon last to keep the correct mesh equipped.
		const pose = sample(beat, before ? incoming : after ? outgoing : p, i);
		const weight = before ? 1 - ease(u, 0, 1) : ease(u, 0, 1);
		if (other) pose.position.lerp(other.position, weight);
		f.root.position.copy(pose.position);
		f.root.scale.setScalar(pose.scale);
		f.apply(
			beat.start + defenderClock(beat, p, i) * beat.duration,
			pose,
			other,
			weight,
		);
		// At weapon changes, stow the previous model and draw the new one.
		// Derive both ends from neighboring beats so seeking needs no prior state.
		const prev = sequence[beat.index - 1] ?? sequence[sequence.length - 1];
		const next = sequence[beat.index + 1] ?? sequence[0];
		const draw = prev.weapons[i] === beat.weapons[i] ? 1 : ease(p, 0, 0.1);
		const stow = next.weapons[i] === beat.weapons[i] ? 1 : 1 - ease(p, 0.91, 1);
		f.hand.scale.setScalar(draw * stow);
	}
	function configure(plan: Combo) {
		return plan.beats.map((beat) => {
			const i = beat.attacker;
			const f = fighters[i];
			const ranged = beat.reach > 3;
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
		const i = beat.attacker;
		place(beat, p, 0);
		place(beat, p, 1);
		accents(
			beat,
			p,
			() => {
				place(beat, p, 0);
				place(beat, p, 1);
			},
			(phase) => {
				place(beat, phase, 0);
				place(beat, phase, 1);
			},
		);
		const actor = fighters[i];
		const { history, launch } = cache[beat.index];
		actor.hand.getWorldPosition(current.base);
		actor.tip.getWorldPosition(current.tip);
		source.copy(!history.length && p >= releasePhase ? launch : current.tip);
		target.fromArray(beat.target);
		const end = Math.ceil(p * 150);
		// Never connect the pre-teleport blade to the new side of the arena.
		const start = beat.action === "teleport" ? 48 : 0;
		const samples = history.slice(Math.max(start, end - 32), end);
		samples.push(current);
		const rival = beat.opposingUltimate;
		fx.root.visible = !rival;
		if (!rival)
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
				beat.dash,
				beat.cracks,
				beat.element,
			);
		const first = ultimateId(beat.attack),
			second = rival ? ultimateId(rival) : -1;
		if (rival) {
			source.copy(current.tip);
			fighters[1 - i].tip.getWorldPosition(rivalTip);
		}
		// Both traveling forms converge early enough to sustain the core before the single impact.
		const phase =
			rival && p > 0.42 && p < 0.68
				? p + 0.062 * Math.sin((Math.PI * (p - 0.42)) / 0.26)
				: p;
		ultimate(first, phase, source, target, positions[i], {
			contested: !!rival,
			miss: !!rival || beat.outcome === "dodge",
		});
		opposing(second, phase, rivalTip, target, positions[1 - i], {
			contested: true,
			miss: true,
		});
		clash(rival ? p : -1, source, rivalTip, target, first, second);
		elemental.draw(time, positions);
		return {
			reaction: elemental.label(beat.contact, 1 - i),
			actor: positions[i],
			defender: positions[1 - i],
			source,
			target,
		};
	}
	return {
		scene,
		draw,
		prepare(plan: Combo, heroes: readonly [number, number]) {
			for (const [i, fighter] of fighters.entries())
				fighter.selectHero(heroes[i]);
			sequence = plan.beats;
			mirrored = sequence.map((beat): Beat | undefined =>
				beat.opposingUltimate
					? {
							...beat,
							attacker: beat.attacker === 0 ? 1 : 0,
							attack: beat.opposingUltimate,
							baseAttack: beat.weapons[1 - beat.attacker],
							opposingUltimate: beat.attack as Beat["opposingUltimate"],
						}
					: undefined,
			);
			elemental.prepare(duelHits(sequence));
			cache = configure(plan);
			// Sculpt every ultimate of the plan now, so no exchange stalls. True when one is new.
			let fresh = false;
			for (const { attack, opposingUltimate } of sequence) {
				if (ultimate.prepare(ultimateId(attack))) fresh = true;
				if (opposingUltimate && opposing.prepare(ultimateId(opposingUltimate)))
					fresh = true;
			}
			return fresh;
		},
		dispose() {
			key.shadow.dispose();
			release(scene);
		},
	};
}
