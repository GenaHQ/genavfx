// Draws a single attack, or the two hits of an element pair, on the training
// targets.
import {
	Attachments,
	attacks,
	baseAttack,
	Combat,
	type Impact,
	phaseAt,
	ultimateId,
} from "@genavfx/combat";
import type { Runtime } from "@genavfx/core";
import {
	type Object3D,
	type PerspectiveCamera,
	Scene,
	type Texture,
	Vector3,
	type WebGLRenderer,
} from "three";
import { ultimateEffects } from "../../../../packages/three/src/ultimate-effects";
import { Arena } from "./arena";
import { attackCamera } from "./attack-camera";
import { type CombatSetup, firstSetup } from "./combat-setup";
import { pairTrack, phaseTrack, type Segment } from "./combat-track";
import { Effects, type Sample } from "./effects";
import { type Pair, pairs } from "./element-pairs";
import { elementPlayback, trainingHits } from "./element-playback";
import { defaultHeroes } from "./fight-plan-storage";
import { release } from "./release";

export class TrainingStage {
	/** Seconds in the prepared attack or pair. */
	duration = 4;
	track: Segment[] = [];
	private readonly scene = new Scene();
	private readonly arena: Arena;
	private readonly layer = new Scene();
	private readonly ultimate: ReturnType<typeof ultimateEffects>;
	private readonly effects: Effects;
	private readonly elemental: ReturnType<typeof elementPlayback>;
	private readonly shot: ReturnType<typeof attackCamera>;
	private readonly anchors = new Attachments();
	private readonly source = new Vector3();
	private readonly target = new Vector3();
	private targets: readonly Vector3[];
	private setup = firstSetup;
	private pair?: Pair;
	private clip = new Combat(firstSetup.attack, [0, 0, 0], false, 1);
	private poses: Sample[] = [];

	constructor(
		private readonly camera: PerspectiveCamera,
		center: Vector3,
		private readonly renderer: WebGLRenderer,
		environment: Texture,
		runtimes: Runtime[],
		private readonly markers: HTMLElement[],
	) {
		this.shot = attackCamera(camera, center);
		this.scene.environment = environment;
		this.scene.environmentIntensity = 0.58;
		this.arena = new Arena(this.scene, defaultHeroes[0]);
		this.targets = this.arena.targetPositions;
		this.scene.add(this.layer);
		this.ultimate = ultimateEffects(this.layer);
		this.effects = new Effects(this.scene, runtimes);
		this.elemental = elementPlayback(this.scene);
	}

	prepare(setup: CombatSetup): void {
		const { attack, count, shield, origin, offset } = setup;
		const { arena, anchors } = this;
		this.setup = setup;
		const pair = pairs[setup.pair] as Pair | undefined;
		this.pair = pair;
		this.duration = pair ? 8 : 4;
		this.targets = arena.targetPositions.slice(0, count);
		arena.weapon = setup.weapon;
		const follow = (name: string, node: Object3D, move?: typeof offset) =>
			anchors.bind(
				name,
				() => {
					node.updateWorldMatrix(true, false);
					return node.matrixWorld.elements;
				},
				move,
			);
		follow("origin", origin === "hand" ? arena.hand : arena.tip, offset);
		follow("tip", arena.tip);
		follow("hand", arena.hand);
		arena.update(1.25, attack, count, shield);
		this.clip = new Combat(attack, anchors.resolve("origin"), shield, count);
		const { impacts } = this.clip;
		this.elemental.prepare(pair ? trainingHits(impacts, pair) : []);
		this.poses = [];
		if (attacks.indexOf(baseAttack(attack)) < 3) {
			// Sample the same rig used for display. Scrubbing and playback share a fixed ribbon history.
			for (let i = 0; i <= 95; i++) {
				arena.update(1.05 + i / 100, attack, count, shield);
				this.poses.push({
					base: anchors.resolve("hand"),
					tip: anchors.resolve("tip"),
				});
			}
		}
		this.track = pair ? pairTrack(pair) : phaseTrack(impacts[0].time);
		// Sculpt an ultimate before its clip starts, not in the middle of it.
		if (this.ultimate.prepare(ultimateId(attack)))
			this.renderer.compile(this.scene, this.camera);
	}

	/** Draw at `time` seconds. Returns the phase and its place on the track. */
	draw(time: number, cinema: boolean, shake: boolean) {
		const { arena, anchors, clip, pair, elemental } = this;
		const { attack, count } = this.setup;
		const round = time >= 4 && pair ? 1 : 0;
		const t = time - round * 4;
		const hit = clip.impacts[0],
			age = t - hit.time;
		arena.update(t, attack, count, hit.blocked);
		this.effects.draw(
			attack,
			clip,
			t,
			anchors.resolve("origin"),
			this.poses,
			pair?.[round],
		);
		const progress =
			t <= 1.25
				? (0.42 * t) / 1.25
				: age < 0
					? 0.42 + (0.26 * (t - 1.25)) / (hit.time - 1.25)
					: 0.68 + (0.32 * age) / (4 - hit.time);
		this.ultimate(
			ultimateId(attack),
			progress,
			this.source.set(
				...((t >= 1.25 ? clip.projectile(1.25) : null) ??
					anchors.resolve("origin")),
			),
			this.target.set(...hit.point),
			arena.feet[0],
		);
		elemental.draw(time, this.targets, arena.feet);
		const view = this.shot(
			attack,
			clip,
			t,
			cinema,
			shake,
			arena.feet[0],
			progress,
		);
		this.renderer.render(this.scene, view);
		this.markers.forEach((mark, i) => {
			const contact = clip.impacts[i];
			mark.hidden = !contact || age < 0 || age > 0.84;
			if (mark.hidden) return;
			const v = new Vector3(...contact.point);
			v.y = Math.max(v.y, 1.3) + 0.9 + 0.7 * age;
			v.project(view);
			mark.textContent = contact.blocked
				? "◇ BLOCK"
				: (elemental.label(contact.time + 4 * round, i) ?? "✕ HIT");
			mark.style.color = contact.blocked ? "#75eeff" : "#ffbc77";
			mark.style.left = `${50 + 50 * v.x}%`;
			mark.style.top = `${50 - 50 * v.y}%`;
			mark.style.opacity = String(Math.min(1, (0.84 - age) * 4));
		});
		const phase = phaseAt(t, hit.time);
		return {
			phase,
			active: pair
				? round
				: this.track.findIndex(({ label }) => label === phase),
		};
	}

	/** Contacts after `from` and up to `to` seconds. */
	events(from: number, to: number): Impact[] {
		const crossed = this.clip.events(from, to);
		if (this.pair && to >= 4)
			for (const impact of this.clip.events(from - 4, to - 4))
				crossed.push({ ...impact, time: impact.time + 4 });
		return crossed;
	}

	/** How fast playback runs at `time`. Time Fracture slows down before it lands. */
	rate(time: number): number {
		const t = time % 4;
		return this.setup.attack === "Time Fracture" &&
			t > 1.12 &&
			t < this.clip.impacts[0].time
			? 0.48
			: 1;
	}

	loadModel(file: File): Promise<void> {
		return this.arena.loadModel(file);
	}

	clearModel(): void {
		this.arena.clearModel();
	}

	dispose(): void {
		this.elemental.dispose();
		release(this.layer);
		this.effects.dispose();
		this.arena.dispose();
	}
}
